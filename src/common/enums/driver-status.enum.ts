export enum DriverStatus {
  OFFLINE = 'OFFLINE',
  ONLINE = 'ONLINE',
  AVAILABLE = 'AVAILABLE',
  BUSY = 'BUSY',
  NOTIFIED = 'NOTIFIED',
  RESPONDING = 'RESPONDING',
  ON_TRIP = 'ON_TRIP',
  INACTIVE = 'INACTIVE',
}

export const ACCEPTING_DRIVER_STATUSES: ReadonlySet<DriverStatus> = new Set([
  DriverStatus.NOTIFIED,
  DriverStatus.RESPONDING,
]);

export const NOTIFIABLE_DRIVER_STATUSES: ReadonlySet<DriverStatus> = new Set([
  DriverStatus.AVAILABLE,
]);
