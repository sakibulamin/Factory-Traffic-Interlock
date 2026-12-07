import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
export function errorHandler(error: unknown, _req:Request, res:Response, _next:NextFunction) {
  if (error instanceof ZodError) return res.status(400).json({success:false,message:"Invalid request payload",errors:error.flatten()});
  const message = error instanceof Error ? error.message : "Internal server error";
  const status = message.includes("not found") ? 404 : message.includes("rejected") || message.includes("DEGRADED") ? 409 : 400;
  res.status(status).json({success:false,message});
}
