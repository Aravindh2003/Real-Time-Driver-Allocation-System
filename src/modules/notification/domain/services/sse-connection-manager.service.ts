import { Injectable, Logger } from '@nestjs/common';
import { Response } from 'express';

export interface SSEConnection {
  response: Response;
  driverId: string;
  connectedAt: Date;
  lastEventId: number;
}

@Injectable()
export class SSEConnectionManagerService {
  private readonly logger = new Logger(SSEConnectionManagerService.name);
  private readonly connections = new Map<string, SSEConnection>();
  private readonly heartbeatInterval: NodeJS.Timeout;

  constructor() {
    // Heartbeat every 30 seconds to keep connections alive through proxies
    this.heartbeatInterval = setInterval(() => this.sendHeartbeats(), 30_000);
  }

  registerConnection(driverId: string, response: Response): void {
    // Close existing connection for this driver if any
    this.removeConnection(driverId);

    const connection: SSEConnection = {
      response,
      driverId,
      connectedAt: new Date(),
      lastEventId: 0,
    };

    this.connections.set(driverId, connection);

    this.logger.log(`SSE connection registered for driver ${driverId} (total: ${this.connections.size})`);

    // Handle client disconnect
    response.on('close', () => {
      this.connections.delete(driverId);
      this.logger.debug(`SSE connection closed for driver ${driverId} (total: ${this.connections.size})`);
    });
  }

  removeConnection(driverId: string): void {
    const existing = this.connections.get(driverId);
    if (existing) {
      try {
        existing.response.end();
      } catch {
        // Connection already closed
      }
      this.connections.delete(driverId);
    }
  }

  sendEvent(driverId: string, event: string, data: Record<string, unknown>): boolean {
    const connection = this.connections.get(driverId);
    if (!connection) {
      return false;
    }

    try {
      connection.lastEventId++;
      const eventId = connection.lastEventId;

      connection.response.write(`id: ${eventId}\n`);
      connection.response.write(`event: ${event}\n`);
      connection.response.write(`data: ${JSON.stringify(data)}\n\n`);

      return true;
    } catch (error) {
      this.logger.warn(`Failed to send SSE event to driver ${driverId}`, (error as Error).message);
      this.connections.delete(driverId);
      return false;
    }
  }

  isConnected(driverId: string): boolean {
    return this.connections.has(driverId);
  }

  getConnectionCount(): number {
    return this.connections.size;
  }

  private sendHeartbeats(): void {
    for (const [driverId, connection] of this.connections) {
      try {
        connection.response.write(`:heartbeat\n\n`);
      } catch {
        this.connections.delete(driverId);
      }
    }
  }

  onModuleDestroy(): void {
    clearInterval(this.heartbeatInterval);
    for (const [, connection] of this.connections) {
      try {
        connection.response.end();
      } catch {
        // Ignore
      }
    }
    this.connections.clear();
  }
}
