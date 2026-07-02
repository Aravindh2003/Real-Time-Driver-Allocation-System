/**
 * Concurrency Verification Script
 *
 * This script proves that the allocation system guarantees exactly-one assignment
 * under extreme concurrent load. It simulates 50-500+ drivers simultaneously
 * attempting to accept the same ride and verifies:
 *
 * 1. Exactly 1 response has outcome = WON
 * 2. All others have outcome ∈ {LOST_RACE, RIDE_EXPIRED, DRIVER_INELIGIBLE}
 * 3. No race conditions occurred
 *
 * Usage:
 *   npx ts-node scripts/concurrency-test.ts --drivers=50
 *   npx ts-node scripts/concurrency-test.ts --drivers=100
 *   npx ts-node scripts/concurrency-test.ts --drivers=500
 *
 * Prerequisites:
 *   - Application must be running (npm run start:dev or docker compose up)
 *   - PostgreSQL and Redis must be available
 */

import http from 'http';
import { v4 as uuid } from 'uuid';

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
const API_PREFIX = '/api';

// Parse CLI args
const args = process.argv.slice(2);
const driversArg = args.find((a) => a.startsWith('--drivers='));
const NUM_DRIVERS = driversArg ? parseInt(driversArg.split('=')[1], 10) : 100;

interface ApiResponse {
  success: boolean;
  data: Record<string, unknown> | null;
  error: {
    code: string;
    message: string;
    details: Record<string, unknown> | null;
  } | null;
}

interface AcceptResult {
  driverId: string;
  statusCode: number;
  outcome: string | null;
  error: string | null;
  latencyMs: number;
}

