export type KeyedSerialQueue = {
  run<T>(key: string, task: () => Promise<T>): Promise<T>;
};

/**
 * Serializes work that mutates one external seller panel while leaving
 * unrelated panels independent. Rejected jobs are absorbed by the queue tail
 * so a failed product does not permanently block the destination.
 */
export function createKeyedSerialQueue(): KeyedSerialQueue {
  const tails = new Map<string, Promise<void>>();

  return {
    async run<T>(key: string, task: () => Promise<T>): Promise<T> {
      const previous = tails.get(key) ?? Promise.resolve();
      let release!: () => void;
      const currentTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      const tail = previous.then(
        () => currentTail,
        () => currentTail,
      );
      tails.set(key, tail);

      await previous.catch(() => undefined);
      try {
        return await task();
      } finally {
        release();
        if (tails.get(key) === tail) tails.delete(key);
      }
    },
  };
}
