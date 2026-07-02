import { Injectable, Inject } from '@nestjs/common';
import { IUseCase } from '@common/interfaces';
import { RIDE_REPOSITORY, IRideRepository } from '../infrastructure/repositories/ride.repository.interface';
import { RideResponseDto } from '../dto';

@Injectable()
export class GetRideStatusUseCase implements IUseCase<string, RideResponseDto> {
  constructor(
    @Inject(RIDE_REPOSITORY)
    private readonly rideRepository: IRideRepository,
  ) {}

  async execute(rideId: string): Promise<RideResponseDto> {
    const ride = await this.rideRepository.findByIdOrFail(rideId);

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
