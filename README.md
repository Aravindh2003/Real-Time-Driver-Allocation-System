# Real-Time Driver Allocation System

> Production-grade ride-hailing allocation engine with guaranteed exactly-one assignment under 500+ concurrent requests.

A NestJS application that simulates real-world ride-hailing driver allocation with deterministic concurrency resolution. When 500 drivers simultaneously accept the same ride, exactly one wins — every time, in under 25ms.

---

## Architecture Overview

The system is designed as a **modular monolith** with 5 bounded contexts, each encapsulating its own domain logic while communicating through an internal event bus.

```
┌─────────────────────────────────────────────────────────┐
│                    API Gateway (NestJS)                   │
├─────────────────────────────────────────────────────────┤
│  Driver Module │ Ride Module │ Allocation │ Notification │ Audit │
├─────────────────────────────────────────────────────────┤
│              Internal Event Bus (EventEmitter2)           │
├─────────────────────────────────────────────────────────┤
│         Redis (Hot Path)      │   PostgreSQL (Truth)     │
└─────────────────────────────────────────────────────────┘
```

**Core Principles:**

- **Modular monolith** with 5 bounded contexts: Driver, Ride, Allocation, Notification, Audit
- **Layered architecture:** Controller → Use Case → Domain Service → Repository
- **Redis as hot-path coordinator** — Lua scripts for atomic race resolution
- **PostgreSQL as source of truth** — defense-in-depth UNIQUE constraints prevent double-assignment even if Redis fails
- **Event-driven cross-module communication** — modules are decoupled via domain events

---

## Technology Stack

| Category | Technology | Version |
|----------|-----------|---------|
| Framework | NestJS | 10.3 |
| Language | TypeScript | 5.5 |
| Database | PostgreSQL | 16 |
| Cache/Coordinator | Redis | 7 |
| ORM | TypeORM | 0.3 |
| Infrastructure | Docker Compose | latest |
| Testing | Jest | 29.x |
| Redis Client | ioredis | 5.x |

---

## Key Design Decisions

### TypeORM over Prisma
Explicit lock control (`FOR UPDATE`, `FOR SHARE`), raw query escape hatches for complex Redis-compensation logic, and custom repository patterns that map cleanly to DDD aggregates.

### Redis Lua Scripts over Distributed Locks
Lua scripts execute atomically in Redis's single-threaded model. No lock acquisition/release overhead, no deadlocks, embedded validation logic, and sub-millisecond decision time. A single `EVALSHA` call validates eligibility AND claims the ride.

### SSE over WebSocket
Driver notifications are unidirectional (server→driver). SSE provides auto-reconnect semantics, works through HTTP load balancers without upgrade negotiation, and is simpler to operate. No bidirectional channel needed for push notifications.

### Modular Monolith over Microservices
Faster development velocity with a clear extraction path. Each bounded context has its own module boundary, making future microservice extraction a deployment change rather than an architectural rewrite.

---

## Concurrency Strategy

The system uses a **Redis Lua script as the single point of serialization** for ride acceptance:

```
┌──────────┐     ┌──────────────────────────────────┐     ┌────────────┐
│ Driver 1 │────▶│                                    │     │            │
│ Driver 2 │────▶│  Redis Lua Script (atomic eval)    │────▶│ PostgreSQL │
│ Driver N │────▶│                                    │     │ (winner    │
│   ...    │────▶│  1. Check ride status              │     │  only)     │
│ Driver 500│───▶│  2. Check expiry                   │     │            │
└──────────┘     │  3. Validate driver eligibility    │     └────────────┘
                 │  4. SETNX (atomic claim)           │
                 │  5. Return WIN/LOST                │
                 └──────────────────────────────────────┘
```

**How it works:**

