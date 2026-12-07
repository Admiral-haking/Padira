import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { readableApiError } from '@/utils/axios-request';

const root = process.cwd();

/**
 * `requestJson` resolves for 4xx and 5xx as well as 2xx: `axiosRequest` sets
 * `validateStatus: () => true`, and `safeJson` parses the error body just as
 * happily as a success body. A caller that only wraps it in try/catch therefore
 * cannot tell a rejected write from a successful one.
 *
 * That is not hypothetical. The kiosk SMS editor did exactly that: it awaited
 * `requestJson`, ignored the result, and unconditionally reported «متن پیامک
 * ذخیره شد». A message over the server's 320-character cap came back as a 400,
 * the shop was told it had saved, nothing was stored, and the kiosk kept sending
 * the built-in default text — which is how the bug was reported.
 */
describe('requestJson error handling', () => {
  it('turns a Zod rejection into a sentence instead of [object Object]', () => {
    const zodFlatten = {
      formErrors: [],
      fieldErrors: { walkInMessage: ['Too big: expected string to have <=320 characters'] },
    };

    const readable = readableApiError(zodFlatten);

    expect(readable).toBe('Too big: expected string to have <=320 characters');
    expect(String(readable)).not.toContain('[object Object]');
  });

  it('passes a plain string error through and joins several messages', () => {
    expect(readableApiError('دسترسی شما منقضی شده است؛ دوباره وارد شوید.')).toBe(
      'دسترسی شما منقضی شده است؛ دوباره وارد شوید.',
    );
    expect(readableApiError({ formErrors: ['اول'], fieldErrors: { a: ['دوم'], b: ['سوم'] } })).toBe(
      'اول • دوم • سوم',
    );
  });

  it('reports nothing for a successful response and falls back for an opaque one', () => {
    // A success must not produce a message, or every save would look failed.
    expect(readableApiError(undefined)).toBeNull();
    expect(readableApiError(null)).toBeNull();
    expect(readableApiError('')).toBeNull();
    // An unrecognised shape still has to say something showable.
    expect(readableApiError({ weird: true }, 'خطای پیش‌فرض')).toBe('خطای پیش‌فرض');
  });

  it('does not expose object internals when an API returns nested errors', () => {
    const readable = readableApiError({
      error: { message: 'موجودی کافی نیست', code: 'INSUFFICIENT_STOCK' },
      details: [{ message: 'رزرو ناموفق بود' }],
    });
    expect(readable).not.toContain('[object Object]');
    expect(readable).toContain('موجودی کافی نیست');
  });

  /**
   * The guard that would have caught the original bug: a view that calls
   * `requestJson` and never mentions `error` is, by construction, unable to
   * notice a rejection.
   */
  it('makes every view that calls requestJson inspect the error field', async () => {
    const roots = ['src/views', 'src/components'];
    const offenders: string[] = [];

    async function walk(dir: string): Promise<void> {
      let entries;
      try {
        entries = await readdir(path.join(root, dir), { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const relative = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          await walk(relative);
          continue;
        }
        if (!/\.(ts|tsx)$/.test(entry.name)) continue;
        const source = await readFile(path.join(root, relative), 'utf8');
        if (!source.includes('requestJson(')) continue;
        if (!source.includes('.error')) offenders.push(relative);
      }
    }

    for (const dir of roots) await walk(dir);

    expect(
      offenders,
      `these call requestJson but never check the returned error, so a rejected request reads as success:\n${offenders.join('\n')}`,
    ).toEqual([]);
  });

  it('keeps the kiosk editor honest about saves and about the length cap', async () => {
    const editor = await readFile(
      path.join(root, 'src/views/admin/walk-in-visits/kiosk-message-editor.tsx'),
      'utf8',
    );
    const route = await readFile(
      path.join(root, 'src/app/api/settings/site-config/route.ts'),
      'utf8',
    );

    // Success is only reported when the server did not reject the write.
    expect.soft(editor).toContain('if (response.error)');
    // The box must state the cap it is bound by; silently exceeding it was the
    // whole bug. The two numbers are asserted together so they cannot drift.
    expect.soft(editor).toContain('MAX_LENGTH = 320');
    expect.soft(route).toContain('max(320)');
  });
});
