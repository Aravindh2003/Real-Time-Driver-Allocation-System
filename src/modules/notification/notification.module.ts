import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DriverNotificationEntity } from './domain/entities/driver-notification.entity';
import { SSEConnectionManagerService } from './domain/services/sse-connection-manager.service';
import { NotificationDeliveryService } from './domain/services/notification-delivery.service';
import { NotificationSSEController } from './controllers/notification-sse.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DriverNotificationEntity])],
  controllers: [NotificationSSEController],
  providers: [SSEConnectionManagerService, NotificationDeliveryService],
  exports: [SSEConnectionManagerService, NotificationDeliveryService],
})
export class NotificationModule {}
