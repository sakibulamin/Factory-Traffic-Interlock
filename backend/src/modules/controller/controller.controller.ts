import type { Request, Response } from "express";
import { z } from "zod";
import { configureNextControllerResponse } from "../../adapters/plc-simulator";
import { prisma } from "../../lib/prisma";
import { addAudit } from "../junction/junction.service";
const schema = z.object({ junction_id:z.string().min(1), response:z.enum(["ACK","NACK","OFFLINE","DELAYED_ACK"]), delay_ms:z.number().int().min(0).max(30000).optional() });
export const simulate = async (req: Request, res: Response) => {
  const body = schema.parse(req.body);
  await prisma.junction.findUniqueOrThrow({ where:{id:body.junction_id} });
  configureNextControllerResponse(body.response, body.delay_ms);
  await addAudit(body.junction_id, "CONTROLLER_SIMULATION_CONFIGURED", null, null, body);
  res.json({ success:true, message:`Next controller response set to ${body.response}` });
};
