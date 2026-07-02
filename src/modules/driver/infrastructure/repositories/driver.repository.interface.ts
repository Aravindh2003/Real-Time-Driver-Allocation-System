import { DriverEntity } from '@modules/driver/domain/entities/driver.entity';
import { DriverStatus } from '@common/enums';

export interface IDriverRepository {
  findById(id: string): Promise<DriverEntity | null>;
  findByIdOrFail(id: string): Promise<DriverEntity>;
  save(driver: DriverEntity): Promise<DriverEntity>;
  updateStatus(id: string, status: DriverStatus, version: number): Promise<DriverEntity>;
  updateLocation(id: string, latitude: number, longitude: number): Promise<void>;
  findAvailableDrivers(limit: number): Promise<DriverEntity[]>;
}

export const DRIVER_REPOSITORY = Symbol('DRIVER_REPOSITORY');
