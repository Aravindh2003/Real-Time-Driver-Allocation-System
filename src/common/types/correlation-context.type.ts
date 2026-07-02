export interface CorrelationContext {
  correlationId: string;
  requestId: string;
  timestamp: Date;
  path?: string;
  method?: string;
  userAgent?: string;
}
