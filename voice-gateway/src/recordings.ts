import type { RecordingState } from "./contracts.js";
import { GatewayError } from "./errors.js";

export interface RecordingStore {
  getSignedUrl(input: {
    recordingKey: string;
    expiresInSeconds: number;
  }): Promise<{ url: string; expiresAt: string }>;
  isReady?: () => Promise<boolean>;
}

export class UnavailableRecordingStore implements RecordingStore {
  async getSignedUrl(): Promise<{ url: string; expiresAt: string }> {
    throw new GatewayError(
      "ضبط تماس در دسترس نیست.",
      "RECORDING_UNAVAILABLE",
      503,
      true,
    );
  }

  async isReady(): Promise<boolean> {
    return false;
  }
}

export function canServeRecording(
  state: RecordingState,
  key: string | undefined,
): boolean {
  return state === "available" && Boolean(key);
}
