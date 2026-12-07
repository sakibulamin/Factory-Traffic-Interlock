# Factory Traffic & Bay Interlock System

A full-stack Industrial IoT assessment implementation for managing vehicle queues and safe traffic phases at factory junctions. This is a **simulation/prototype**. Do not connect it to real PLC hardware without a safety-engineering review, hardware interlocks, independent validation, and formal commissioning.

## 1. Architecture & Concurrency Strategy

The system is separated into four responsibilities:

- **Transport layer:** Express REST API validates requests and returns JSON. HTTP handlers do not contain signal scheduling logic.
- **Domain engine:** `backend/src/domain` contains signal transition rules, phase selection, scoring, and a per-junction actor. It can be unit-tested without HTTP or React.
- **Persistence layer:** Prisma + PostgreSQL stores junction state, queue counts, telemetry event IDs/sequences, and audit entries. A Docker-managed named volume keeps database data across container and application restarts.
- **Controller adapter:** `plc-simulator.ts` represents a PLC adapter. It simulates ACK, NACK, OFFLINE, and delayed ACK responses. Desired state is not treated as actual state until ACK.

**Concurrency:** `runForJunction()` serializes state-changing work for each junction inside a single Node.js process. Different junctions can progress independently. Telemetry is additionally committed in a Prisma transaction, with unique constraints on `eventId` and `(junctionId, vehicleId, sequenceNo)`. Repeated event IDs are idempotent; sequence numbers less than or equal to the latest accepted vehicle sequence are rejected. Queue decrements are clamped at zero.

**Production scaling note:** the in-memory actor protects one backend process only. With multiple replicas, use a database transaction with row/advisory locks (or a durable queue such as Redis/BullMQ) and a transactional outbox. Do not rely on an in-memory mutex across replicas.

## 2. Scheduling & State Machine

### Safety rules

- NORTH and SOUTH share `NORTH_SOUTH_GREEN`.
- EAST and WEST share `EAST_WEST_GREEN`.
- The two green phases are mutually exclusive.
- A green-to-opposite-green transition is always `GREEN → YELLOW (5 seconds) → ALL_RED (2 seconds) → GREEN`.
- Commands are intents (`MANUAL_GREEN_REQUEST`, `RETURN_TO_AUTOMATIC`), never raw signal writes.
- A controller ACK is required before `actualState` changes. NACK, OFFLINE, or ACK timeout sets mode to `DEGRADED`; desired and actual state remain separately visible.

### Scheduling formula

For each queue candidate:

`score = (queueCount × 10) + vehiclePriority + (waitMinutes × 2) + starvationBonus`

Vehicle priorities: EMERGENCY = 1000, TRUCK = 30, FORKLIFT = 20, EMPLOYEE_VEHICLE = 10. Starvation bonus starts after 2 minutes without service and increases by 20 points per additional waiting minute. The highest-scoring direction is selected. This simple deterministic formula is intentionally easy to inspect and tune.

### Arbitration policy

1. An emergency arrival takes precedence over AUTOMATIC and MANUAL mode and requests the emergency vehicle's compatible green phase through the mandatory clearance sequence.
2. A manual green request is rejected while the junction is in EMERGENCY mode.
3. The most recently accepted manual request replaces the previous manual direction; it expires after 15 minutes by default (API allows 1–60 minutes), after which the scheduler returns to AUTOMATIC.
4. `RETURN_TO_AUTOMATIC` clears the manual override.
5. Controller failure always takes precedence and puts the junction in DEGRADED mode. This prototype requires an operator/system recovery action before normal scheduling is trusted again.

## 3. Crash Recovery Protocol

Junction mode, desired state, actual state, active phase, queues, telemetry event records, and audit history are persisted in PostgreSQL. On startup the server checks for an interrupted clearance transition. If it finds one, it requests `ALL_RED` as the desired state, preserves the last known `actualState`, marks the junction `DEGRADED` with `RECOVERY_REQUIRED`, and writes a `CRASH_RECOVERY_FAIL_SAFE` audit record. It does not automatically assume that the physical controller followed the last command.

For real deployment, recovery must query/read back the PLC's physical signal state, verify sensor health and interlocks, and require an authorized reset before returning to AUTOMATIC. A durable command/outbox table and command IDs should be added so a process crash between sending a PLC command and storing its ACK can be reconciled safely.

## 4. Assumptions / Questions / Requirement Issues

