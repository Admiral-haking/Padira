import { randomUUID } from "node:crypto";

import { MongoClient, type Collection, type Db } from "mongodb";

import { decryptSecret, encryptSecret } from "./crypto.js";
import {
  applyVoiceSecrets,
  configuredVoiceSecretPaths,
  mergeVoiceConfig,
  splitVoiceConfig,
  type VoiceConfigPatch,
  type VoiceSecretPath,
} from "./config.js";
import type { AgentRecord, CallRecord, NewCallRecord } from "./contracts.js";
import { GatewayError } from "./errors.js";

export interface CallStore {
  isReady(): Promise<boolean>;
  createAgent(input: {
    siteKey: string;
    agentId?: string;
    label: string;
    destination: string;
    encryptionKey: string | Buffer;
  }): Promise<AgentRecord>;
  findAgent(siteKey: string, agentId: string): Promise<AgentRecord | undefined>;
  listAgents(siteKey: string): Promise<AgentRecord[]>;
  updateAgent(
    siteKey: string,
    agentId: string,
    update: {
      label?: string;
      enabled?: boolean;
      destination?: string;
      encryptionKey?: string | Buffer;
    },
  ): Promise<AgentRecord>;
  findCall(siteKey: string, callId: string): Promise<CallRecord | undefined>;
  findByGatewayCallId(
    siteKey: string,
    gatewayCallId: string,
  ): Promise<CallRecord | undefined>;
  findByIdempotency(
    siteKey: string,
    idempotencyKey: string,
  ): Promise<CallRecord | undefined>;
  createCall(input: NewCallRecord): Promise<CallRecord>;
  updateCall(
    siteKey: string,
    callId: string,
    update: Partial<CallRecord>,
  ): Promise<CallRecord>;
  listCalls(siteKey: string, limit: number): Promise<CallRecord[]>;
}

export interface VoiceConfigSnapshot {
  config: VoiceConfigPatch;
  configuredSecrets: VoiceSecretPath[];
  updatedAt: Date;
}

export interface VoiceConfigStore {
  getVoiceConfig(): Promise<VoiceConfigSnapshot | undefined>;
  getResolvedVoiceConfig(encryptionKey: string | Buffer): Promise<VoiceConfigPatch | undefined>;
  updateVoiceConfig(
    patch: VoiceConfigPatch,
    encryptionKey: string | Buffer,
  ): Promise<VoiceConfigSnapshot>;
}

export class UnavailableCallStore implements CallStore, VoiceConfigStore {
  async isReady(): Promise<boolean> {
    return false;
  }

  private unavailable(): never {
    throw new GatewayError(
      "پایگاه داده سرویس تماس در دسترس نیست.",
      "PBX_UNAVAILABLE",
      503,
      true,
    );
  }

  async createAgent(): Promise<AgentRecord> {
    return this.unavailable();
  }
  async findAgent(): Promise<AgentRecord | undefined> {
    return this.unavailable();
  }
  async listAgents(): Promise<AgentRecord[]> {
    return this.unavailable();
  }
  async updateAgent(): Promise<AgentRecord> {
    return this.unavailable();
  }
  async findCall(): Promise<CallRecord | undefined> {
    return this.unavailable();
  }
  async findByGatewayCallId(): Promise<CallRecord | undefined> {
    return this.unavailable();
  }
  async findByIdempotency(): Promise<CallRecord | undefined> {
    return this.unavailable();
  }
  async createCall(): Promise<CallRecord> {
    return this.unavailable();
  }
  async updateCall(): Promise<CallRecord> {
    return this.unavailable();
  }
  async listCalls(): Promise<CallRecord[]> {
    return this.unavailable();
  }

  async getVoiceConfig(): Promise<VoiceConfigSnapshot | undefined> {
    return this.unavailable();
  }

  async getResolvedVoiceConfig(): Promise<VoiceConfigPatch | undefined> {
    return this.unavailable();
  }

  async updateVoiceConfig(): Promise<VoiceConfigSnapshot> {
    return this.unavailable();
  }
}

export class MemoryCallStore implements CallStore, VoiceConfigStore {
  private readonly agents = new Map<string, AgentRecord>();
  private readonly calls = new Map<string, CallRecord>();
  private voiceConfig:
    | { config: VoiceConfigPatch; secrets: Partial<Record<VoiceSecretPath, string>>; updatedAt: Date }
    | undefined;

