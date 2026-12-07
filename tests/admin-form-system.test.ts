import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync('src/components/admin/form-system.tsx', 'utf8');

describe('admin form system contract', () => {
  it('provides the shared form primitives', () => {
    for (const name of [
      'AdminFormSection',
      'AdminFormFieldGroup',
      'AdminFormActions',
      'AdminFormErrorSummary',
      'AdminConfirmDialog',
      'AdminDrawer',
      'AdminSubmitButton',
      'useAdminUnsavedChangesGuard',
    ])
      expect(source).toContain(name);
  });
  it('exposes accessible error, dialog and submission contracts', () => {
    expect(source).toContain('role="alert"');
    expect(source).toContain('aria-labelledby');
    expect(source).toContain('aria-describedby');
    expect(source).toContain('beforeunload');
    expect(source).toContain('isSubmitting');
    expect(source).toContain('minHeight: 44');
  });
});
