import { ALLOCATION_DEFAULTS } from '@common/constants';

export function calculateBackoffMs(
  attemptNumber: number,
  baseMs: number = ALLOCATION_DEFAULTS.RETRY_BACKOFF_BASE_MS,
  multiplier: number = ALLOCATION_DEFAULTS.RETRY_BACKOFF_MULTIPLIER,
  maxMs: number = ALLOCATION_DEFAULTS.RETRY_BACKOFF_MAX_MS,
): number {
  const delay = baseMs * Math.pow(multiplier, attemptNumber - 1);
  const jitter = Math.random() * ALLOCATION_DEFAULTS.JITTER_MAX_MS;
  return Math.min(delay + jitter, maxMs);
}

export function calculateExpandedRadius(
  baseRadiusKm: number,
  attemptNumber: number,
  expansionKm: number = ALLOCATION_DEFAULTS.SEARCH_RADIUS_EXPANSION_KM,
  maxRadiusKm: number = ALLOCATION_DEFAULTS.MAX_SEARCH_RADIUS_KM,
): number {
  const expanded = baseRadiusKm + expansionKm * (attemptNumber - 1);
  return Math.min(expanded, maxRadiusKm);
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
