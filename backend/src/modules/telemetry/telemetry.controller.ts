import type { Request, Response } from "express";
import { z } from "zod";
import { ingestTelemetry } from "./telemetry.service";
const schema = z.object({ event_id:z.string().min(1), junction_id:z.string().min(1), vehicle_id:z.string().min(1), vehicle_type:z.enum(["EMERGENCY","TRUCK","FORKLIFT","EMPLOYEE_VEHICLE"]), direction:z.enum(["NORTH","SOUTH","EAST","WEST"]), event_type:z.enum(["VEHICLE_ARRIVED","VEHICLE_CLEARED"]), sequence_no:z.number().int().nonnegative(), timestamp:z.string().datetime() });
export const ingest = async (req: Request, res: Response) => {
  const payload = schema.parse(req.body);
  const result = await ingestTelemetry(payload);
  res.status(202).json({ success:true, data:result });
};
