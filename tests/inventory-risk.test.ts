import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { evaluateInventoryRisk } from '@/services/inventory/inventory-risk';

const root = process.cwd();

describe('inventory risk evaluation', () => {
  it('marks over-reservation as critical', () => {
    const risk = evaluateInventoryRisk({
      siteBaseQuantity: 10,
      siteAvailableQuantity: 0,
      siteExpectedAvailableQuantity: 0,
      siteReservedTotal: 12,
      overReservedBy: 2,
      hasMarketplaceMismatch: false,
    });

    expect(risk.level).toBe('critical');
    expect(risk.score).toBeGreaterThanOrEqual(100);
    expect(risk.reasons.join(' ')).toContain('رزروها');
  });

  it('keeps a healthy reserved item at ok level', () => {
    const risk = evaluateInventoryRisk({
      siteBaseQuantity: 10,
      siteAvailableQuantity: 0,
      siteExpectedAvailableQuantity: 0,
      siteReservedTotal: 10,
      overReservedBy: 0,
      hasMarketplaceMismatch: false,
    });

    expect(risk).toEqual({ level: 'ok', score: 0, reasons: [] });
  });

  it('marks marketplace mismatch as warning when the site ledger is valid', () => {
    const risk = evaluateInventoryRisk({
      siteBaseQuantity: 10,
      siteAvailableQuantity: 8,
      siteExpectedAvailableQuantity: 8,
      siteReservedTotal: 2,
      hasMarketplaceMismatch: true,
    });

    expect(risk.level).toBe('warning');
    expect(risk.score).toBe(45);
  });
});

describe('DeepSeek oversell warning contract', () => {
  it('keeps risk analysis wired without automatic stock or variant mutations', async () => {
    const sweep = await readFile(
      path.join(root, 'src/services/inventory/inventory-risk-sweep.ts'),
      'utf8',
    );
    const guard = await readFile(
      path.join(root, 'src/services/inventory/deepseek-oversell-guard.ts'),
      'utf8',
    );
    const env = await readFile(path.join(root, 'src/settings/site-config/env-presets.ts'), 'utf8');

    expect(sweep).toContain('applyDeepseekOversellGuard');
    expect(guard).toContain("provider: 'deepseek'");
    expect(guard).toContain("'report_over_reserved'");
    expect(guard).toContain('MarketplaceInventoryMovementModel');
    expect(guard).toContain('AuditLogModel');
    expect(guard).toContain('ErrorLogModel');
    expect(guard).toContain('InvoiceModel');
    expect(guard).toContain('loadOversellGuardContext');
    expect(guard).toContain("autoRemediation: 'disabled'");
    expect(guard).not.toContain('ProductModel.updateOne');
    expect(guard).not.toContain('syncVariantStockById');
    expect(guard).not.toContain("'variants.$.inventory.frozen'");
    expect(sweep).toContain('تغییر خودکار انجام نشد');
    expect(sweep).not.toContain('اصلاح خودکار:');
    expect(sweep).toContain("INVENTORY_RISK_SWEEP_INTERVAL_MINUTES', 1");
    expect(env).toContain('INVENTORY_RISK_DEEPSEEK_GUARD');
    expect(env).not.toContain('INVENTORY_RISK_AUTO_REMEDIATE');
  });
});
