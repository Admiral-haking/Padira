export type DiscountAttemptStatus = 'applied' | 'failed';

export type DiscountAttemptResult<T> = {
  status: DiscountAttemptStatus;
  value?: T;
  error?: unknown;
  attempts: number;
};

type RetryOptions = {
  retries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Retry one marketplace mutation without hiding its final failure. */
export async function applyDiscountWithRetry<T>(
  operation: () => Promise<T>,
  { retries = 2, baseDelayMs = 250, sleep = defaultSleep }: RetryOptions = {},
): Promise<DiscountAttemptResult<T>> {
  const maxAttempts = Math.max(1, Math.floor(retries) + 1);
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return { status: 'applied', value: await operation(), attempts: attempt };
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) await sleep(Math.max(0, baseDelayMs) * 2 ** (attempt - 1));
    }
  }

  return { status: 'failed', error: lastError, attempts: maxAttempts };
}