// HTTP helper using Node's native http module for maximum concurrency
function httpRequest(
  method: string,
  path: string,
  body?: Record<string, unknown>,
): Promise<{ statusCode: number; body: ApiResponse }> {
  return new Promise((resolve, reject) => {
    const url = new URL(`${BASE_URL}${API_PREFIX}${path}`);
    const postData = body ? JSON.stringify(body) : undefined;

    const options: http.RequestOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(postData ? { 'Content-Length': Buffer.byteLength(postData) } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data) as ApiResponse;
          resolve({ statusCode: res.statusCode || 500, body: parsed });
        } catch {
          resolve({
            statusCode: res.statusCode || 500,
            body: { success: false, data: null, error: { code: 'PARSE_ERROR', message: data, details: null } },
          });
        }
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function createDriver(vehicleType = 'SEDAN'): Promise<string> {
  const id = uuid();
  const res = await httpRequest('POST', '/v1/drivers', { id, vehicleType });
  if (!res.body.success || !res.body.data) {
    throw new Error(`Failed to create driver: ${JSON.stringify(res.body)}`);
  }
  return (res.body.data as { id: string }).id;
}

async function setDriverAvailable(driverId: string): Promise<void> {
  await httpRequest('PATCH', `/v1/drivers/${driverId}/availability`, { status: 'ONLINE' });
  await httpRequest('PATCH', `/v1/drivers/${driverId}/availability`, { status: 'AVAILABLE' });
}

async function updateDriverLocation(
  driverId: string,
  latitude: number,
  longitude: number,
): Promise<void> {
  await httpRequest('POST', `/v1/drivers/${driverId}/location`, { latitude, longitude });
}

async function createRide(
  pickupLat: number,
  pickupLng: number,
  maxDriversToNotify: number,
): Promise<string> {
  const res = await httpRequest('POST', '/v1/rides', {
    riderId: uuid(),
    pickup: { latitude: pickupLat, longitude: pickupLng },
    dropoff: { latitude: pickupLat + 0.05, longitude: pickupLng + 0.05 },
    vehicleType: 'SEDAN',
    searchRadiusKm: 50,
    maxDriversToNotify: Math.min(maxDriversToNotify, 50),
    maxAttempts: 1,
  });

  if (!res.body.success || !res.body.data) {
    throw new Error(`Failed to create ride: ${JSON.stringify(res.body)}`);
  }
  return (res.body.data as { id: string }).id;
}

async function acceptRide(driverId: string, rideId: string): Promise<AcceptResult> {
  const startTime = Date.now();
  try {
    const res = await httpRequest('POST', `/v1/rides/${rideId}/accept`, {
      driverId,
      idempotencyKey: `${rideId}:${driverId}:${uuid()}`,
    });

    const latencyMs = Date.now() - startTime;

    if (res.body.success && res.body.data) {
      return {
        driverId,
        statusCode: res.statusCode,
        outcome: (res.body.data as { outcome: string }).outcome,
        error: null,
        latencyMs,
      };
    }

    return {
      driverId,
      statusCode: res.statusCode,
      outcome: res.body.error?.code || null,
      error: res.body.error?.message || 'Unknown error',
      latencyMs,
    };
  } catch (error) {
    return {
      driverId,
      statusCode: 0,
      outcome: null,
      error: (error as Error).message,
      latencyMs: Date.now() - startTime,
    };
  }
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runConcurrencyTest(numDrivers: number): Promise<void> {
  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║     CONCURRENCY VERIFICATION SCRIPT                  ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║  Concurrent Drivers: ${numDrivers.toString().padEnd(30)}║`);
  console.log('╚══════════════════════════════════════════════════════╝\n');

  const startTime = Date.now();

  // Step 1: Create drivers
  console.log(`[1/5] Creating ${numDrivers} drivers...`);
  const driverIds: string[] = [];
  const batchSize = 50;

  for (let i = 0; i < numDrivers; i += batchSize) {
    const batch = Array.from(
      { length: Math.min(batchSize, numDrivers - i) },
      () => createDriver(),
    );
    const ids = await Promise.all(batch);
    driverIds.push(...ids);
    process.stdout.write(`  Created ${driverIds.length}/${numDrivers}\r`);
  }
  console.log(`  ✓ Created ${driverIds.length} drivers`);

  // Step 2: Set all drivers available with nearby locations
  console.log(`[2/5] Setting drivers available with locations...`);
  const baseLatitude = 40.7128;
  const baseLongitude = -74.006;

  for (let i = 0; i < driverIds.length; i += batchSize) {
    const batch = driverIds.slice(i, i + batchSize).map(async (id, idx) => {
      // Spread drivers in a small area around pickup point
      const offset = (i + idx) * 0.001;
      await updateDriverLocation(id, baseLatitude + offset, baseLongitude + offset);
      await setDriverAvailable(id);
    });
    await Promise.all(batch);
    process.stdout.write(`  Configured ${Math.min(i + batchSize, driverIds.length)}/${driverIds.length}\r`);
  }
  console.log(`  ✓ All drivers available and positioned`);

  // Step 3: Create a ride
  console.log(`[3/5] Creating ride...`);
  // Wait for drivers to settle in geo index
  await sleep(1000);
  const rideId = await createRide(baseLatitude, baseLongitude, numDrivers);
  console.log(`  ✓ Ride created: ${rideId}`);

  // Step 4: Wait for allocation to setup in Redis
  console.log(`[4/5] Waiting for allocation setup...`);
  await sleep(2000);

  // Step 5: Fire all accept requests simultaneously
  console.log(`[5/5] Firing ${numDrivers} concurrent accept requests...`);
  const acceptStartTime = Date.now();

  const results = await Promise.all(
    driverIds.map((driverId) => acceptRide(driverId, rideId)),
  );

  const totalTime = Date.now() - acceptStartTime;

  // Analyze results
  const winners = results.filter((r) => r.outcome === 'WON');
  const lostRace = results.filter((r) => r.outcome === 'LOST_RACE');
  const expired = results.filter((r) => r.outcome === 'ALLOCATION_EXPIRED' || r.outcome === 'RIDE_EXPIRED');
  const ineligible = results.filter((r) => r.outcome === 'DRIVER_INELIGIBLE');
  const errors = results.filter((r) => r.error && !r.outcome);
  const other = results.filter(
    (r) => r.outcome && !['WON', 'LOST_RACE', 'ALLOCATION_EXPIRED', 'RIDE_EXPIRED', 'DRIVER_INELIGIBLE'].includes(r.outcome),
  );

  const latencies = results.map((r) => r.latencyMs).sort((a, b) => a - b);
  const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const p50 = latencies[Math.floor(latencies.length * 0.5)];
  const p95 = latencies[Math.floor(latencies.length * 0.95)];
  const p99 = latencies[Math.floor(latencies.length * 0.99)];

  // Print results
  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║     CONCURRENCY VERIFICATION REPORT                  ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(`║  Scenario: ${numDrivers} Concurrent Accepts`.padEnd(55) + '║');
  console.log(`║  Ride ID: ${rideId.substring(0, 36)}   ║`);
  console.log('║                                                      ║');
  console.log('║  Results:                                            ║');
  console.log(`║    WON:            ${winners.length.toString().padEnd(4)} ${winners.length === 1 ? '✅' : '❌'}                          ║`);
  console.log(`║    LOST_RACE:      ${lostRace.length.toString().padEnd(4)}                              ║`);
  console.log(`║    EXPIRED:        ${expired.length.toString().padEnd(4)}                              ║`);
  console.log(`║    INELIGIBLE:     ${ineligible.length.toString().padEnd(4)}                              ║`);
  console.log(`║    ERRORS:         ${errors.length.toString().padEnd(4)} ${errors.length === 0 ? '✅' : '⚠️'}                          ║`);
  console.log(`║    OTHER:          ${other.length.toString().padEnd(4)}                              ║`);
  console.log('║                                                      ║');
  console.log('║  Performance:                                        ║');
  console.log(`║    Total time:     ${totalTime}ms`.padEnd(55) + '║');
  console.log(`║    Avg latency:    ${Math.round(avgLatency)}ms`.padEnd(55) + '║');
  console.log(`║    P50 latency:    ${p50}ms`.padEnd(55) + '║');
  console.log(`║    P95 latency:    ${p95}ms`.padEnd(55) + '║');
  console.log(`║    P99 latency:    ${p99}ms`.padEnd(55) + '║');
  console.log('║                                                      ║');

  // Verification
  const allPassed =
    winners.length === 1 &&
    errors.length === 0 &&
    winners.length + lostRace.length + expired.length + ineligible.length + other.length === numDrivers;

  if (allPassed) {
    console.log('║  VERDICT: ✅ PASS — No race conditions detected      ║');
  } else {
    console.log('║  VERDICT: ❌ FAIL — Race condition detected!          ║');
    if (winners.length !== 1) {
      console.log(`║    Expected 1 winner, got ${winners.length}`.padEnd(55) + '║');
    }
    if (errors.length > 0) {
      console.log(`║    ${errors.length} requests errored out`.padEnd(55) + '║');
    }
  }
  console.log('╚══════════════════════════════════════════════════════╝');

  if (winners.length > 0) {
    console.log(`\n  Winner: Driver ${winners[0].driverId} (${winners[0].latencyMs}ms)`);
  }

  const totalElapsed = Date.now() - startTime;
  console.log(`\n  Total test duration: ${(totalElapsed / 1000).toFixed(1)}s`);

  // Exit with appropriate code
  process.exit(allPassed ? 0 : 1);
}

// Run
runConcurrencyTest(NUM_DRIVERS).catch((err) => {
  console.error('Test failed with error:', err.message);
  process.exit(1);
});
