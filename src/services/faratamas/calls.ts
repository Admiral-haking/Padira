import { connectMongoose } from '@/lib/mongoose';
import FaratamasCallModel, { type FaratamasCall } from '@/models/faratamas/FaratamasCall';
import {
  buildFaratamasEventKey,
  maskFaratamasPhone,
  normalizeFaratamasCall,
  type FaratamasCallRecord,
} from './contracts';
import { listFaratamasCalls, type FaratamasCallFilters } from './client';

function asDate(value: string | undefined) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : undefined;
}

function publicCall(row: FaratamasCall & { _id?: unknown }) {
  return {
    id: row._id ? String(row._id) : row.providerCallId,
    providerCallId: row.providerCallId,
    callId: row.callId,
    phoneNumber: maskFaratamasPhone(row.phoneNumber),
    direction: row.direction,
    status: row.status,
    providerCallDate: row.providerCallDate,
    occurredAtUtc: row.occurredAtUtc instanceof Date ? row.occurredAtUtc.toISOString() : undefined,
    durationSeconds: row.durationSeconds,
    talkSeconds: row.talkSeconds,
    answered: row.answered,
    extensionNumber: row.extensionNumber,
    lineNumber: row.lineNumber,
    hasRecording: row.hasRecording === true,
    source: row.source,
    lastSyncedAt: row.lastSyncedAt instanceof Date ? row.lastSyncedAt.toISOString() : undefined,
  };
}

export async function upsertFaratamasCall(
  input: Record<string, unknown>,
  source: 'api' | 'webhook',
) {
  const record = normalizeFaratamasCall({ ...input, source });
  const eventKey = buildFaratamasEventKey({
    eventType: input.eventType ?? input.event_type ?? 'call.ended',
    callId: record.callId ?? record.providerCallId,
  });
  const update = {
    ...record,
    source,
    occurredAtUtc: asDate(record.occurredAtUtc),
    lastEventKey: eventKey ?? undefined,
    lastSyncedAt: new Date(),
  };
  await connectMongoose();
  await FaratamasCallModel.updateOne(
    { providerCallId: record.providerCallId },
    { $set: update, $setOnInsert: { providerCallId: record.providerCallId } },
    { upsert: true },
  ).exec();
  return record;
}

export async function syncFaratamasCalls(filters: FaratamasCallFilters = {}) {
  const response = await listFaratamasCalls(filters);
  for (const item of response.items) {
    await upsertFaratamasCall(item as unknown as Record<string, unknown>, 'api');
  }
  return response;
}

export async function listCachedFaratamasCalls(limit = 50) {
  await connectMongoose();
  const rows = await FaratamasCallModel.find({})
    .sort({ providerCallDate: -1, createdAt: -1 })
    .limit(Math.min(Math.max(limit, 1), 100))
    .lean()
    .exec();
  return rows.map((row) => publicCall(row as unknown as FaratamasCall & { _id: unknown }));
}

export function serializeFaratamasCall(row: FaratamasCall & { _id?: unknown }) {
  return publicCall(row);
}
