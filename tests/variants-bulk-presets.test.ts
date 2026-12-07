import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('variant bulk preset boundary', () => {
  it('keeps preset persistence in its domain hook', () => {
    const controller = readFileSync(
      'src/views/admin/catalog/variants/index.variants-view-controller.ts',
      'utf8',
    );
    const hook = readFileSync(
      'src/views/admin/catalog/variants/use-variant-bulk-presets.ts',
      'utf8',
    );
    const stateHook = readFileSync(
      'src/views/admin/catalog/variants/use-variant-bulk-editor-state.ts',
      'utf8',
    );
    const actionsHook = readFileSync(
      'src/views/admin/catalog/variants/use-variant-bulk-actions.ts',
      'utf8',
    );
    const formActionsHook = readFileSync(
      'src/views/admin/catalog/variants/use-variant-bulk-form-actions.ts',
      'utf8',
    );
    expect(controller).toContain('useVariantBulkEditorState');
    expect(stateHook).toContain('useVariantBulkPresets');
    expect(controller).not.toContain("'/api/admin/catalog/variants/bulk/presets'");
    expect(hook).toContain("'/api/admin/catalog/variants/bulk/presets'");
    expect(controller).toContain('useVariantBulkActions');
    expect(actionsHook).toContain('resyncSelectedVariants');
    expect(actionsHook).toContain('applyBulkActive');
    expect(actionsHook).not.toContain('useVariantBulkPresets');
    expect(controller).toContain('useVariantBulkFormActions');
    expect(formActionsHook).toContain('resetBulkEditForm');
    expect(formActionsHook).toContain('toggleBulkDiscountMode');
  });
});