  async isReady(): Promise<boolean> {
    return true;
  }

  async createAgent(input: {
    siteKey: string;
    agentId?: string;
    label: string;
    destination: string;
    encryptionKey: string | Buffer;
  }): Promise<AgentRecord> {
    const agent: AgentRecord = {
      siteKey: input.siteKey,
      agentId: input.agentId ?? randomUUID(),
      label: input.label,
      enabled: true,
      encryptedDestination: encryptSecret(
        input.destination,
        input.encryptionKey,
      ),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.agents.set(`${agent.siteKey}:${agent.agentId}`, agent);
    return agent;
  }

  async findAgent(
    siteKey: string,
    agentId: string,
  ): Promise<AgentRecord | undefined> {
    return this.agents.get(`${siteKey}:${agentId}`);
  }

  async listAgents(siteKey: string): Promise<AgentRecord[]> {
    return [...this.agents.values()].filter(
      (agent) => agent.siteKey === siteKey,
    );
  }

  async updateAgent(
    siteKey: string,
    agentId: string,
    update: {
      label?: string;
      enabled?: boolean;
      destination?: string;
      encryptionKey?: string | Buffer;
    },
  ): Promise<AgentRecord> {
    const agent = this.agents.get(`${siteKey}:${agentId}`);
    if (!agent) throw new GatewayError("خط تماس پیدا نشد.", "NOT_FOUND", 404);
    if (update.label !== undefined) agent.label = update.label;
    if (update.enabled !== undefined) agent.enabled = update.enabled;
    if (update.destination !== undefined) {
      if (!update.encryptionKey)
        throw new GatewayError(
          "کلید رمزنگاری تنظیم نشده است.",
          "INVALID_REQUEST",
          400,
        );
      agent.encryptedDestination = encryptSecret(
        update.destination,
        update.encryptionKey,
      );
    }
    agent.updatedAt = new Date();
    this.agents.set(`${siteKey}:${agentId}`, agent);
    return agent;
  }

  async findCall(
    siteKey: string,
    callId: string,
  ): Promise<CallRecord | undefined> {
    const call = this.calls.get(callId);
    return call?.siteKey === siteKey ? call : undefined;
  }

  async findByGatewayCallId(
    siteKey: string,
    gatewayCallId: string,
  ): Promise<CallRecord | undefined> {
    return [...this.calls.values()].find(
      (call) =>
        call.siteKey === siteKey && call.gatewayCallId === gatewayCallId,
    );
  }

  async findByIdempotency(
    siteKey: string,
    idempotencyKey: string,
  ): Promise<CallRecord | undefined> {
    return [...this.calls.values()].find(
      (call) =>
        call.siteKey === siteKey && call.idempotencyKey === idempotencyKey,
    );
  }

  async createCall(input: NewCallRecord): Promise<CallRecord> {
    const duplicate = await this.findByIdempotency(
      input.siteKey,
      input.idempotencyKey,
    );
    if (duplicate)
      throw new GatewayError("عملیات تکراری است.", "DUPLICATE_OPERATION", 409);
    const now = new Date();
    const call: CallRecord = {
      id: randomUUID(),
      ...input,
      state: "initiating",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.calls.set(call.id, call);
    return call;
  }

  async updateCall(
    siteKey: string,
    callId: string,
    update: Partial<CallRecord>,
  ): Promise<CallRecord> {
    const call = await this.findCall(siteKey, callId);
    if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
    Object.assign(call, update, { updatedAt: new Date() });
    return call;
  }

  async listCalls(siteKey: string, limit: number): Promise<CallRecord[]> {
    return [...this.calls.values()]
      .filter((call) => call.siteKey === siteKey)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async getVoiceConfig(): Promise<VoiceConfigSnapshot | undefined> {
    if (!this.voiceConfig) return undefined;
    return {
      config: mergeVoiceConfig(undefined, this.voiceConfig.config),
      configuredSecrets: configuredVoiceSecretPaths(this.voiceConfig.secrets),
      updatedAt: this.voiceConfig.updatedAt,
    };
  }

  async getResolvedVoiceConfig(): Promise<VoiceConfigPatch | undefined> {
    if (!this.voiceConfig) return undefined;
    return applyVoiceSecrets(this.voiceConfig.config, this.voiceConfig.secrets);
  }

  async updateVoiceConfig(
    patch: VoiceConfigPatch,
    _encryptionKey: string | Buffer,
  ): Promise<VoiceConfigSnapshot> {
    const current = this.voiceConfig;
    const merged = mergeVoiceConfig(current?.config, patch);
    const split = splitVoiceConfig(mergeVoiceConfig(current ? applyVoiceSecrets(current.config, current.secrets) : undefined, patch));
    this.voiceConfig = { config: split.publicConfig, secrets: split.secrets, updatedAt: new Date() };
    return (await this.getVoiceConfig()) as VoiceConfigSnapshot;
  }
}

type MongoAgent = AgentRecord & { _id: string };
type MongoCall = CallRecord & { _id: string };
type MongoVoiceConfig = {
  _id: "global";
  config: VoiceConfigPatch;
  secrets: Partial<Record<VoiceSecretPath, string>>;
  updatedAt: Date;
};

export class MongoCallStore implements CallStore, VoiceConfigStore {
  private constructor(
    private readonly client: MongoClient,
    private readonly agents: Collection<MongoAgent>,
    private readonly calls: Collection<MongoCall>,
    private readonly voiceConfigs: Collection<MongoVoiceConfig>,
  ) {}

  static async connect(uri: string, dbName: string): Promise<MongoCallStore> {
    const client = new MongoClient(uri, {
      maxPoolSize: 20,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 5_000,
    });
    try {
      await client.connect();
    } catch (error) {
      await client.close().catch(() => undefined);
      throw error;
    }
    const db = client.db(dbName);
    const store = new MongoCallStore(
      client,
      db.collection<MongoAgent>("voice_agents"),
      db.collection<MongoCall>("voice_calls"),
      db.collection<MongoVoiceConfig>("voice_configurations"),
    );
    await store.ensureIndexes();
    return store;
  }

  private async ensureIndexes() {
    await Promise.all([
      this.agents.createIndex({ siteKey: 1, agentId: 1 }, { unique: true }),
      this.calls.createIndex(
        { siteKey: 1, idempotencyKey: 1 },
        { unique: true },
      ),
      this.calls.createIndex(
        { siteKey: 1, gatewayCallId: 1 },
        { sparse: true },
      ),
      this.calls.createIndex(
        { siteKey: 1, provider: 1, providerCallId: 1 },
        { sparse: true },
      ),
    ]);
  }

  async close(): Promise<void> {
    await this.client.close();
  }

  async isReady(): Promise<boolean> {
    try {
      await this.client.db().command({ ping: 1 });
      return true;
    } catch {
      return false;
    }
  }

  async createAgent(input: {
    siteKey: string;
    agentId?: string;
    label: string;
    destination: string;
    encryptionKey: string | Buffer;
  }): Promise<AgentRecord> {
    const now = new Date();
    const agent: MongoAgent = {
      _id: randomUUID(),
      siteKey: input.siteKey,
      agentId: input.agentId ?? randomUUID(),
      label: input.label,
      enabled: true,
      encryptedDestination: encryptSecret(
        input.destination,
        input.encryptionKey,
      ),
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.agents.insertOne(agent);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
        throw new GatewayError(
          "خط تماس تکراری است.",
          "DUPLICATE_OPERATION",
          409,
        );
      }
      throw error;
    }
    return agent;
  }

  async findAgent(
    siteKey: string,
    agentId: string,
  ): Promise<AgentRecord | undefined> {
    const agent = await this.agents.findOne({
      siteKey,
      agentId,
      enabled: true,
    });
    return agent ?? undefined;
  }

  async listAgents(siteKey: string): Promise<AgentRecord[]> {
    return this.agents.find({ siteKey }).toArray();
  }

  async updateAgent(
    siteKey: string,
    agentId: string,
    update: {
      label?: string;
      enabled?: boolean;
      destination?: string;
      encryptionKey?: string | Buffer;
    },
  ): Promise<AgentRecord> {
    const set: Partial<MongoAgent> = { updatedAt: new Date() };
    if (update.label !== undefined) set.label = update.label;
    if (update.enabled !== undefined) set.enabled = update.enabled;
    if (update.destination !== undefined) {
      if (!update.encryptionKey)
        throw new GatewayError(
          "کلید رمزنگاری تنظیم نشده است.",
          "INVALID_REQUEST",
          400,
        );
      set.encryptedDestination = encryptSecret(
        update.destination,
        update.encryptionKey,
      );
    }
    const result = await this.agents.findOneAndUpdate(
      { siteKey, agentId },
      { $set: set },
      { returnDocument: "after" },
    );
    if (!result) throw new GatewayError("خط تماس پیدا نشد.", "NOT_FOUND", 404);
    return result;
  }

  async findCall(
    siteKey: string,
    callId: string,
  ): Promise<CallRecord | undefined> {
    return (
      (await this.calls.findOne({
        $or: [{ _id: callId }, { id: callId }],
        siteKey,
      })) ?? undefined
    );
  }

  async findByGatewayCallId(
    siteKey: string,
    gatewayCallId: string,
  ): Promise<CallRecord | undefined> {
    return (await this.calls.findOne({ siteKey, gatewayCallId })) ?? undefined;
  }

  async findByIdempotency(
    siteKey: string,
    idempotencyKey: string,
  ): Promise<CallRecord | undefined> {
    return (await this.calls.findOne({ siteKey, idempotencyKey })) ?? undefined;
  }

  async createCall(input: NewCallRecord): Promise<CallRecord> {
    const now = new Date();
    const call: MongoCall = {
      _id: randomUUID(),
      id: randomUUID(),
      ...input,
      state: "initiating",
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await this.calls.insertOne(call);
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
        throw new GatewayError(
          "عملیات تکراری است.",
          "DUPLICATE_OPERATION",
          409,
        );
      }
      throw error;
    }
    return call;
  }

  async updateCall(
    siteKey: string,
    callId: string,
    update: Partial<CallRecord>,
  ): Promise<CallRecord> {
    const result = await this.calls.findOneAndUpdate(
      { $or: [{ _id: callId }, { id: callId }], siteKey },
      { $set: { ...update, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (!result) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
    return result;
  }

  async listCalls(siteKey: string, limit: number): Promise<CallRecord[]> {
    return this.calls
      .find({ siteKey })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
  }

  async getVoiceConfig(): Promise<VoiceConfigSnapshot | undefined> {
    const current = await this.voiceConfigs.findOne({ _id: "global" });
    if (!current) return undefined;
    return {
      config: mergeVoiceConfig(undefined, current.config),
      configuredSecrets: configuredVoiceSecretPaths(current.secrets),
      updatedAt: current.updatedAt,
    };
  }

  async getResolvedVoiceConfig(encryptionKey: string | Buffer): Promise<VoiceConfigPatch | undefined> {
    const current = await this.voiceConfigs.findOne({ _id: "global" });
    if (!current) return undefined;
    const secrets = Object.fromEntries(
      Object.entries(current.secrets).flatMap(([path, encrypted]) => {
        try {
          return [[path, decryptSecret(encrypted, encryptionKey)]];
        } catch {
          return [];
        }
      }),
    ) as Partial<Record<VoiceSecretPath, string>>;
    return applyVoiceSecrets(current.config, secrets);
  }

  async updateVoiceConfig(
    patch: VoiceConfigPatch,
    encryptionKey: string | Buffer,
  ): Promise<VoiceConfigSnapshot> {
    const current = await this.getResolvedVoiceConfig(encryptionKey);
    const split = splitVoiceConfig(mergeVoiceConfig(current, patch));
    const encrypted = Object.fromEntries(
      Object.entries(split.secrets).map(([path, value]) => [path, encryptSecret(value as string, encryptionKey)]),
    ) as Partial<Record<VoiceSecretPath, string>>;
    const updatedAt = new Date();
    await this.voiceConfigs.updateOne(
      { _id: "global" },
      { $set: { config: split.publicConfig, secrets: encrypted, updatedAt } },
      { upsert: true },
    );
    return {
      config: split.publicConfig,
      configuredSecrets: configuredVoiceSecretPaths(encrypted),
      updatedAt,
    };
  }
}
