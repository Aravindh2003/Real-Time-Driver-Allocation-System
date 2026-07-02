import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { RideStatus } from '@common/enums';

export interface IRideRepository {
  findById(id: string): Promise<RideEntity | null>;
  findByIdOrFail(id: string): Promise<RideEntity>;
  save(ride: RideEntity): Promise<RideEntity>;
  updateStatus(id: string, status: RideStatus, version: number): Promise<RideEntity>;
  findActiveRidesExpiring(before: Date): Promise<RideEntity[]>;
  findByRiderId(riderId: string): Promise<RideEntity[]>;
}

export const RIDE_REPOSITORY = Symbol('RIDE_REPOSITORY');
