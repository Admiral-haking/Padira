'use strict';
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if ((from && typeof from === 'object') || typeof from === 'function') {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, {
          get: () => from[key],
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable,
        });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (
  (target = mod != null ? __create(__getProtoOf(mod)) : {}),
  __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule
      ? __defProp(target, 'default', { value: mod, enumerable: true })
      : target,
    mod,
  )
);

// scripts/purge-truncated-ai-cache.mts
var import_node_fs = require('node:fs');

// src/lib/mongoose.ts
var import_mongoose = __toESM(require('mongoose'));
async function connectMongoose() {
  const globalWithMongoose = globalThis;
  if (import_mongoose.default.connection.readyState === 1) {
    return import_mongoose.default;
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not configured');
  }
  if (!globalWithMongoose.__mongooseConnection) {
    let connecting;
    if (import_mongoose.default.connection.readyState === 2) {
      connecting = import_mongoose.default.connection
        .asPromise()
        .then(() => import_mongoose.default);
    } else {
      import_mongoose.default.set('strictQuery', true);
      connecting = import_mongoose.default.connect(mongoUri, {
        // Fail fast instead of hanging. The old 50s selection timeout meant that
        // under DB pressure every request could block for ~50s (then pile up
        // behind nginx's 120s read timeout) — a congestion-collapse amplifier.
        // Mongo here is a single-node replSet (no failover elections), so a short
        // selection timeout is safe.
        serverSelectionTimeoutMS: 8e3,
        socketTimeoutMS: 45e3,
        // Bound the pool so a query storm can't open unbounded connections, and
        // shed load fast when the pool is saturated rather than queuing forever.
        maxPoolSize: 50,
        minPoolSize: 5,
        waitQueueTimeoutMS: 5e3,
        autoIndex: process.env.NODE_ENV !== 'production',
      });
    }
    globalWithMongoose.__mongooseConnection = connecting.catch((err) => {
      globalWithMongoose.__mongooseConnection = void 0;
      throw err;
    });
  }
  await globalWithMongoose.__mongooseConnection;
  return import_mongoose.default;
}

// src/models/ai/AiResponseCache.ts
var import_mongoose2 = __toESM(require('mongoose'));
var COLLECTION = 'ai_response_cache';
var aiResponseCacheSchema = new import_mongoose2.Schema(
  {
    key: { type: String, required: true, trim: true },
    provider: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    task: { type: String, required: true, trim: true },
    requestHash: { type: String, required: true, trim: true },
    response: { type: import_mongoose2.Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
    hits: { type: Number, min: 0, default: 0 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);
aiResponseCacheSchema.index({ key: 1 }, { unique: true });
aiResponseCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
aiResponseCacheSchema.index({ task: 1, updatedAt: -1 });
var AiResponseCacheModel =
  import_mongoose2.default.models.AiResponseCache ||
  import_mongoose2.default.model('AiResponseCache', aiResponseCacheSchema, COLLECTION);

// scripts/purge-truncated-ai-cache.mts
var ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of (0, import_node_fs.readFileSync)(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {}
async function main() {
  const dryRun = process.env.DRY === '1' || process.argv.includes('--dry');
  await connectMongoose();
  const selector = { 'response.choices.0.finish_reason': 'length' };
  const affected = await AiResponseCacheModel.find(selector)
    .select({ key: 1, task: 1, model: 1, hits: 1, expiresAt: 1 })
    .lean()
    .exec();
  const total = await AiResponseCacheModel.countDocuments({});
  if (!affected.length) {
    console.log(`No truncated entries found (${total} cached responses total).`);
    return;
  }
  const byTask = /* @__PURE__ */ new Map();
  for (const entry of affected) {
    const task = String(entry.task ?? 'unknown');
    const current = byTask.get(task) ?? { entries: 0, hitsServed: 0 };
    current.entries += 1;
    current.hitsServed += Number(entry.hits ?? 0);
    byTask.set(task, current);
  }
  console.log(`Truncated cache entries: ${affected.length} of ${total}`);
  for (const [task, stat] of [...byTask.entries()].sort((a, b) => b[1].entries - a[1].entries)) {
    console.log(`  ${task}: ${stat.entries} entries, served ${stat.hitsServed} times`);
  }
  if (dryRun) {
    console.log('\nDRY=1 given; nothing deleted.');
    return;
  }
  const { deletedCount } = await AiResponseCacheModel.deleteMany(selector).exec();
  console.log(`
Deleted ${deletedCount} truncated entries. They will regenerate on next use.`);
}
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
