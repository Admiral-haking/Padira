import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('marketplace Holoo auto scheduling', () => {
  it('schedules Snapp tracker sync immediately after creating a new tracker', async () => {
    const source = await readFile('src/services/snapp/order-to-track.ts', 'utf8');

    expect(source).toContain(
      "import {\n  scheduleHolooTrackerReturnSync,\n  scheduleHolooTrackerSync,\n} from '@/services/holoo/sync-invoice';",
    );
    expect(source).toContain('if (result.upsertedId) {');
    expect(source).toContain('scheduleHolooTrackerSync(String(result.upsertedId));');
  });

  it('schedules marketplace return syncs when existing trackers become canceled', async () => {
    const [snapp, basalaam, digikala, holoo] = await Promise.all([
      readFile('src/services/snapp/order-to-track.ts', 'utf8'),
      readFile('src/services/basalaam/create-tracker-record.ts', 'utf8'),
      readFile('src/services/digikala/create-tracker-record.ts', 'utf8'),
      readFile('src/services/holoo/sync-invoice.ts', 'utf8'),
    ]);

    expect(holoo).toContain(
      'export function scheduleHolooTrackerReturnSync(trackerId: string): void',
    );
    // The scheduler no longer calls Holoo inline: it queues one document-sync
    // job for the standalone worker, which dispatches the `tracker-return` kind
    // to syncTrackerReturnToHoloo. The storefront's half of that contract is the
    // kind it enqueues.
    expect(holoo).toContain("void enqueueHolooDocument('tracker-return', trackerId);");
    expect(holoo).toContain("'holoo-document-sync',");
    expect(holoo).toContain('{ kind, id },');
    expect(snapp).toContain('scheduleHolooTrackerReturnSync(String(exists._id));');
    expect(basalaam).toContain('scheduleHolooTrackerReturnSync(String(exists._id));');
    expect(digikala).toContain('scheduleHolooTrackerReturnSync(String(exists._id));');
  });

  it('routes first-seen canceled marketplace orders into Holoo return sync instead of sale sync', async () => {
    const [snapp, basalaam, digikala] = await Promise.all([
      readFile('src/services/snapp/order-to-track.ts', 'utf8'),
      readFile('src/services/basalaam/create-tracker-record.ts', 'utf8'),
      readFile('src/services/digikala/create-tracker-record.ts', 'utf8'),
    ]);

    expect(snapp).toContain("} else if (!exists && status === 'CANCELED' && result.upsertedId) {");
    expect(snapp).toContain('scheduleHolooTrackerReturnSync(String(result.upsertedId));');
    expect(basalaam).toContain('if (created?._id) {');
    expect(basalaam).toContain(
      'if (isCanceled) scheduleHolooTrackerReturnSync(String(created._id));',
    );
    expect(digikala).toContain(
      'if (isCanceled) scheduleHolooTrackerReturnSync(String(created._id));',
    );
  });
});
