import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('site config secret boundary', () => {
  it('requires privileged access before exposing environment health', async () => {
    const source = await readFile(
      path.join(root, 'src/app/api/settings/site-config/route.ts'),
      'utf8',
    );
    expect(source).toContain('export async function GET(request: NextRequest)');
    expect(source).toContain("await requirePermission(request, 'users:write')");
  });

  it('never sends a secret fragment to the browser', async () => {
    const source = await readFile(
      path.join(root, 'src/app/api/settings/site-config/route.ts'),
      'utf8',
    );
    expect(source).toContain("return '[configured]'");
    expect(source).not.toContain('value.slice(0, 3)');
    expect(source).not.toContain('value.slice(-3)');
  });

  it('keeps the encryption bootstrap key deployment-managed', async () => {
    const route = await readFile(
      path.join(root, 'src/app/api/settings/site-config/env/route.ts'),
      'utf8',
    );
    const editor = await readFile(
      path.join(
        root,
        'src/views/admin/site-settings/site-config/components/environment-secret-editor.tsx',
      ),
      'utf8',
    );
    expect(route).toContain('BOOTSTRAP_SECRET_NOT_EDITABLE');
    expect(editor).toContain("item.key !== 'SITE_CONFIG_ENCRYPTION_KEY'");
  });
});
