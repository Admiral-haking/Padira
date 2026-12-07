import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

describe('variants AI assistant safety contract', () => {
  it('is read-only, permission guarded, documented and audited', async () => {
    const root = process.cwd();
    const [route, context] = await Promise.all([
      readFile(
        path.join(root, 'src/app/api/admin/inventory-comparison/assistant/route.ts'),
        'utf8',
      ),
      readFile(path.join(root, 'src/services/inventory/variantsAssistantContext.ts'), 'utf8'),
    ]);
    const source = `${route}\n${context}`;
    expect(route).toContain("requirePermission(request, 'products:read')");
    expect(source).toContain('safeValue');
    expect(route).toContain('logAuditLater');
    expect(source).toContain('docs/inventory-risk-operations.md');
    expect(source).toContain('docs/ECOMMERCE_PARITY_BACKLOG.md');
    expect(route).not.toMatch(/\b(?:PATCH|PUT)\b|\b(?:create|update|delete)\w*\s*\(/);
  });
});
