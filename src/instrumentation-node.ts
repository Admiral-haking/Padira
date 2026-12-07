/**
 * Node-only instrumentation. Kept out of `instrumentation.ts` so Edge builds do
 * not statically analyze Node APIs such as `process.on(...)`.
 */
export async function registerNodeInstrumentation() {
  const g = globalThis as typeof globalThis & {
    __syncRejectionGuard?: boolean;
  };
  if (g.__syncRejectionGuard) return;
  g.__syncRejectionGuard = true;

  if (process.env.NEXT_PHASE !== 'phase-production-build') {
    void import('./services/settings/hydrate-env-secrets').then(({ hydrateEnvSecrets }) => {
      void hydrateEnvSecrets();
    });
  }

  process.on('unhandledRejection', (reason) => {
    console.error(
      '[unhandledRejection]',
      reason instanceof Error ? reason.stack || reason.message : reason,
    );
  });

  // A reset/aborted upstream socket (e.g. an SEO/Google/OpenAI request whose
  // connection drops) can surface asynchronously as an `uncaughtException` with
  // no owning promise. Left unhandled it crashes the process — and in `next dev`
  // it can corrupt the compiler's in-memory module graph, breaking client
  // rendering for every route (the storefront then shows the 500 boundary while
  // SSR still returns 200). Swallow these known-benign network aborts and log
  // everything else (matching the unhandledRejection policy above).
  const BENIGN_NETWORK_CODES = new Set([
    'ECONNRESET',
    'ECONNABORTED',
    'ECONNREFUSED',
    'EPIPE',
    'ETIMEDOUT',
    'EAI_AGAIN',
  ]);
  process.on('uncaughtException', (error: NodeJS.ErrnoException) => {
    const isBenignNetwork =
      (error?.code && BENIGN_NETWORK_CODES.has(error.code)) || error?.message === 'aborted';
    if (isBenignNetwork) {
      console.warn('[uncaughtException:network]', error.code || error.message);
      return;
    }
    console.error('[uncaughtException]', error?.stack || error?.message || error);
  });
}