- A direction represents one approach; NORTH/SOUTH are one compatible phase and EAST/WEST are the other.
- The assessment does not define vehicle departure matching rules. This implementation decrements the queue for the submitted direction and vehicle type, clamped at zero.
- Sequence numbers are treated as strictly increasing per vehicle and junction. A duplicate or older sequence is rejected.
- `POST /api/controller/ack` configures the next simulated controller response; it is a test adapter, not a real asynchronous PLC acknowledgement protocol.
- The simulator currently runs in a single API process. Multi-instance deployments need distributed serialization.
- A real emergency clearance policy may require additional site-specific rules (e.g. all-red duration, emergency route reservation, pedestrian clearance, simultaneous emergency vehicles).
- A real PLC adapter must enforce the same safety invariants independently of this application.

## 5. Implementation Status & Next Steps

### Implemented
- Dynamic junction creation and initial Junction A bootstrap.
- Telemetry validation, event ID idempotency, sequence checks, queue updates, and audit records.
- Per-junction in-process serialization and database transaction for telemetry updates.
- Deterministic queue scoring and starvation protection.
- Mandatory yellow/all-red transition sequence and separate desired/actual signal state.
- Manual override, automatic return, emergency preemption, and manual expiry.
- PLC ACK/NACK/OFFLINE/delayed ACK simulation and degraded state on controller failure/timeout.
- Persistent PostgreSQL data and conservative startup recovery behavior.
- React operator console with polling, intersection view, telemetry controls, manual controls, PLC simulator, stress test, junction creation, and audit filters.
- Safety/scheduler unit tests and Postman collection.

### Partially implemented / next steps
- Add distributed locking and a durable command/outbox worker before running multiple backend replicas.
- Add operator authentication, authorization, role-based audit attribution, and CSRF/security hardening.
- Add server-sent events or WebSockets if polling is insufficient.
- Improve emergency lifecycle handling for multiple simultaneous emergency vehicles and route reservations.
- Add integration tests for database races, controller timeout, crash recovery, and all API routes.
- Add production-grade structured logging, metrics, health/readiness probes, and deployment configuration.
- Replace the simulator with a certified, independently tested PLC adapter before any physical use.

## 6. AI / Tool Usage

AI assistance was used to help plan the architecture, generate and review boilerplate, and draft documentation/test cases. All generated code must be reviewed, installed, tested, and understood by the submitting developer. No AI tool is connected to or controls physical equipment.

## Quick Start

### Requirements
- Node.js 20 or newer
- npm
- Docker Desktop (or a locally installed PostgreSQL 16+ server)

### Start PostgreSQL

From the project root, start the PostgreSQL database:

```bash
docker compose up -d postgres
```

The supplied Docker Compose configuration creates the `factory_interlock` database and a persistent volume named `factory_interlock_postgres_data`. The default local connection string is already provided in `backend/.env.example`.

To stop PostgreSQL without deleting data:

```bash
docker compose stop postgres
```

Do not run `docker compose down -v` unless you intentionally want to delete the database volume and all stored assessment data.

### Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run dev
```

The API runs at `http://localhost:5000`. The first run automatically creates Junction A. All application records are stored in the PostgreSQL database `factory_interlock` on `localhost:5432`.

### Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Optional: create `frontend/.env` and set `VITE_API_URL=http://localhost:5000/api`.

### Tests and production build

```bash
cd backend
npm test
npm run build
```

```bash
cd frontend
npm run build
```

## API Overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health |
| GET | `/api/junctions` | List junctions and queues |
| POST | `/api/junctions` | Create junction `{ "name": "Junction B" }` |
| GET | `/api/junctions/:id` | Get junction state |
| GET | `/api/junctions/:id/history` | Filterable audit log (`eventType`, `direction`, `mode`, `limit`) |
| POST | `/api/telemetry/events` | Ingest vehicle arrival/clearance |
| POST | `/api/junctions/:id/commands` | Manual/automatic operator commands |
| POST | `/api/controller/ack` | Configure next simulated PLC response |

Telemetry example:

```json
{
  "event_id": "evt-0001",
  "junction_id": "YOUR_JUNCTION_ID",
  "vehicle_id": "TRUCK-42",
  "vehicle_type": "TRUCK",
  "direction": "NORTH",
  "event_type": "VEHICLE_ARRIVED",
  "sequence_no": 1,
  "timestamp": "2026-12-06T12:00:00.000Z"
}
```

Manual command example:

```json
{ "command": "MANUAL_GREEN_REQUEST", "direction": "NORTH", "expires_in_minutes": 15 }
```

Controller simulation example:

```json
{ "junction_id": "YOUR_JUNCTION_ID", "response": "DELAYED_ACK", "delay_ms": 5000 }
```
#   F a c t o r y - T r a f f i c - I n t e r l o c k  
 