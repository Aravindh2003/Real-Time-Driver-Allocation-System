import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import { RedisService } from '@redis/redis.service';
import { REDIS_KEYS } from '@common/constants';
import { NotificationStatus, NotificationType } from '@common/enums';
import { GeoPoint } from '@common/types';
import { DriverNotificationEntity } from '../entities/driver-notification.entity';
import { SSEConnectionManagerService } from './sse-connection-manager.service';

interface DriversNotifiedEvent {
  rideId: string;
  driverIds: string[];
  attemptNumber: number;
  pickup: GeoPoint;
  expiresAt: Date;
}

interface RideCancelledEvent {
  rideId: string;
  reason?: string;
}

@Injectable()
export class NotificationDeliveryService {
  private readonly logger = new Logger(NotificationDeliveryService.name);

  constructor(
    private readonly sseManager: SSEConnectionManagerService,
    private readonly redisService: RedisService,
    @InjectRepository(DriverNotificationEntity)
    private readonly notificationRepo: Repository<DriverNotificationEntity>,
  ) {}

  @OnEvent('allocation.driversNotified')
  async handleDriversNotified(event: DriversNotifiedEvent): Promise<void> {
    const { rideId, driverIds, attemptNumber, pickup, expiresAt } = event;

    this.logger.log(
      `Sending ride offer to ${driverIds.length} drivers for ride=${rideId} attempt=${attemptNumber}`,
    );

    const notifications: DriverNotificationEntity[] = [];
    let delivered = 0;

    for (const driverId of driverIds) {
      // Create notification record
      const notification = new DriverNotificationEntity();
      notification.rideId = rideId;
      notification.driverId = driverId;
      notification.attemptNumber = attemptNumber;
      notification.type = NotificationType.RIDE_OFFER;
      notification.status = NotificationStatus.PENDING;
      notification.expiresAt = expiresAt;
      notification.sentAt = new Date();
      notifications.push(notification);

      // Attempt SSE delivery
      const sent = this.sseManager.sendEvent(driverId, 'ride_offer', {
        rideId,
        pickup,
        expiresAt: expiresAt.toISOString(),
        attemptNumber,
      });

      if (sent) {
        notification.status = NotificationStatus.DELIVERED;
        notification.deliveredAt = new Date();
        delivered++;
      } else {
        notification.status = NotificationStatus.SENT;
        // Also publish to Redis for potential multi-node pickup
        await this.redisService.publish(`notification:${driverId}`, JSON.stringify({
          type: 'ride_offer',
          rideId,
          pickup,
          expiresAt: expiresAt.toISOString(),
          attemptNumber,
        }));
      }
    }

    // Bulk save notifications
    await this.notificationRepo.save(notifications);

    this.logger.log(
      `Notifications sent for ride=${rideId}: ${delivered}/${driverIds.length} delivered via SSE`,
    );
  }

  @OnEvent('ride.cancelled')
  async handleRideCancelled(event: RideCancelledEvent): Promise<void> {
    const { rideId, reason } = event;

    // Get all notified drivers for this ride
    const notifiedDrivers = await this.redisService.smembers(REDIS_KEYS.RIDE_NOTIFIED(rideId));
    const allNotifiedDrivers = await this.redisService.smembers(REDIS_KEYS.RIDE_NOTIFIED_ALL(rideId));
    const driverIds = [...new Set([...notifiedDrivers, ...allNotifiedDrivers])];

    for (const driverId of driverIds) {
      this.sseManager.sendEvent(driverId, 'ride_cancelled', {
        rideId,
        reason: reason || 'Ride cancelled by rider',
      });
    }

    this.logger.log(`Cancellation notification sent to ${driverIds.length} drivers for ride=${rideId}`);
  }

  async sendCustomNotification(
    driverId: string,
    event: string,
    data: Record<string, unknown>,
  ): Promise<boolean> {
    return this.sseManager.sendEvent(driverId, event, data);
  }
}
