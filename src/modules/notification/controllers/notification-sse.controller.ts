import { Controller, Get, Param, Res, HttpCode, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { UuidValidationPipe } from '@common/pipes/uuid-validation.pipe';
import { SSEConnectionManagerService } from '../domain/services/sse-connection-manager.service';

@Controller('v1/drivers')
export class NotificationSSEController {
  constructor(private readonly sseManager: SSEConnectionManagerService) {}

  @Get(':driverId/events')
  @HttpCode(HttpStatus.OK)
  async streamEvents(
    @Param('driverId', UuidValidationPipe) driverId: string,
    @Res() res: Response,
  ): Promise<void> {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    // Send initial connection event
    res.write(`event: connected\n`);
    res.write(`data: ${JSON.stringify({ driverId, connectedAt: new Date().toISOString() })}\n\n`);

    // Register this SSE connection
    this.sseManager.registerConnection(driverId, res);

    // Keep connection open - NestJS will not close it since we used @Res()
    // Connection cleanup is handled by the 'close' event listener in SSEConnectionManagerService
  }

  @Get(':driverId/events/status')
  async getConnectionStatus(
    @Param('driverId', UuidValidationPipe) driverId: string,
  ): Promise<{ connected: boolean; totalConnections: number }> {
    return {
      connected: this.sseManager.isConnected(driverId),
      totalConnections: this.sseManager.getConnectionCount(),
    };
  }
}
