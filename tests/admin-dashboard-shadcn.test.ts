import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (file: string) => readFile(path.join(root, file), 'utf8');

describe('Padira admin dashboard shadcn surfaces', () => {
  it('uses shared shadcn primitives for the dashboard shell and data table', async () => {
    const view = await source('src/views/admin/dashboard/index.page-view.tsx');

    for (const primitive of [
      '@/components/ui/alert',
      '@/components/ui/badge',
      '@/components/ui/card',
      '@/components/ui/skeleton',
      '@/components/ui/table',
      '@/components/ui/tabs',
    ]) {
      expect(view).toContain(primitive);
    }
    expect(view).toContain('data-ui="admin-dashboard"');
    expect(view).toContain('aria-label="سفارش‌های اخیر"');
    expect(view).not.toContain('<Paper');

    const quickActions = await source('src/views/admin/dashboard/components/QuickActionsPanel.tsx');
    expect(quickActions).toContain('@/components/ui/button');
  });

  it('keeps dashboard panels and metric controls on the Padira token bridge', async () => {
    const files = await Promise.all([
      source('src/views/admin/dashboard/components/DashboardPanel.tsx'),
      source('src/views/admin/dashboard/components/StatTile.tsx'),
      source('src/views/admin/dashboard/components/BarMeter.tsx'),
      source('src/views/admin/dashboard/components/QuickActionsPanel.tsx'),
      source('src/views/admin/dashboard/components/OrderStatusPanel.tsx'),
      source('src/views/admin/dashboard/components/TopProductsPanel.tsx'),
      source('src/views/admin/dashboard/components/StatusRail.tsx'),
    ]);

    expect(files[0]).toContain('@/components/ui/card');
    expect(files[0]).toContain('@/components/ui/skeleton');
    expect(files[1]).toContain('@/components/ui/card');
    expect(files[2]).toContain('role="meter"');
    expect(files[3]).toContain('@/components/ui/button');
    expect(files[4]).toContain('@/components/ui/separator');
    expect(files[5]).toContain('@/components/ui/badge');
    expect(files[6]).toContain('@/components/ui/card');

    for (const file of files) {
      expect(file).not.toContain('linear-gradient');
      expect(file).not.toContain('radial-gradient');
    }
  });
});
