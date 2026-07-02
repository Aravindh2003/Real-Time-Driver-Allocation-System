export const REDIS_KEYS = {
  DRIVER_GEO_LOCATIONS: 'driver:geo:locations',
  DRIVER_STATUS: (driverId: string): string => `driver:status:${driverId}`,
  DRIVER_META: (driverId: string): string => `driver:meta:${driverId}`,
  RIDE_ALLOCATION: (rideId: string): string => `ride:allocation:${rideId}`,
  RIDE_ACCEPTED: (rideId: string): string => `ride:accepted:${rideId}`,
  RIDE_NOTIFIED: (rideId: string): string => `ride:notified:${rideId}`,
  RIDE_NOTIFIED_ALL: (rideId: string): string => `ride:notified:all:${rideId}`,
  RIDE_IDEMPOTENCY: (rideId: string, driverId: string): string =>
    `ride:idempotency:${rideId}:${driverId}`,
  RIDE_LOCK: (rideId: string): string => `ride:lock:${rideId}`,
  NOTIFICATION_STREAM: (driverId: string): string => `notification:stream:${driverId}`,
  ALLOCATION_METRICS: (date: string): string => `allocation:metrics:${date}`,
} as const;

export const REDIS_TTL = {
  ALLOCATION_STATE: 1800,
  IDEMPOTENCY_CACHE: 3600,
  DRIVER_META_CACHE: 300,
  LOCK_KEY: 10,
  NOTIFICATION_QUEUE: 300,
  ACCEPTED_KEY: 300,
  NOTIFICATION_STREAM: 300,
  METRICS: 172800,
} as const;
