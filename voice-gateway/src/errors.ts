import type { VoiceErrorCode } from "./contracts.js";

export class GatewayError extends Error {
  constructor(
    message: string,
    public readonly code:
      | VoiceErrorCode
      | "INVALID_REQUEST"
      | "UNAUTHORIZED"
      | "NOT_FOUND"
      | "NOT_READY",
    public readonly status: number,
    public readonly retryable = false,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "GatewayError";
  }
}

export function errorPayload(error: unknown) {
  if (error instanceof GatewayError) {
    return {
      status: error.status,
      payload: {
        ok: false,
        code: error.code,
        error: error.message,
        ...(error.retryable ? { retryable: true } : {}),
        ...(error.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: error.retryAfterSeconds }
          : {}),
      },
    };
  }
  return {
    status: 500,
    payload: {
      ok: false,
      code: "CALL_FAILED",
      error: "خطای داخلی سرویس تماس.",
    },
  };
}
