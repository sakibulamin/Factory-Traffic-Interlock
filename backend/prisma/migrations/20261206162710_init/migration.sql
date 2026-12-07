-- CreateTable
CREATE TABLE "Junction" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "activeMode" TEXT NOT NULL DEFAULT 'AUTOMATIC',
    "activePhase" TEXT NOT NULL DEFAULT 'ALL_RED',
    "desiredState" TEXT NOT NULL DEFAULT 'ALL_RED',
    "actualState" TEXT NOT NULL DEFAULT 'ALL_RED',
    "controllerStatus" TEXT NOT NULL DEFAULT 'ONLINE',
    "manualDirection" TEXT,
    "manualExpiresAt" TIMESTAMP(3),
    "transitionStartedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Junction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleQueue" (
    "id" TEXT NOT NULL,
    "junctionId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "vehicleType" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "lastArrivalAt" TIMESTAMP(3),
    "lastServedAt" TIMESTAMP(3),

    CONSTRAINT "VehicleQueue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelemetryEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "junctionId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "vehicleType" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "sequenceNo" INTEGER NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelemetryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "junctionId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "direction" TEXT,
    "mode" TEXT,
    "details" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "VehicleQueue_junctionId_direction_idx" ON "VehicleQueue"("junctionId", "direction");

-- CreateIndex
CREATE UNIQUE INDEX "VehicleQueue_junctionId_direction_vehicleType_key" ON "VehicleQueue"("junctionId", "direction", "vehicleType");

-- CreateIndex
CREATE UNIQUE INDEX "TelemetryEvent_eventId_key" ON "TelemetryEvent"("eventId");

-- CreateIndex
CREATE INDEX "TelemetryEvent_junctionId_receivedAt_idx" ON "TelemetryEvent"("junctionId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TelemetryEvent_junctionId_vehicleId_sequenceNo_key" ON "TelemetryEvent"("junctionId", "vehicleId", "sequenceNo");

-- CreateIndex
CREATE INDEX "AuditLog_junctionId_createdAt_idx" ON "AuditLog"("junctionId", "createdAt");

-- AddForeignKey
ALTER TABLE "VehicleQueue" ADD CONSTRAINT "VehicleQueue_junctionId_fkey" FOREIGN KEY ("junctionId") REFERENCES "Junction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TelemetryEvent" ADD CONSTRAINT "TelemetryEvent_junctionId_fkey" FOREIGN KEY ("junctionId") REFERENCES "Junction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_junctionId_fkey" FOREIGN KEY ("junctionId") REFERENCES "Junction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