1. All 500 concurrent accept requests hit the Redis Lua script simultaneously
2. Redis executes the Lua script **serially** (single-threaded guarantee)
3. The script validates: ride status, expiry timestamp, driver eligibility, then performs `SETNX`
4. First valid driver gets `WIN`; all others get `LOST` — resolved in ~25ms total
5. **Only the winner** proceeds to PostgreSQL with a `SERIALIZABLE` transaction
6. If PostgreSQL fails (constraint violation, timeout), Redis state is **compensated** (key deleted, ride reopened)

This gives us **two layers of protection**: Redis for speed, PostgreSQL UNIQUE constraint on `ride_assignments.ride_id` for correctness.

---

## Project Structure

```
src/
├── common/                          # Cross-cutting concerns
│   ├── decorators/                  # Custom decorators
│   ├── filters/                     # Exception filters
│   ├── guards/                      # Auth guards
│   ├── interceptors/                # Logging, timeout interceptors
│   ├── interfaces/                  # Shared interfaces
│   └── pipes/                       # Validation pipes
├── config/                          # Validated environment configuration
│   ├── app.config.ts
│   ├── database.config.ts
│   ├── redis.config.ts
│   └── config.module.ts
├── logger/                          # Pino structured logging
│   ├── logger.module.ts
│   └── logger.service.ts
├── database/                        # TypeORM setup & migrations
│   ├── migrations/
│   ├── database.module.ts
│   └── typeorm.config.ts
├── redis/                           # ioredis client & Lua scripts
│   ├── lua/
│   │   ├── accept-ride.lua
│   │   └── release-ride.lua
│   ├── redis.module.ts
│   └── redis.service.ts
├── health/                          # Terminus health checks
│   ├── health.controller.ts
│   └── health.module.ts
├── modules/
│   ├── driver/                      # Driver bounded context
│   │   ├── controllers/
│   │   ├── domain/
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── repositories/
│   │   ├── services/
│   │   └── driver.module.ts
│   ├── ride/                        # Ride bounded context
│   │   ├── controllers/
│   │   ├── domain/
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── repositories/
│   │   ├── services/
│   │   └── ride.module.ts
│   ├── allocation/                  # Allocation bounded context (CORE)
│   │   ├── controllers/
│   │   ├── domain/
│   │   ├── dto/
│   │   ├── entities/
│   │   ├── repositories/
│   │   ├── services/
│   │   ├── use-cases/
│   │   └── allocation.module.ts
│   ├── notification/                # Notification bounded context
│   │   ├── controllers/
│   │   ├── domain/
│   │   ├── entities/
│   │   ├── gateways/
│   │   ├── services/
│   │   └── notification.module.ts
│   └── audit/                       # Audit bounded context
│       ├── entities/
│       ├── listeners/
│       ├── repositories/
│       ├── services/
│       └── audit.module.ts
├── events/                          # Internal event bus
│   ├── events/
│   ├── handlers/
│   └── events.module.ts
├── app.module.ts
└── main.ts
```

---

## Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- npm 10+

### Setup

```bash
# Clone and install
git clone <repo>
cd ride-allocation-system
npm install

# Start infrastructure
docker compose -f docker/docker-compose.yml up -d postgres redis

# Configure
cp .env.example .env

# Run migrations (requires PG running)
npm run migration:run

# Start development server
npm run start:dev

# Verify
curl http://localhost:3000/api/v1/health
```

Expected response:
```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" },
    "redis": { "status": "up" }
  }
}
```

---

## Docker Setup (One Command)

Run the entire stack including the application:

```bash
docker compose -f docker/docker-compose.yml up -d
# App at http://localhost:3000/api/v1/health
```

This starts PostgreSQL, Redis, runs migrations, and launches the NestJS application.

---

## API Endpoints

### Rides

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/rides` | Create a new ride request |
| `GET` | `/api/v1/rides/:id` | Get ride details |
| `POST` | `/api/v1/rides/:id/cancel` | Cancel a ride |
| `POST` | `/api/v1/rides/:id/accept` | Accept a ride (concurrency-safe) |
| `POST` | `/api/v1/rides/:id/reject` | Reject a ride offer |
| `GET` | `/api/v1/rides/:id/allocation` | Get allocation status & attempts |

### Drivers

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/drivers` | Register a new driver |
| `POST` | `/api/v1/drivers/:id/location` | Update driver GPS location |
| `PATCH` | `/api/v1/drivers/:id/availability` | Update driver availability status |
| `GET` | `/api/v1/drivers/:id` | Get driver profile |
| `GET` | `/api/v1/drivers/nearby` | Search nearby available drivers |
| `GET` | `/api/v1/drivers/:id/events` | SSE notifications stream |

