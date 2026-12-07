import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (file: string) => readFile(path.join(root, file), 'utf8');

describe('dashboard panel system', () => {
  it('defines explicit reusable data states without owning data fetching', async () => {
    const panel = await source('src/views/admin/dashboard/components/DashboardPanel.tsx');
    const operational = await source(
      'src/views/admin/dashboard/components/OperationalMetricsPanel.tsx',
    );
    expect(panel).toContain("'ready' | 'loading' | 'error' | 'empty'");
    expect(panel).toContain('aria-label="در حال بارگذاری"');
    expect(operational).toContain('<DashboardPanel');
    expect(operational).toContain('state="error"');
    expect(operational).not.toContain('fetch(');
  });

  it('keeps the shared panel responsive and theme-token based', async () => {
    const panel = await source('src/views/admin/dashboard/components/DashboardPanel.tsx');
    expect(panel).toContain("direction={{ xs: 'column', sm: 'row' }}");
    expect(panel).toContain("borderColor: 'divider'");
    expect(panel).toContain('minWidth: 0');
    expect(panel).not.toContain('linear-gradient');
    expect(panel).not.toContain('radial-gradient');
  });

  it('announces panel state changes semantically', async () => {
    const panel = await source('src/views/admin/dashboard/components/DashboardPanel.tsx');
    expect(panel).toContain('component="section"');
    expect(panel).toContain("aria-busy={state === 'loading' || undefined}");
    expect(panel).toContain('role="alert"');
    expect(panel).toContain('role="status"');
    expect(panel).toContain('width="38%"');
  });
});
