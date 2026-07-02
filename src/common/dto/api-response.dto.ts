export class ApiResponseDto<T> {
  success!: boolean;
  data!: T | null;
  meta!: {
    requestId: string;
    timestamp: string;
    latencyMs?: number;
  };
  error!: {
    code: string;
    message: string;
    details: Record<string, unknown> | null;
  } | null;
}
