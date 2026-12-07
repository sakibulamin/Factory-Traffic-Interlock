
import express from "express";
import cors from "cors";
import junctionRoutes from "./modules/junction/junction.route";
import telemetryRoutes from "./modules/telemetry/telemetry.route";
import commandRoutes from "./modules/commands/commands.route";
import controllerRoutes from "./modules/controller/controller.route";
import { errorHandler } from "./middleware/error-handler";

const app = express();

app.use(cors());
app.use(express.json());

// Root route: Check whether the API server is running.
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Factory Traffic & Bay Interlock API is running!",
  });
});

// API health check.
app.get("/api/health", (_req, res) =>
  res.json({
    success: true,
    status: "UP",
    service: "factory-traffic-interlock",
  })
);

// Application routes.
app.use("/api/junctions", junctionRoutes);
app.use("/api/junctions", commandRoutes);
app.use("/api/telemetry", telemetryRoutes);
app.use("/api/controller", controllerRoutes);

// Global error handler.
app.use(errorHandler);

export default app;