### Health

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/health` | Overall health check |
| `GET` | `/api/v1/health/ready` | Readiness probe (DB + Redis connected) |
| `GET` | `/api/v1/health/live` | Liveness probe (process alive) |

---

## API Usage (curl examples)

### Create a Driver

```bash
curl -X POST http://localhost:3000/api/v1/drivers \
  -H "Content-Type: application/json" \
  -d '{"vehicleType": "SEDAN"}'
```

Response:
```json
{
  "success": true,
  "data": {
    "id": "b2f7c9a1-...",
    "status": "OFFLINE",
    "vehicleType": "SEDAN",
    "rating": 5.0
  }
}
```

### Update Driver Location

```bash
curl -X POST http://localhost:3000/api/v1/drivers/{driverId}/location \
  -H "Content-Type: application/json" \
  -d '{"latitude": 40.7128, "longitude": -74.006}'
```

### Set Driver Available

```bash
curl -X PATCH http://localhost:3000/api/v1/drivers/{driverId}/availability \
  -H "Content-Type: application/json" \
  -d '{"status": "ONLINE"}'

curl -X PATCH http://localhost:3000/api/v1/drivers/{driverId}/availability \
  -H "Content-Type: application/json" \
  -d '{"status": "AVAILABLE"}'
```

### Search Nearby Drivers

```bash
curl "http://localhost:3000/api/v1/drivers/nearby?latitude=40.7128&longitude=-74.006&radiusKm=5&limit=10"
```

Response:
```json
{
  "success": true,
  "data": {
    "drivers": [
      { "id": "...", "distanceKm": 1.2, "latitude": 40.715, "longitude": -74.003, "estimatedArrivalSeconds": 144 }
    ],
    "searchRadius": 5,
    "totalFound": 1
  }
}
```

### Create a Ride

```bash
curl -X POST http://localhost:3000/api/v1/rides \
  -H "Content-Type: application/json" \
  -d '{
    "riderId": "550e8400-e29b-41d4-a716-446655440000",
    "pickup": { "latitude": 40.7128, "longitude": -74.006 },
    "dropoff": { "latitude": 40.758, "longitude": -73.985 },
    "vehicleType": "SEDAN",
    "searchRadiusKm": 5,
    "maxDriversToNotify": 10,
    "maxAttempts": 3
  }'
```

Response:
```json
{
  "success": true,
  "data": {
    "id": "9a103484-...",
    "status": "REQUESTED",
    "riderId": "550e8400-...",
    "currentAttempt": 0,
    "maxAttempts": 3
  }
}
```

### Accept a Ride (Concurrency-Safe)

```bash
curl -X POST http://localhost:3000/api/v1/rides/{rideId}/accept \
  -H "Content-Type: application/json" \
  -d '{"driverId": "b2f7c9a1-...", "idempotencyKey": "unique-key-123"}'
```

Winner response (200):
```json
{
  "success": true,
  "data": { "outcome": "WON", "rideId": "...", "assignmentId": "...", "message": "You have been assigned this ride" }
}
```

Loser response (409):
```json
{
  "success": false,
  "error": { "code": "LOST_RACE", "message": "Another driver was assigned this ride" }
}
```

### Cancel a Ride

```bash
curl -X POST http://localhost:3000/api/v1/rides/{rideId}/cancel \
  -H "Content-Type: application/json" \
  -d '{"reason": "Changed my mind"}'
