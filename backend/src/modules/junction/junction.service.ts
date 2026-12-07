import { prisma } from "../../lib/prisma";
import { runForJunction } from "../../domain/junction-actor";
import { getRequiredTransition, phaseForDirection } from "../../domain/safety-rules";
import { chooseDirection } from "../../domain/scheduler";
import { sendSignalCommand } from "../../adapters/plc-simulator";
import type { Direction, JunctionMode, SignalState } from "../../domain/types";

const YELLOW_MS = 5000;
const ALL_RED_MS = 2000;
const ACK_TIMEOUT_MS = Number(process.env.CONTROLLER_ACK_TIMEOUT_MS ?? 3000);

export const listJunctions = () => prisma.junction.findMany({ include: { queues: true } });
export const getJunction = async (id: string) => {
  const junction = await prisma.junction.findUnique({ where: { id }, include: { queues: true } });
  if (!junction) throw new Error("Junction not found");
  return junction;
};

export const createJunction = async (name: string) => {
  if (!name.trim()) throw new Error("Junction name is required");
  const junction = await prisma.junction.create({ data: { name: name.trim(), queues: { create: ["NORTH","SOUTH","EAST","WEST"].map(direction => ({ direction, vehicleType: "TRUCK", count: 0 })) } }, include: { queues: true } });
  await addAudit(junction.id, "JUNCTION_CREATED", null, "AUTOMATIC", { name: junction.name });
  return junction;
};

export async function addAudit(junctionId: string, eventType: string, direction: string | null, mode: string | null, details: unknown) {
  return prisma.auditLog.create({ data: { junctionId, eventType, direction, mode, details: JSON.stringify(details) } });
}

async function waitWithoutBlockingRequest(milliseconds: number) { await new Promise(resolve => setTimeout(resolve, milliseconds)); }

// All signal changes go through this function, so the mandatory clearance sequence is centralized.
export async function transitionTo(junctionId: string, target: SignalState) {
  return runForJunction(junctionId, async () => {
    let junction = await getJunction(junctionId);
    const steps = getRequiredTransition(junction.actualState as SignalState, target);
    for (const step of steps) {
      if (step === "YELLOW") await prisma.junction.update({ where: { id: junctionId }, data: { desiredState: step, activePhase: step, transitionStartedAt: new Date() } });
      if (step === "ALL_RED") await prisma.junction.update({ where: { id: junctionId }, data: { desiredState: step, activePhase: step, transitionStartedAt: new Date() } });
      const controllerCall = sendSignalCommand(junctionId, step);
      const timeout = new Promise<{status:"TIMEOUT"}>(resolve => setTimeout(() => resolve({status:"TIMEOUT"}), ACK_TIMEOUT_MS));
      const result = await Promise.race([controllerCall, timeout]);
      if (result.status !== "ACK") {
        await prisma.junction.update({ where: { id: junctionId }, data: { activeMode: "DEGRADED", controllerStatus: result.status === "OFFLINE" ? "OFFLINE" : "FAULT", desiredState: step } });
        await addAudit(junctionId, "CONTROLLER_FAILURE", null, "DEGRADED", { requested: step, result: result.status });
        throw new Error(`Controller ${result.status}; junction entered DEGRADED mode`);
      }
      await prisma.junction.update({ where: { id: junctionId }, data: { actualState: step, desiredState: step, controllerStatus: "ONLINE", activePhase: step } });
      await addAudit(junctionId, "SIGNAL_TRANSITION", null, junction.activeMode, { state: step });
      if (step === "YELLOW") await waitWithoutBlockingRequest(YELLOW_MS);
      if (step === "ALL_RED") await waitWithoutBlockingRequest(ALL_RED_MS);
      junction = await getJunction(junctionId);
    }
    return getJunction(junctionId);
  });
}

export async function setMode(junctionId: string, mode: JunctionMode, direction?: Direction, expiresInMinutes = 15) {
  return runForJunction(junctionId, async () => {
    const data: any = { activeMode: mode, manualDirection: mode === "MANUAL" ? direction : null, manualExpiresAt: mode === "MANUAL" ? new Date(Date.now() + expiresInMinutes * 60000) : null };
    const junction = await prisma.junction.update({ where: { id: junctionId }, data });
    await addAudit(junctionId, "MODE_CHANGED", direction ?? null, mode, { mode, expiresInMinutes });
    return junction;
  });
}

export async function runAutomaticCycle(junctionId: string) {
  const junction = await getJunction(junctionId);
  if (junction.activeMode !== "AUTOMATIC") return junction;
  const queues = await prisma.vehicleQueue.findMany({ where: { junctionId, count: { gt: 0 } } });
  const direction = chooseDirection(queues as any);
  if (!direction) return junction;
  return transitionTo(junctionId, phaseForDirection(direction));
}

// Manual expiry is checked during polling/cycle; EMERGENCY mode always takes precedence.
export async function expireManualOverride(junctionId: string) {
  const junction = await getJunction(junctionId);
  if (junction.activeMode === "MANUAL" && junction.manualExpiresAt && junction.manualExpiresAt <= new Date()) {
    await setMode(junctionId, "AUTOMATIC");
    await addAudit(junctionId, "MANUAL_OVERRIDE_EXPIRED", null, "AUTOMATIC", {});
  }
}
