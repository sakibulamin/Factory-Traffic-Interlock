import type { Request, Response } from "express";
import * as service from "./junction.service";

export const list = async (_req: Request, res: Response) => res.json({ success: true, data: await service.listJunctions() });
export const get = async (req: Request, res: Response) => res.json({ success: true, data: await service.getJunction(req.params.id) });
export const create = async (req: Request, res: Response) => res.status(201).json({ success: true, data: await service.createJunction(String(req.body.name ?? "")) });
