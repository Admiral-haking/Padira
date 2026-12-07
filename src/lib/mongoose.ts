import mongoose from 'mongoose';

/**
 * Returns a singleton Mongoose connection across hot reloads.
 */
export async function connectMongoose(): Promise<typeof mongoose> {
  const globalWithMongoose = globalThis as typeof globalThis & {
    __mongooseConnection?: Promise<typeof mongoose>;
  };

  // Already connected — safe to use immediately.
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // Connecting (readyState === 2): fall through and await the in-flight connect
  // promise instead of returning early on an unready connection, which let
  // queries (and index creation) run before the DB was actually available.

  // A previously resolved promise is not proof that the socket is still alive.
  // Mongo can be restarted independently of the Next process; in that case the
  // singleton promise remains fulfilled while readyState becomes disconnected.
  // Drop that stale promise so the next request establishes a fresh connection
  // instead of using a disconnected Mongoose instance and surfacing a generic
  // Server Components error.
  if (mongoose.connection.readyState === 0) {
    globalWithMongoose.__mongooseConnection = undefined;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not configured');
  }

  if (!globalWithMongoose.__mongooseConnection) {
    let connecting: Promise<typeof mongoose>;
    if (mongoose.connection.readyState === 2) {
      // A connection is already being established outside this helper; wait for it.
      connecting = mongoose.connection.asPromise().then(() => mongoose);
    } else {
      mongoose.set('strictQuery', true);
      connecting = mongoose.connect(mongoUri, {
        // Fail fast instead of hanging. The old 50s selection timeout meant that
        // under DB pressure every request could block for ~50s (then pile up
        // behind nginx's 120s read timeout) — a congestion-collapse amplifier.
        // Mongo here is a single-node replSet (no failover elections), so a short
        // selection timeout is safe.
        serverSelectionTimeoutMS: 8_000,
        socketTimeoutMS: 45_000,
        // Bound the pool so a query storm can't open unbounded connections, and
        // shed load fast when the pool is saturated rather than queuing forever.
        maxPoolSize: Math.max(5, Number(process.env.MONGO_MAX_POOL_SIZE ?? 20)),
        minPoolSize: Math.max(0, Number(process.env.MONGO_MIN_POOL_SIZE ?? 1)),
        maxConnecting: 2,
        waitQueueTimeoutMS: Math.max(
          5_000,
          Number(process.env.MONGO_WAIT_QUEUE_TIMEOUT_MS ?? 10_000),
        ),
        autoIndex: process.env.NODE_ENV !== 'production',
      });
    }
    // Never cache a rejected/stuck connection. If the initial connect fails (e.g. a
    // transient Mongo blip), clear the singleton so the next request retries — instead
    // of every query buffering until the process is restarted, which is what took the
    // site down with repeated `buffering timed out` errors.
    globalWithMongoose.__mongooseConnection = connecting.catch((err) => {
      globalWithMongoose.__mongooseConnection = undefined;
      throw err;
    });
  }

  await globalWithMongoose.__mongooseConnection;
  return mongoose;
}
