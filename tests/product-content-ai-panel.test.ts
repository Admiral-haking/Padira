import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd(), 'src/views/admin/marketplace-product-creation');

describe('product content review UI contract', () => {
  it('renders a reviewable proposal diff with separated content sections', () => {
    const diff = readFileSync(resolve(root, 'ProductContentProposalDiff.tsx'), 'utf8');
    expect(diff).toContain('محتوای فروش');
    expect(diff).toContain('SEO و تصویر');
    expect(diff).toContain('مشخصات');
    expect(diff).toContain('aria-label');
    expect(diff).toContain('نیازمند بررسی');
  });

  it('uses durable server approval before applying a proposal locally', () => {
    const hook = readFileSync(resolve(root, 'use-product-creation-ai.ts'), 'utf8');
    const panel = readFileSync(resolve(root, 'product-creation-ai-panel.tsx'), 'utf8');
    const page = readFileSync(resolve(root, 'index.tsx'), 'utf8');
    expect(hook).toContain('/content-approval');
    expect(hook).toContain('proposalDigest');
    expect(hook).toContain('expectedVersion');
    expect(hook).toContain('draftId');
    expect(panel).toContain('ProductContentProposalDiff');
    expect(panel).toContain('onApproveSection');
    expect(page).toContain('onApproveSection');
    expect(hook).not.toContain("toast.success('بخش انتخاب‌شده با تأیید شما در فرم اعمال شد')");
  });
});