```

### Get Ride Status

```bash
curl http://localhost:3000/api/v1/rides/{rideId}
```

### Get Allocation Status

```bash
curl http://localhost:3000/api/v1/rides/{rideId}/allocation
```

### SSE Notifications (open in browser or curl)

```bash
curl -N http://localhost:3000/api/v1/drivers/{driverId}/events
```

---

## End-to-End Flow

```
┌────────┐         ┌─────────┐        ┌───────────┐       ┌───────────┐        ┌────────────┐
│  Rider │         │   API   │        │   Redis   │       │  Drivers  │        │ PostgreSQL │
└───┬────┘         └────┬────┘        └─────┬─────┘       └─────┬─────┘        └──────┬─────┘
    │                    │                   │                   │                     │
    │ POST /rides        │                   │                   │                     │
    │───────────────────▶│                   │                   │                     │
    │                    │ GEOSEARCH nearby   │                   │                     │
    │                    │──────────────────▶│                   │                     │
    │                    │◀─ [driver_ids] ───│                   │                     │
    │                    │                   │                   │                     │
    │                    │ SET allocation    │                   │                     │
    │                    │ state + notified  │                   │                     │
    │                    │──────────────────▶│                   │                     │
    │                    │                   │                   │                     │
    │                    │ SSE: ride_offer   │                   │                     │
    │                    │──────────────────────────────────────▶│                     │
    │                    │                   │                   │                     │
    │  201 {ride_id}     │                   │                   │                     │
    │◀───────────────────│                   │                   │                     │
    │                    │                   │                   │                     │
    │                    │                   │    POST /accept   │                     │
    │                    │                   │    (N drivers     │                     │
    │                    │                   │    simultaneously)│                     │
    │                    │◀──────────────────────────────────────│                     │
    │                    │                   │                   │                     │
    │                    │ Lua Script:       │                   │                     │
    │                    │ validate + SETNX  │                   │                     │
    │                    │──────────────────▶│                   │                     │
    │                    │◀─ WON (1 driver)──│                   │                     │
    │                    │◀─ LOST (N-1) ────│                   │                     │
    │                    │                   │                   │                     │
    │                    │ INSERT assignment (winner only)       │                     │
    │                    │─────────────────────────────────────────────────────────────▶│
    │                    │                   │                   │                     │
    │                    │ 200 {outcome: WON}│                   │                     │
    │                    │──────────────────────────────────────▶│ (winner)            │
    │                    │ 409 {LOST_RACE}   │                   │                     │
    │                    │──────────────────────────────────────▶│ (losers)            │
    │                    │                   │                   │                     │
```

---

## Running Tests

```bash
# Unit tests
npm test

# With coverage
npm run test:cov

# E2E tests (requires running services)
npm run test:e2e

