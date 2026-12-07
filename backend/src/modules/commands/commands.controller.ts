import type { Request, Response } from "express";
import { z } from "zod";
import { setMode, transitionTo, addAudit, getJunction } from "../junction/junction.service";
import { phaseForDirection } from "../../domain/safety-rules";
const schema = z.discriminatedUnion("command", [
  z.object({ command:z.literal("MANUAL_GREEN_REQUEST"), direction:z.enum(["NORTH","SOUTH","EAST","WEST"]), expires_in_minutes:z.number().int().min(1).max(60).optional() }),
  z.object({ command:z.literal("RETURN_TO_AUTOMATIC") }),
]);
export const execute = async (req: Request, res: Response) => {
  const body = schema.parse(req.body);
  const junctionId = req.params.id;
  if (body.command === "RETURN_TO_AUTOMATIC") {
    const result = await setMode(junctionId, "AUTOMATIC");
    await addAudit(junctionId, "OPERATOR_RETURN_TO_AUTOMATIC", null, "AUTOMATIC", {});
    return res.json({ success:true, data:result });
  }
  const current = await getJunction(junctionId);
  if (current.activeMode === "EMERGENCY") throw new Error("Manual command rejected while emergency is active");
  if (current.activeMode === "DEGRADED") throw new Error("Manual command rejected while junction is DEGRADED");
  await setMode(junctionId, "MANUAL", body.direction, body.expires_in_minutes ?? 15);
  const result = await transitionTo(junctionId, phaseForDirection(body.direction));
  res.json({ success:true, data:result });
};
