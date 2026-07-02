import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, LessThan } from 'typeorm';
import { RideEntity } from '@modules/ride/domain/entities/ride.entity';
import { IRideRepository } from './ride.repository.interface';
import { RideStatus, ACTIVE_RIDE_STATUSES } from '@common/enums';
import { RideNotFoundException } from '@common/exceptions';

@Injectable()
export class RideRepository implements IRideRepository {
  constructor(
    @InjectRepository(RideEntity)
    private readonly repo: Repository<RideEntity>,
  ) {}

  async findById(id: string): Promise<RideEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findByIdOrFail(id: string): Promise<RideEntity> {
    const ride = await this.findById(id);
    if (!ride) throw new RideNotFoundException(id);
    return ride;
  }

  async save(ride: RideEntity): Promise<RideEntity> {
    return this.repo.save(ride);
  }

  async updateStatus(id: string, status: RideStatus, version: number): Promise<RideEntity> {
    let query: string;
    let params: unknown[];

    if (status === RideStatus.CANCELLED) {
      query = `UPDATE rides SET status = $1, updated_at = NOW(), cancelled_at = NOW(), version = version + 1 WHERE id = $2 AND version = $3 RETURNING *`;
      params = [status, id, version];
    } else {
      query = `UPDATE rides SET status = $1, updated_at = NOW(), version = version + 1 WHERE id = $2 AND version = $3 RETURNING *`;
      params = [status, id, version];
    }

    const result: Record<string, unknown>[] = await this.repo.query(query, params);

    if (!result || result.length === 0) {
      throw new RideNotFoundException(id);
    }

    return result[0] as unknown as RideEntity;
  }

  async findActiveRidesExpiring(before: Date): Promise<RideEntity[]> {
    const activeStatuses: RideStatus[] = Array.from(ACTIVE_RIDE_STATUSES);
    return this.repo.find({
      where: {
        status: In(activeStatuses) as unknown as RideStatus,
        expiresAt: LessThan(before),
      },
      order: { expiresAt: 'ASC' },
    });
  }

  async findByRiderId(riderId: string): Promise<RideEntity[]> {
    return this.repo.find({
      where: { riderId },
      order: { createdAt: 'DESC' },
      take: 20,
    });
  }
}
