-- allocation-accept.lua
-- Atomic ride acceptance with race resolution
--
-- KEYS[1] = ride:allocation:{rideId}  (Hash: status, winnerId, attemptNumber, expiresAt)
-- KEYS[2] = ride:accepted:{rideId}    (String: winning driver ID, SET only once via SETNX)
-- KEYS[3] = ride:notified:{rideId}    (Set: driver IDs that were notified in current attempt)
-- KEYS[4] = driver:status:{driverId}  (String: current driver status in Redis)
-- KEYS[5] = ride:idempotency:{rideId}:{driverId}  (String: cached outcome for idempotency)
--
-- ARGV[1] = driverId
-- ARGV[2] = current timestamp (ms)
-- ARGV[3] = idempotency TTL (seconds)
--
-- Returns JSON: { outcome: string, idempotent: boolean }

local rideAllocationKey = KEYS[1]
local rideAcceptedKey = KEYS[2]
local rideNotifiedKey = KEYS[3]
local driverStatusKey = KEYS[4]
local idempotencyKey = KEYS[5]

local driverId = ARGV[1]
local nowMs = tonumber(ARGV[2])
local idempotencyTtl = tonumber(ARGV[3])

-- Step 1: Idempotency check - return cached outcome if already processed
local previousOutcome = redis.call('GET', idempotencyKey)
if previousOutcome then
  return '{"outcome":"' .. previousOutcome .. '","idempotent":true}'
end

-- Step 2: Check if ride allocation state exists and is accepting
local rideStatus = redis.call('HGET', rideAllocationKey, 'status')
if not rideStatus then
  redis.call('SET', idempotencyKey, 'RIDE_EXPIRED', 'EX', idempotencyTtl)
  return '{"outcome":"RIDE_EXPIRED","idempotent":false}'
end

if rideStatus == 'CANCELLED' then
  redis.call('SET', idempotencyKey, 'RIDE_CANCELLED', 'EX', idempotencyTtl)
  return '{"outcome":"RIDE_CANCELLED","idempotent":false}'
end

if rideStatus ~= 'WAITING_FOR_ACCEPTANCE' then
  redis.call('SET', idempotencyKey, 'RIDE_EXPIRED', 'EX', idempotencyTtl)
  return '{"outcome":"RIDE_EXPIRED","idempotent":false}'
end

-- Step 3: Check acceptance window hasn't expired
local expiresAt = redis.call('HGET', rideAllocationKey, 'expiresAt')
if expiresAt and nowMs > tonumber(expiresAt) then
  redis.call('SET', idempotencyKey, 'RIDE_EXPIRED', 'EX', idempotencyTtl)
  return '{"outcome":"RIDE_EXPIRED","idempotent":false}'
end

-- Step 4: Verify driver was actually notified for this ride (security check)
local wasNotified = redis.call('SISMEMBER', rideNotifiedKey, driverId)
if wasNotified == 0 then
  redis.call('SET', idempotencyKey, 'DRIVER_INELIGIBLE', 'EX', idempotencyTtl)
  return '{"outcome":"DRIVER_INELIGIBLE","idempotent":false}'
end

-- Step 5: Verify driver is in a valid state to accept
local driverStatus = redis.call('GET', driverStatusKey)
if driverStatus ~= 'NOTIFIED' and driverStatus ~= 'RESPONDING' and driverStatus ~= 'AVAILABLE' then
  redis.call('SET', idempotencyKey, 'DRIVER_INELIGIBLE', 'EX', idempotencyTtl)
  return '{"outcome":"DRIVER_INELIGIBLE","idempotent":false}'
end

-- Step 6: THE ATOMIC RACE - attempt to claim the ride via SETNX
-- This is the single point of serialization. Only the first caller succeeds.
local claimed = redis.call('SETNX', rideAcceptedKey, driverId)

if claimed == 0 then
  -- Another driver won the race
  redis.call('SET', idempotencyKey, 'LOST_RACE', 'EX', idempotencyTtl)
  -- Reset this driver back to AVAILABLE since they lost
  redis.call('SET', driverStatusKey, 'AVAILABLE')
  return '{"outcome":"LOST_RACE","idempotent":false}'
end

-- Step 7: This driver WON! Update state atomically
-- Set TTL on accepted key as safety net (cleaned up by application after PG commit)
redis.call('EXPIRE', rideAcceptedKey, 300)

-- Update allocation state to ASSIGNING
redis.call('HSET', rideAllocationKey, 'status', 'ASSIGNING', 'winnerId', driverId, 'assignedAt', tostring(nowMs))

-- Mark driver as BUSY
redis.call('SET', driverStatusKey, 'BUSY')

-- Cache the winning outcome for idempotency
redis.call('SET', idempotencyKey, 'WON', 'EX', idempotencyTtl)

return '{"outcome":"WON","idempotent":false}'
