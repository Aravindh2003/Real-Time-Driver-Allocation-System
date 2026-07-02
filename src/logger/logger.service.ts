import { Injectable, LoggerService, Scope } from '@nestjs/common';
import { IAppLogger } from './logger.interface';
import pino from 'pino';

@Injectable({ scope: Scope.TRANSIENT })
export class AppLoggerService implements LoggerService, IAppLogger {
  private readonly logger: pino.Logger;
  private context?: string;

  constructor() {
    const isProduction = process.env.NODE_ENV === 'production';
    const level = process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug');

    this.logger = pino({
      level,
      transport: isProduction
        ? undefined
        : {
            target: 'pino-pretty',
            options: {
              colorize: true,
              singleLine: true,
              translateTime: 'SYS:HH:MM:ss.l',
              ignore: 'pid,hostname',
            },
          },
      serializers: {
        err: pino.stdSerializers.err,
      },
      base: {
        service: 'ride-allocation-system',
      },
      redact: {
        paths: ['password', 'token', 'authorization', 'cookie'],
        censor: '[REDACTED]',
      },
    });
  }

  setContext(context: string): void {
    this.context = context;
  }

  log(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.logger.info({ context: context || this.context, ...meta }, message);
  }

  error(
    message: string,
    trace?: string,
    context?: string,
    meta?: Record<string, unknown>,
  ): void {
    this.logger.error(
      { context: context || this.context, trace, ...meta },
      message,
    );
  }

  warn(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.logger.warn({ context: context || this.context, ...meta }, message);
  }

  debug(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.logger.debug({ context: context || this.context, ...meta }, message);
  }

  verbose(message: string, context?: string, meta?: Record<string, unknown>): void {
    this.logger.trace({ context: context || this.context, ...meta }, message);
  }
}
