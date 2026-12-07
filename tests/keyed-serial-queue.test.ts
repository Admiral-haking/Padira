import { describe, expect, it } from 'vitest';
import { createKeyedSerialQueue } from '@/services/digikala/keyed-serial-queue';

describe('createKeyedSerialQueue', () => {
  it('serializes jobs for the same destination while allowing other destinations to proceed', async () => {
    const queue = createKeyedSerialQueue();
    const events: string[] = [];
    let releaseFirst!: () => void;
    const firstReleased = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const first = queue.run('target-a', async () => {
      events.push('a:start');
      await firstReleased;
      events.push('a:end');
      return 'first';
    });
    const second = queue.run('target-a', async () => {
      events.push('a:second');
      return 'second';
    });
    const other = queue.run('target-b', async () => {
      events.push('b:start');
      return 'other';
    });

    await other;
    expect(events).toEqual(['a:start', 'b:start']);
    releaseFirst();

    await expect(Promise.all([first, second])).resolves.toEqual(['first', 'second']);
    expect(events).toEqual(['a:start', 'b:start', 'a:end', 'a:second']);
  });

  it('continues the destination queue after a failed job', async () => {
    const queue = createKeyedSerialQueue();
    const events: string[] = [];

    await expect(
      queue.run('target-a', async () => {
        events.push('failed');
        throw new Error('upstream');
      }),
    ).rejects.toThrow('upstream');

    await expect(
      queue.run('target-a', async () => {
        events.push('continued');
        return 'ok';
      }),
    ).resolves.toBe('ok');
    expect(events).toEqual(['failed', 'continued']);
  });
});
