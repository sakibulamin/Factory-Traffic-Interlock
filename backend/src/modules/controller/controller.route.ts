import { Router } from "express";
import { simulate } from "./controller.controller";
import { asyncHandler } from "../../middleware/async-handler";
const router = Router();
router.post("/ack", asyncHandler(simulate));
export default router;
