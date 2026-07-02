export function nowMs(): number {
  return Date.now();
}

export function nowDate(): Date {
  return new Date();
}

export function addMs(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}

export function isExpired(expiresAt: Date): boolean {
  return Date.now() > expiresAt.getTime();
}

export function msUntilExpiry(expiresAt: Date): number {
  return Math.max(0, expiresAt.getTime() - Date.now());
}

export function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60_000).toFixed(1)}m`;
}