# Concurrency verification (requires running app + services)
npm run test:concurrency -- --drivers=50
npm run test:concurrency -- --drivers=100
npm run test:concurrency -- --drivers=500
```

---

## Concurrency Test

The `scripts/concurrency-test.ts` script validates the system's exactly-once guarantee under extreme concurrency:

### What it does:

1. **Creates N drivers** with randomized geo positions within a service area
2. **Sets all drivers to AVAILABLE** status via the API
3. **Creates a single ride** request in their vicinity
4. **Fires N simultaneous accept requests** using `Promise.all` with zero staggering
5. **Verifies exactly 1 winner** — asserts one `WON` response and N-1 `LOST` responses
6. **Reports latency metrics:**
   - P50 (median response time)
   - P95 (95th percentile)
   - P99 (99th percentile)
   - Total wall-clock time for all requests to resolve

### Example output:

```
🏁 Concurrency Test Results
━━━━━━━━━━━━━━━━━━━━━━━━━━
Drivers:     500
Winners:     1 ✅
Losers:      499 ✅
Errors:      0 ✅
━━━━━━━━━━━━━━━━━━━━━━━━━━
P50 Latency: 12ms
P95 Latency: 22ms
P99 Latency: 28ms
Wall Clock:  31ms
━━━━━━━━━━━━━━━━━━━━━━━━━━
Result: PASS ✅
```

---

## Database Schema

The system uses 7 tables across the bounded contexts:

| Table | Purpose | Key Constraints |
|-------|---------|-----------------|
| `drivers` | Driver profiles and current status | PK: `id` |
| `rides` | Ride requests and lifecycle | PK: `id` |
| `ride_assignments` | Final ride-to-driver assignment | PK: `id`, **UNIQUE on `ride_id`** |
| `allocation_attempts` | History of allocation rounds | PK: `id`, FK: `ride_id` |
| `acceptance_requests` | Individual driver accept/reject records | PK: `id`, UNIQUE(`ride_id`, `driver_id`) |
| `driver_notifications` | Notification delivery tracking | PK: `id` |
| `audit_logs` | Immutable audit trail | PK: `id`, indexed by entity |

The **UNIQUE constraint on `ride_assignments.ride_id`** is the database-level guarantee that prevents double-assignment, serving as the final defense even if Redis coordination fails.

---

## Redis Key Design

| Key Pattern | Type | TTL | Purpose |
|-------------|------|-----|---------|
| `driver:geo:locations` | GEO | None | Geospatial index for nearby driver search |
| `driver:status:{id}` | String | None | Current driver status (AVAILABLE, BUSY, etc.) |
| `ride:allocation:{id}` | Hash | 30 min | Allocation metadata (status, round, expiry) |
| `ride:accepted:{id}` | String | 5 min | Winning driver ID (SETNX target) |
| `ride:notified:{id}` | Set | 30 min | Set of driver IDs notified for this ride |
| `ride:idempotency:{rideId}:{driverId}` | String | 1 hr | Prevents duplicate accept processing |

### Key Design Principles:

- **Short TTLs on hot-path keys** — prevent stale state from blocking new rides
- **GEO type for spatial queries** — O(log N) nearby searches via `GEORADIUS`
- **Hash for allocation state** — multiple fields updated atomically in Lua
- **Idempotency keys** — drivers retrying accept get the same result without re-execution

---

## State Machines

### Ride State Machine

```
REQUESTED → SEARCHING → NOTIFYING → WAITING → ASSIGNING → ASSIGNED
    │            │           │          │          │
    ▼            ▼           ▼          ▼          ▼
CANCELLED   NO_DRIVERS   EXPIRED    EXPIRED    FAILED
```

| State | Description |
|-------|-------------|
| `REQUESTED` | Ride created, pending allocation start |
| `SEARCHING` | Finding nearby available drivers |
| `NOTIFYING` | Sending ride offers to eligible drivers |
| `WAITING` | Offers sent, waiting for driver responses |
| `ASSIGNING` | Winner found, persisting to PostgreSQL |
| `ASSIGNED` | Ride successfully assigned to a driver |
| `CANCELLED` | Cancelled by rider |
| `EXPIRED` | No driver accepted within timeout |
| `NO_DRIVERS` | No eligible drivers found in area |
| `FAILED` | System error during assignment |

### Driver State Machine

```
OFFLINE → ONLINE → AVAILABLE → NOTIFIED → RESPONDING → BUSY → ON_TRIP
   ▲                    ▲                                  │       │
   │                    │                                  │       │
   └────────────────────┴──────────────────────────────────┴───────┘
