import { Injectable, Inject, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IUseCase } from '@common/interfaces';
import { RideStatus } from '@common/enums';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { RIDE_REPOSITORY, IRideRepository } from '../infrastructure/repositories/ride.repository.interface';
import { RideStateMachineService } from '../domain/services/ride-state-machine.service';
import { RideResponseDto } from '../dto';

interface CancelRideInput {
  rideId: string;
  reason?: string;
}

@Injectable()
export class CancelRideUseCase implements IUseCase<CancelRideInput, RideResponseDto> {
  private readonly logger = new Logger(CancelRideUseCase.name);

  constructor(
    @Inject(RIDE_REPOSITORY)
    private readonly rideRepository: IRideRepository,
    private readonly stateMachine: RideStateMachineService,
    private readonly redisService: RedisService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async execute(input: CancelRideInput): Promise<RideResponseDto> {
    const { rideId, reason } = input;

    const ride = await this.rideRepository.findByIdOrFail(rideId);

    this.stateMachine.validateTransition(ride.status, RideStatus.CANCELLED);

    // Cancel in Redis atomically
    await this.redisService.evalScript(
      'cancel-allocation',
      [REDIS_KEYS.RIDE_ALLOCATION(rideId), REDIS_KEYS.RIDE_ACCEPTED(rideId)],
      [''],
    );

    // Persist cancellation
    ride.status = RideStatus.CANCELLED;
    ride.cancelledAt = new Date();
    ride.cancellationReason = reason || null;
    const updated = await this.rideRepository.save(ride);

    this.logger.log(`Ride ${rideId} cancelled. Reason: ${reason || 'none'}`);

    this.eventEmitter.emit('ride.cancelled', {
      rideId,
      reason,
    });

    return {
      id: updated.id,
      riderId: updated.riderId,
      status: updated.status,
      pickup: { latitude: updated.pickupLatitude, longitude: updated.pickupLongitude },
      dropoff: { latitude: updated.dropoffLatitude, longitude: updated.dropoffLongitude },
      vehicleType: updated.vehicleType,
      searchRadiusKm: updated.searchRadiusKm,
      currentAttempt: updated.currentAttempt,
      maxAttempts: updated.maxAttempts,
      assignedDriverId: updated.assignedDriverId,
      assignedAt: updated.assignedAt,
      requestedAt: updated.requestedAt,
      expiresAt: updated.expiresAt,
      cancelledAt: updated.cancelledAt,
      createdAt: updated.createdAt,
    };
  }
}
