import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { IUseCase } from '@common/interfaces';
import { RideStatus } from '@common/enums';
import { addMs } from '@common/utils';
import { RideEntity } from '../domain/entities/ride.entity';
import { RIDE_REPOSITORY, IRideRepository } from '../infrastructure/repositories/ride.repository.interface';
import { CreateRideDto, RideResponseDto } from '../dto';

@Injectable()
export class CreateRideUseCase implements IUseCase<CreateRideDto, RideResponseDto> {
  private readonly logger = new Logger(CreateRideUseCase.name);

  constructor(
    @Inject(RIDE_REPOSITORY)
    private readonly rideRepository: IRideRepository,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async execute(input: CreateRideDto): Promise<RideResponseDto> {
    const maxLifetimeMs = this.configService.get<number>(
      'allocation.maxRideLifetimeMs',
      300_000,
    );

    const ride = new RideEntity();
    ride.riderId = input.riderId;
    ride.status = RideStatus.REQUESTED;
    ride.pickupLatitude = input.pickup.latitude;
    ride.pickupLongitude = input.pickup.longitude;
    ride.dropoffLatitude = input.dropoff.latitude;
    ride.dropoffLongitude = input.dropoff.longitude;
    ride.vehicleType = input.vehicleType!;
    ride.searchRadiusKm = input.searchRadiusKm!;
    ride.maxDriversToNotify = input.maxDriversToNotify!;
    ride.maxAttempts = input.maxAttempts!;
    ride.currentAttempt = 0;
    ride.requestedAt = new Date();
    ride.expiresAt = addMs(new Date(), maxLifetimeMs);

    const saved = await this.rideRepository.save(ride);

    this.logger.log(`Ride ${saved.id} created for rider ${saved.riderId}`);

    this.eventEmitter.emit('ride.created', {
      rideId: saved.id,
      riderId: saved.riderId,
      pickup: { latitude: saved.pickupLatitude, longitude: saved.pickupLongitude },
      dropoff: { latitude: saved.dropoffLatitude, longitude: saved.dropoffLongitude },
      vehicleType: saved.vehicleType,
      searchRadiusKm: saved.searchRadiusKm,
      maxDriversToNotify: saved.maxDriversToNotify,
      maxAttempts: saved.maxAttempts,
    });

    return this.toResponse(saved);
  }

  private toResponse(ride: RideEntity): RideResponseDto {
    return {
      id: ride.id,
      riderId: ride.riderId,
      status: ride.status,
      pickup: { latitude: ride.pickupLatitude, longitude: ride.pickupLongitude },
      dropoff: { latitude: ride.dropoffLatitude, longitude: ride.dropoffLongitude },
      vehicleType: ride.vehicleType,
      searchRadiusKm: ride.searchRadiusKm,
      currentAttempt: ride.currentAttempt,
      maxAttempts: ride.maxAttempts,
      assignedDriverId: ride.assignedDriverId,
      assignedAt: ride.assignedAt,
      requestedAt: ride.requestedAt,
      expiresAt: ride.expiresAt,
      cancelledAt: ride.cancelledAt,
      createdAt: ride.createdAt,
    };
  }
}
