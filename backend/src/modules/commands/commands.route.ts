import { Router } from "express";
import { execute } from "./commands.controller";
import { asyncHandler } from "../../middleware/async-handler";
const router = Router();
router.post("/:id/commands", asyncHandler(execute));
export default router;
