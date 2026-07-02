-- cancel-allocation.lua
-- Atomically cancel a ride allocation
--
-- KEYS[1] = ride:allocation:{rideId}  (Hash)
-- KEYS[2] = ride:accepted:{rideId}    (String)
--
-- ARGV[1] = expected current status (or empty for any)
--
-- Returns: "OK" if cancelled, "ALREADY_TERMINAL" if ride is in terminal state

local rideAllocationKey = KEYS[1]
local rideAcceptedKey = KEYS[2]

local expectedStatus = ARGV[1]

local currentStatus = redis.call('HGET', rideAllocationKey, 'status')

if not currentStatus then
  return 'NOT_FOUND'
end

-- Check if already in terminal state
if currentStatus == 'ASSIGNED' or currentStatus == 'CANCELLED' or currentStatus == 'FAILED' or currentStatus == 'EXPIRED' then
  return 'ALREADY_TERMINAL'
end

-- If expected status provided, verify it matches
if expectedStatus ~= '' and currentStatus ~= expectedStatus then
  return 'STATUS_MISMATCH'
end

-- Cancel the allocation
redis.call('HSET', rideAllocationKey, 'status', 'CANCELLED')
redis.call('DEL', rideAcceptedKey)

return 'OK'
