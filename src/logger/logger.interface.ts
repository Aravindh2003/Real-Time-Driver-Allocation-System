export interface IAppLogger {
  log(message: string, context?: string, meta?: Record<string, unknown>): void;
  error(message: string, trace?: string, context?: string, meta?: Record<string, unknown>): void;
  warn(message: string, context?: string, meta?: Record<string, unknown>): void;
  debug(message: string, context?: string, meta?: Record<string, unknown>): void;
  verbose(message: string, context?: string, meta?: Record<string, unknown>): void;
}

export const APP_LOGGER = Symbol('APP_LOGGER');
