import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Ghalb sync cron port contract', () => {
  const source = readFileSync(resolve(process.cwd(), 'cron.sh'), 'utf8');

  it('uses the Ghalb app port and never probes the stale worker port', () => {
    expect(source).toContain('APP_PORT="${SYNC_APP_PORT:-${APP_PORT:-3000}}"');
    expect(source).toContain('http://127.0.0.1:${APP_PORT}\\$path');
    expect(source).not.toContain('127.0.0.1:3001\\$path');
  });

  it('bounds requests and prevents overlapping invocations', () => {
    expect(source).toContain('--connect-timeout 5 --max-time 120');
    expect(source).toContain('flock -n 9');
  });
});
