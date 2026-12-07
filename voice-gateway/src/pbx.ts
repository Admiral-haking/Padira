import type { CallState, RecordingState } from "./contracts.js";
import { GatewayError } from "./errors.js";
import type {
  ProviderReadiness,
  VoiceCallAction,
  VoiceCapability,
  VoiceProvider,
} from "./providers.js";

export interface PbxCallResult {
  provider?: VoiceProvider;
  gatewayCallId: string;
  state: CallState;
  recording: RecordingState;
  recordingKey?: string;
}

export interface PbxRecordingResult {
  status: number;
  contentType?: string;
  body: Uint8Array;
}

export interface PbxAdapter {
  readonly provider?: VoiceProvider;
  readonly directOutbound?: boolean;
  originate(input: {
    customerNumber: string;
    agentDestination: string;
    recording: true;
  }): Promise<PbxCallResult>;
  getCall(gatewayCallId: string): Promise<PbxCallResult>;
  isReady?: () => Promise<boolean>;
  getReadiness?: () => Promise<ProviderReadiness>;
  getCapabilities?: () => Set<VoiceCapability>;
  getRecording?: (recordingKey: string) => Promise<PbxRecordingResult>;
  cancel?: (gatewayCallId: string) => Promise<PbxCallResult>;
  performAction?: (
    gatewayCallId: string,
    action: VoiceCallAction,
    payload?: Record<string, unknown>,
  ) => Promise<PbxCallResult>;
  listLiveCalls?: () => Promise<PbxCallResult[]>;
}

export class UnconfiguredPbxAdapter implements PbxAdapter {
  readonly provider = "asterisk" as const;
  readonly directOutbound = false;

  async originate(): Promise<PbxCallResult> {
    throw new GatewayError(
      "مرکز تماس هنوز تنظیم نشده است.",
      "PBX_UNAVAILABLE",
      503,
      true,
    );
  }

  async getCall(): Promise<PbxCallResult> {
    throw new GatewayError(
      "مرکز تماس هنوز تنظیم نشده است.",
      "PBX_UNAVAILABLE",
      503,
      true,
    );
  }

  async isReady(): Promise<boolean> {
    return false;
  }
}

/**
 * Keeps the HTTP gateway alive while an administrator rotates ARI settings.
 * The web process never writes Asterisk configuration files; it only swaps the
 * validated adapter used for subsequent calls.
 */
export class ReloadablePbxAdapter implements PbxAdapter {
  readonly provider = "asterisk" as const;

  constructor(private delegate: PbxAdapter = new UnconfiguredPbxAdapter()) {}

  setDelegate(delegate: PbxAdapter): void {
    this.delegate = delegate;
  }

  async originate(input: {
    customerNumber: string;
    agentDestination: string;
    recording: true;
  }): Promise<PbxCallResult> {
    return this.delegate.originate(input);
  }

  async getCall(gatewayCallId: string): Promise<PbxCallResult> {
    return this.delegate.getCall(gatewayCallId);
  }

  async isReady(): Promise<boolean> {
    return this.delegate.isReady ? this.delegate.isReady() : false;
  }

  async getReadiness(): Promise<ProviderReadiness> {
    if (this.delegate.getReadiness) return this.delegate.getReadiness();
    return {
      provider: "asterisk",
      ready: false,
      code: "PBX_UNAVAILABLE",
      capabilities: [...(this.delegate.getCapabilities?.() ?? [])],
    };
  }

  getCapabilities(): Set<VoiceCapability> {
    return new Set(this.delegate.getCapabilities?.() ?? []);
  }

  get directOutbound(): boolean {
    return this.delegate.directOutbound === true;
  }

  async cancel(gatewayCallId: string): Promise<PbxCallResult> {
    if (!this.delegate.cancel)
      throw new GatewayError("لغو تماس توسط PBX پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return this.delegate.cancel(gatewayCallId);
  }

  async performAction(
    gatewayCallId: string,
    action: VoiceCallAction,
    payload?: Record<string, unknown>,
  ): Promise<PbxCallResult> {
    if (!this.delegate.performAction)
      throw new GatewayError("عملیات تماس توسط PBX پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return this.delegate.performAction(gatewayCallId, action, payload);
  }

  async listLiveCalls(): Promise<PbxCallResult[]> {
    if (!this.delegate.listLiveCalls) return [];
    return this.delegate.listLiveCalls();
  }

  async getRecording(recordingKey: string): Promise<PbxRecordingResult> {
    if (!this.delegate.getRecording)
      throw new GatewayError(
        "ضبط تماس توسط PBX پشتیبانی نمی‌شود.",
        "PROVIDER_UNSUPPORTED",
        501,
      );
    return this.delegate.getRecording(recordingKey);
  }
}
