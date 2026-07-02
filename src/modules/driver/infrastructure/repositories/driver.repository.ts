import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';
import { IDriverRepository } from './driver.repository.interface';
import { DriverStatus } from '@common/enums';
import { DriverNotFoundException } from '@common/exceptions';

@Injectable()
export class DriverRepository implements IDriverRepository {
  constructor(
    @InjectRepository(DriverEntity)
    private readonly repo: Repository<DriverEntity>,
  ) {}

  async findById(id: string): Promise<DriverEntity | null> {
    return this.repo.findOne({ where: { id, isDeleted: false } });
  }

  async findByIdOrFail(id: string): Promise<DriverEntity> {
    const driver = await this.findById(id);
    if (!driver) throw new DriverNotFoundException(id);
    return driver;
  }

  async save(driver: DriverEntity): Promise<DriverEntity> {
    return this.repo.save(driver);
  }

  async updateStatus(id: string, status: DriverStatus, version: number): Promise<DriverEntity> {
    const result = await this.repo
      .createQueryBuilder()
      .update(DriverEntity)
      .set({ status, updatedAt: new Date() })
      .where('id = :id AND version = :version AND is_deleted = false', { id, version })
      .returning('*')
      .execute();

    if (result.affected === 0) {
      throw new DriverNotFoundException(id);
    }

    return result.raw[0] as DriverEntity;
  }

  async updateLocation(id: string, latitude: number, longitude: number): Promise<void> {
    await this.repo.update(
      { id },
      {
        currentLatitude: latitude,
        currentLongitude: longitude,
        lastLocationUpdateAt: new Date(),
      },
    );
  }

  async findAvailableDrivers(limit: number): Promise<DriverEntity[]> {
    return this.repo.find({
      where: { status: DriverStatus.AVAILABLE, isDeleted: false },
      take: limit,
    });
  }
}
