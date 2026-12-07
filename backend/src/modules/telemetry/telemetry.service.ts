import { prisma } from "../../lib/prisma";
import { runForJunction } from "../../domain/junction-actor";
import { addAudit, setMode, transitionTo, getJunction } from "../junction/junction.service";
import { phaseForDirection } from "../../domain/safety-rules";
import type { Direction, VehicleType } from "../../domain/types";

export interface TelemetryPayload { event_id: string; junction_id: string; vehicle_id: string; vehicle_type: VehicleType; direction: Direction; event_type: "VEHICLE_ARRIVED" | "VEHICLE_CLEARED"; sequence_no: number; timestamp: string }

export async function ingestTelemetry(payload: TelemetryPayload) {
  const result = await runForJunction(payload.junction_id, async () => {
    const duplicate = await prisma.telemetryEvent.findUnique({ where: { eventId: payload.event_id } });
    if (duplicate) return { accepted: true, duplicate: true, message: "Event already processed" };

    const latest = await prisma.telemetryEvent.findFirst({ where: { junctionId: payload.junction_id, vehicleId: payload.vehicle_id }, orderBy: { sequenceNo: "desc" } });
    if (latest && payload.sequence_no <= latest.sequenceNo) throw new Error("Out-of-order sequence number rejected");

    await prisma.$transaction(async tx => {
      await tx.telemetryEvent.create({ data: { eventId: payload.event_id, junctionId: payload.junction_id, vehicleId: payload.vehicle_id, vehicleType: payload.vehicle_type, direction: payload.direction, eventType: payload.event_type, sequenceNo: payload.sequence_no, occurredAt: new Date(payload.timestamp) } });
      const existing = await tx.vehicleQueue.findUnique({ where: { junctionId_direction_vehicleType: { junctionId: payload.junction_id, direction: payload.direction, vehicleType: payload.vehicle_type } } });
      const currentCount = existing?.count ?? 0;
      const nextCount = payload.event_type === "VEHICLE_ARRIVED" ? currentCount + 1 : Math.max(0, currentCount - 1);
      await tx.vehicleQueue.upsert({ where: { junctionId_direction_vehicleType: { junctionId: payload.junction_id, direction: payload.direction, vehicleType: payload.vehicle_type } }, create: { junctionId: payload.junction_id, direction: payload.direction, vehicleType: payload.vehicle_type, count: nextCount, lastArrivalAt: payload.event_type === "VEHICLE_ARRIVED" ? new Date(payload.timestamp) : null }, update: { count: nextCount, ...(payload.event_type === "VEHICLE_ARRIVED" ? { lastArrivalAt: new Date(payload.timestamp) } : {}) } });
      await tx.auditLog.create({ data: { junctionId: payload.junction_id, eventType: payload.event_type, direction: payload.direction, mode: null, details: JSON.stringify({ vehicleId: payload.vehicle_id, vehicleType: payload.vehicle_type, sequenceNo: payload.sequence_no, queueAfter: nextCount }) } });
    });
    return { accepted: true, duplicate: false, message: "Telemetry processed" };
  });

  // Emergency traffic overrides MANUAL/AUTOMATIC mode and requests a safe green phase.
  if (!result.duplicate && payload.vehicle_type === "EMERGENCY" && payload.event_type === "VEHICLE_ARRIVED") {
    const junction = await getJunction(payload.junction_id);
    if (junction.activeMode === "DEGRADED") {
      await addAudit(payload.junction_id, "EMERGENCY_REQUIRES_OPERATOR", payload.direction, "DEGRADED", { vehicleId: payload.vehicle_id });
      throw new Error("Emergency event recorded, but controller is DEGRADED; physical fail-safe procedure is required");
    }
    await setMode(payload.junction_id, "EMERGENCY");
    await transitionTo(payload.junction_id, phaseForDirection(payload.direction));
    await addAudit(payload.junction_id, "EMERGENCY_PREEMPTION", payload.direction, "EMERGENCY", { vehicleId: payload.vehicle_id });
  }
  if (payload.vehicle_type === "EMERGENCY" && payload.event_type === "VEHICLE_CLEARED") {
    const junction = await getJunction(payload.junction_id);
    const remainingEmergency = await prisma.vehicleQueue.findMany({ where: { junctionId: payload.junction_id, vehicleType: "EMERGENCY", count: { gt: 0 } } });
    if (junction.activeMode === "EMERGENCY" && remainingEmergency.length === 0) await setMode(payload.junction_id, "AUTOMATIC");
  }
  return result;
}
