import "dotenv/config";
import app from "./app";
import { prisma } from "./lib/prisma";
import { runAutomaticCycle, expireManualOverride } from "./modules/junction/junction.service";
const port = Number(process.env.PORT ?? 5000);

async function startServer() {
  await prisma.$connect();
  // Create the assessment's first junction on an empty database.
  const existingJunction = await prisma.junction.findFirst();
  if (!existingJunction) {
    await prisma.junction.create({ data: { name: "Junction A", queues: { create: ["NORTH","SOUTH","EAST","WEST"].map(direction => ({ direction, vehicleType: "TRUCK", count: 0 })) } } });
  }
  // Recover interrupted transitions conservatively: force desired and actual state to ALL_RED.
  // A physical controller must be independently verified before resuming automatic operation.
  const interrupted = await prisma.junction.findMany({ where:{ desiredState:{not:"ALL_RED"}, activePhase:{in:["YELLOW","ALL_RED"]} } });
  for (const junction of interrupted) {
    await prisma.junction.update({ where:{id:junction.id}, data:{desiredState:"ALL_RED",activeMode:"DEGRADED",controllerStatus:"RECOVERY_REQUIRED"} });
    await prisma.auditLog.create({data:{junctionId:junction.id,eventType:"CRASH_RECOVERY_FAIL_SAFE",mode:"DEGRADED",details:JSON.stringify({previousDesired:junction.desiredState})}});
  }
  app.listen(port, () => console.log(`Factory Interlock API running on http://localhost:${port}`));
  // Timers run outside request handlers. Each junction gets its own scheduling cycle.
  setInterval(async () => {
    const junctions = await prisma.junction.findMany({select:{id:true}});
    for (const junction of junctions) {
      try { await expireManualOverride(junction.id); await runAutomaticCycle(junction.id); } catch (error) { console.error("Scheduler error:", error); }
    }
  }, 3000);
}
startServer().catch(error => { console.error("Startup failed:",error); process.exit(1); });
