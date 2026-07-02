import { registerAs } from '@nestjs/config';
import { ALLOCATION_DEFAULTS } from '@common/constants';

export const allocationConfig = registerAs('allocation', () => ({
  acceptanceWindowMs: parseInt(
    process.env.ALLOCATION_ACCEPTANCE_WINDOW_MS || String(ALLOCATION_DEFAULTS.ACCEPTANCE_WINDOW_MS),
    10,
  ),
  maxRetryAttempts: parseInt(
    process.env.ALLOCATION_MAX_RETRY_ATTEMPTS || String(ALLOCATION_DEFAULTS.MAX_RETRY_ATTEMPTS),
    10,
  ),
  retryBackoffBaseMs: parseInt(
    process.env.ALLOCATION_RETRY_BACKOFF_BASE_MS ||
      String(ALLOCATION_DEFAULTS.RETRY_BACKOFF_BASE_MS),
    10,
  ),
  retryBackoffMultiplier: parseFloat(
    process.env.ALLOCATION_RETRY_BACKOFF_MULTIPLIER ||
      String(ALLOCATION_DEFAULTS.RETRY_BACKOFF_MULTIPLIER),
  ),
  retryBackoffMaxMs: parseInt(
    process.env.ALLOCATION_RETRY_BACKOFF_MAX_MS || String(ALLOCATION_DEFAULTS.RETRY_BACKOFF_MAX_MS),
    10,
  ),
  searchRadiusKm: parseFloat(
    process.env.ALLOCATION_SEARCH_RADIUS_KM || String(ALLOCATION_DEFAULTS.SEARCH_RADIUS_KM),
  ),
  searchRadiusExpansionKm: parseFloat(
    process.env.ALLOCATION_SEARCH_RADIUS_EXPANSION_KM ||
      String(ALLOCATION_DEFAULTS.SEARCH_RADIUS_EXPANSION_KM),
  ),
  maxSearchRadiusKm: parseFloat(
    process.env.ALLOCATION_MAX_SEARCH_RADIUS_KM || String(ALLOCATION_DEFAULTS.MAX_SEARCH_RADIUS_KM),
  ),
  maxDriversToNotify: parseInt(
    process.env.ALLOCATION_MAX_DRIVERS_TO_NOTIFY ||
      String(ALLOCATION_DEFAULTS.MAX_DRIVERS_TO_NOTIFY),
    10,
  ),
  maxRideLifetimeMs: parseInt(
    process.env.ALLOCATION_MAX_RIDE_LIFETIME_MS || String(ALLOCATION_DEFAULTS.MAX_RIDE_LIFETIME_MS),
    10,
  ),
  notificationTtlMs: parseInt(
    process.env.ALLOCATION_NOTIFICATION_TTL_MS || String(ALLOCATION_DEFAULTS.NOTIFICATION_TTL_MS),
    10,
  ),
  excludePreviouslyNotified:
    process.env.ALLOCATION_EXCLUDE_PREVIOUSLY_NOTIFIED !== 'false',
}));
