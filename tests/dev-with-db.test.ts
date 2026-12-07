import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

import { describe, expect, it } from 'vitest';

describe('local development database bootstrap', () => {
  it('uses a reachable local MongoDB without requiring tunnel variables', () => {
    const bin = mkdtempSync(join(tmpdir(), 'padira-dev-with-db-'));
    const fakeNc = join(bin, 'nc');
    const fakeNext = join(bin, 'next');
    writeFileSync(fakeNc, '#!/usr/bin/env bash\nexit 0\n');
    writeFileSync(fakeNext, '#!/usr/bin/env bash\nprintf "fake-next-started\\n"\n');
    chmodSync(fakeNc, 0o755);
    chmodSync(fakeNext, 0o755);

    try {
      const result = spawnSync('bash', ['scripts/dev-with-db.sh'], {
        cwd: process.cwd(),
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH ?? ''}`,
          JWT_SECRET: 'padira-local-dev-secret-change-me-32chars',
          DB_TUNNEL_REMOTE_HOST: '',
          DB_TUNNEL_REMOTE_PORT: '',
          DB_TUNNEL_REMOTE_USER: '',
        },
      });

      expect(result.status).toBe(0);
      expect(result.stdout).toContain('MongoDB is available on localhost:27017');
      expect(result.stdout).toContain('fake-next-started');
      expect(result.stderr).not.toContain('DB_TUNNEL_REMOTE_HOST');
    } finally {
      rmSync(bin, { recursive: true, force: true });
    }
  });
});
