import { Router } from "express";
import { ingest } from "./telemetry.controller";
import { asyncHandler } from "../../middleware/async-handler";
const router = Router();
router.post("/events", asyncHandler(ingest));
export default router;
