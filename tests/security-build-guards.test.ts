import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('security build guards', () => {
  it('keeps developer access runtime-backed and session-gated', async () => {
    const access = await readFile(path.join(root, 'src/lib/developer-access.ts'), 'utf8');
    const session = await readFile(path.join(root, 'src/lib/developer-session.ts'), 'utf8');
    const page = await readFile(path.join(root, 'src/app/admin/developer/page.tsx'), 'utf8');
    const middleware = await readFile(path.join(root, 'middleware.ts'), 'utf8');

    expect(access).toContain('process.env.DEVELOPER_ACCESS_PASSWORD');
    expect(access).toContain('process.env.DEVELOPER_ACCESS_TOKEN');
    expect(access).not.toContain("DEVELOPER_ACCESS_PASSWORD = '111370'");
    expect(session).toContain('verifyJwt');
    expect(session).toContain('isDeveloperPhone');
    expect(page).toContain('hasDeveloperSession');
    expect(middleware).toContain("isDeveloperPhone(pageAuth?.payload.phone ?? '')");
    expect(middleware).toContain('isDeveloperProtectedPath');
  });

  it('keeps sensitive API families on dedicated permissions', async () => {
    const middleware = await readFile(path.join(root, 'middleware.ts'), 'utf8');
    expect(middleware).toContain("pathname.startsWith('/api/holoo')");
    expect(middleware).toContain("'holoo:read'");
    expect(middleware).toContain("'holoo:write'");
    expect(middleware).toContain("pathname.startsWith('/api/admin/wms')");
    expect(middleware).toContain("'wms:read'");
    expect(middleware).toContain("'wms:write'");
  });
});