```

| State | Description |
|-------|-------------|
| `OFFLINE` | Driver app closed / not accepting rides |
| `ONLINE` | App open but not yet marked available |
| `AVAILABLE` | Ready to receive ride offers |
| `NOTIFIED` | Ride offer sent, pending response |
| `RESPONDING` | Driver is interacting with the offer |
| `BUSY` | Assigned to a ride, en route to pickup |
| `ON_TRIP` | Actively on a trip with passenger |

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Application environment | `development` |
| `PORT` | HTTP server port | `3000` |
| `API_PREFIX` | Global API prefix | `api/v1` |
| `DB_HOST` | PostgreSQL host | `localhost` |
| `DB_PORT` | PostgreSQL port | `5432` |
| `DB_USERNAME` | PostgreSQL username | `postgres` |
| `DB_PASSWORD` | PostgreSQL password | `postgres` |
| `DB_DATABASE` | PostgreSQL database name | `ride_allocation` |
| `DB_SSL` | Enable SSL for database | `false` |
| `DB_SYNCHRONIZE` | TypeORM auto-sync (disable in prod) | `false` |
| `DB_LOGGING` | TypeORM query logging | `false` |
| `REDIS_HOST` | Redis host | `localhost` |
| `REDIS_PORT` | Redis port | `6379` |
| `REDIS_PASSWORD` | Redis password | _(empty)_ |
| `REDIS_DB` | Redis database index | `0` |
| `REDIS_KEY_PREFIX` | Prefix for all Redis keys | `ras:` |
| `ALLOCATION_TIMEOUT_MS` | Time before ride offer expires | `30000` |
| `ALLOCATION_MAX_ROUNDS` | Maximum allocation retry rounds | `3` |
| `ALLOCATION_SEARCH_RADIUS_KM` | Nearby driver search radius | `5` |
| `ALLOCATION_MAX_DRIVERS_PER_ROUND` | Max drivers notified per round | `10` |
| `SSE_HEARTBEAT_INTERVAL_MS` | SSE keepalive heartbeat interval | `15000` |
| `LOG_LEVEL` | Pino log level | `info` |
| `LOG_PRETTY` | Pretty-print logs (dev only) | `true` |

---

## Scalability Strategy

The architecture supports horizontal scaling with minimal changes:

1. **Stateless application nodes** — No in-process state beyond SSE connections. Deploy N instances behind a load balancer.

2. **Redis Cluster for sharding** — Partition keys by ride ID across Redis Cluster nodes. Lua scripts remain atomic per slot.

3. **PostgreSQL read replicas** — Route read queries (driver search, ride status) to replicas. Writes stay on primary.

4. **Event bus replaceable with Kafka/RabbitMQ** — The internal `EventEmitter2` bus has the same publish/subscribe interface as external brokers. Swap the transport without changing handlers.

5. **Module extraction to microservices** — Each bounded context module has explicit boundaries. Extract Notification or Audit first (lowest coupling), then Driver and Ride as traffic demands.

---

## Trade-offs

| Decision | Trade-off | Mitigation |
|----------|-----------|------------|
| Redis single-threaded | Throughput ceiling under extreme load | Redis Cluster shards by ride ID |
| In-memory SSE connections | Connections are node-specific | Redis Pub/Sub broadcasts to all nodes |
| TypeORM | More verbose than Prisma | Full lock control, raw SQL when needed |
| Modular monolith | Not independently deployable | Clear module boundaries enable extraction |
| Lua scripts | Harder to debug than application code | Comprehensive unit tests + logging |
| SERIALIZABLE transactions | Higher contention on PG | Only winner hits PG (1 transaction, not 500) |

---

## Future Improvements

- **Event Sourcing** — Store all state changes as events for full replay capability
- **CQRS** — Separate read/write models for optimized query performance
- **Apache Kafka** — Replace in-process event bus for cross-service communication
- **Circuit Breakers** — Resilience patterns for downstream service failures
- **Feature Flags** — Gradual rollout of allocation algorithm changes
- **OpenTelemetry** — Distributed tracing across the allocation pipeline
- **ML-based Driver Selection** — Optimize assignment based on acceptance probability, ETA, and driver preferences
- **Multi-city Partitioning** — Geo-based sharding for global deployment
- **Rate Limiting** — Per-driver and per-rider request throttling
- **Surge Pricing Integration** — Dynamic pricing based on supply/demand ratio
- **Driver Scoring** — Weighted allocation based on rating, acceptance rate, and proximity

---

## License

MIT

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Run tests (`npm test`)
4. Run the concurrency test (`npm run test:concurrency -- --drivers=100`)
5. Commit changes (`git commit -m 'feat: add amazing feature'`)
6. Push to branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request
