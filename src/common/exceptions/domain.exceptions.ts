import { HttpStatus } from '@nestjs/common';
import { ERROR_CODES } from '@common/constants';
import { BaseException } from './base.exception';

export class RideNotFoundException extends BaseException {
  constructor(rideId: string) {
    super(`Ride with ID ${rideId} not found`, ERROR_CODES.RIDE_NOT_FOUND, HttpStatus.NOT_FOUND, {
      rideId,
    });
  }
}

export class DriverNotFoundException extends BaseException {
  constructor(driverId: string) {
    super(
      `Driver with ID ${driverId} not found`,
      ERROR_CODES.DRIVER_NOT_FOUND,
      HttpStatus.NOT_FOUND,
      { driverId },
    );
  }
}

export class InvalidStateTransitionException extends BaseException {
  constructor(entityType: string, currentState: string, targetState: string) {
    super(
      `Invalid state transition for ${entityType}: ${currentState} → ${targetState}`,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      HttpStatus.CONFLICT,
      { entityType, currentState, targetState },
    );
  }
}

export class AllocationExpiredException extends BaseException {
  constructor(rideId: string) {
    super(
      'The acceptance window for this ride has expired',
      ERROR_CODES.ALLOCATION_EXPIRED,
      HttpStatus.GONE,
      { rideId },
    );
  }
}

export class DriverIneligibleException extends BaseException {
  constructor(driverId: string, rideId: string, reason?: string) {
    super(
      reason || 'Driver is not eligible to accept this ride',
      ERROR_CODES.DRIVER_INELIGIBLE,
      HttpStatus.CONFLICT,
      { driverId, rideId },
    );
  }
}

export class ConcurrencyConflictException extends BaseException {
  constructor(rideId: string) {
    super(
      'Another driver was assigned this ride',
      ERROR_CODES.LOST_RACE,
      HttpStatus.CONFLICT,
      { rideId, outcome: 'LOST_RACE' },
    );
  }
}

export class DuplicateRequestException extends BaseException {
  constructor(idempotencyKey: string) {
    super(
      'This request has already been processed',
      ERROR_CODES.DUPLICATE_REQUEST,
      HttpStatus.CONFLICT,
      { idempotencyKey },
    );
  }
}

export class RideCancelledException extends BaseException {
  constructor(rideId: string) {
    super('This ride has been cancelled', ERROR_CODES.RIDE_CANCELLED, HttpStatus.CONFLICT, {
      rideId,
    });
  }
}

export class RedisOperationException extends BaseException {
  constructor(operation: string, message?: string) {
    super(
      message || `Redis operation failed: ${operation}`,
      ERROR_CODES.REDIS_ERROR,
      HttpStatus.SERVICE_UNAVAILABLE,
      { operation },
    );
  }
}

export class DatabaseOperationException extends BaseException {
  constructor(operation: string, message?: string) {
    super(
      message || `Database operation failed: ${operation}`,
      ERROR_CODES.DATABASE_ERROR,
      HttpStatus.INTERNAL_SERVER_ERROR,
      { operation },
    );
  }
}
