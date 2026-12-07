import { describe, expect, it } from 'vitest';
import { designSurfaceSx, designTokens, statusColor } from '@/theme/design-system';

describe('Padira design system contract', () => {
  it('defines the RTL Persian operational scale', () => {
    expect(designTokens.direction).toBe('rtl');
    expect(designTokens.typography.family).toBe('Peyda');
    expect(designTokens.breakpoints.md).toBe(768);
    expect(designTokens.spacing.page.md).toBe(24);
  });

  it('keeps semantic status colors and surfaces theme-driven', () => {
    expect(statusColor('success')).toBe('success.main');
    expect(statusColor('error')).toBe('error.main');
    expect(designSurfaceSx).toMatchObject({ bgcolor: 'background.paper', borderColor: 'divider' });
  });
});
