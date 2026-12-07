# API Documentation

Base URL: `http://localhost:5000/api`

All responses use JSON. Errors return `{ "success": false, "message": "..." }`.

## Health
`GET /health`

## Junctions
- `GET /junctions` — list all junctions with queue rows.
- `POST /junctions` — body `{ "name": "Junction B" }`.
- `GET /junctions/:id` — current state and queues.
- `GET /junctions/:id/history?eventType=SIGNAL_TRANSITION&direction=NORTH&mode=AUTOMATIC&limit=100` — filter audit records.

## Telemetry
`POST /telemetry/events`

Required fields:

| Field | Allowed value |
|---|---|
| `event_id` | unique non-empty string |
| `junction_id` | existing junction ID |
| `vehicle_id` | non-empty string |
| `vehicle_type` | EMERGENCY, TRUCK, FORKLIFT, EMPLOYEE_VEHICLE |
| `direction` | NORTH, SOUTH, EAST, WEST |
| `event_type` | VEHICLE_ARRIVED, VEHICLE_CLEARED |
| `sequence_no` | non-negative integer, strictly increasing per vehicle |
| `timestamp` | ISO-8601 date-time |

## Operator commands
`POST /junctions/:id/commands`

Manual request: `{ "command": "MANUAL_GREEN_REQUEST", "direction": "NORTH", "expires_in_minutes": 15 }`

Automatic: `{ "command": "RETURN_TO_AUTOMATIC" }`

## Controller simulator
`POST /controller/ack`

Body: `{ "junction_id": "...", "response": "ACK|NACK|OFFLINE|DELAYED_ACK", "delay_ms": 5000 }`.
This sets the next simulated controller result used by a signal command.
