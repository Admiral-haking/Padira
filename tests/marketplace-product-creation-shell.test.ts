import { describe, expect, it } from 'vitest';
import {
  buildProductCreationErrorLinks,
  splitProductCreationIssues,
  getProductCreationFooterLabels,
  getProductCreationStepGuidance,
  getProductCreationAdvancedToolsState,
  getVisibleProductCreationStep,
} from '../src/views/admin/marketplace-product-creation/product-creation-shell-contract';

describe('marketplace product creation shell contract', () => {
  it('renders only the active step and clamps invalid indexes', () => {
    expect(getVisibleProductCreationStep(3, 5)).toEqual({ activeStep: 3, visibleSteps: [3] });
    expect(getVisibleProductCreationStep(-1, 5)).toEqual({ activeStep: 0, visibleSteps: [0] });
    expect(getVisibleProductCreationStep(99, 5)).toEqual({ activeStep: 4, visibleSteps: [4] });
  });

  it('uses action labels that explain the next operation', () => {
    expect(getProductCreationFooterLabels(0, 5)).toEqual({ back: null, next: 'ادامه به مقصدها' });
    expect(getProductCreationFooterLabels(3, 5)).toEqual({
      back: 'بازگشت به اطلاعات اصلی',
      next: 'ادامه به بازبینی',
    });
    expect(getProductCreationFooterLabels(4, 5)).toEqual({
      back: 'بازگشت به واریانت و رسانه',
      next: 'ثبت در مقصدها',
    });
    expect(getProductCreationFooterLabels(4, 5, false)).toEqual({
      back: 'بازگشت به واریانت و رسانه',
      next: 'اعتبارسنجی و پیش‌نمایش',
    });
  });

  it('creates focusable links for field errors and drops empty paths', () => {
    expect(
      buildProductCreationErrorLinks([
        { code: 'name_required', path: 'name', message: 'عنوان لازم است' },
        { code: 'provider', path: '', message: 'خطای مقصد' },
      ]),
    ).toEqual([{ id: 'name', label: 'عنوان لازم است' }]);
  });

  it('keeps pending context issues separate from blocking validation issues', () => {
    expect(
      splitProductCreationIssues([
        { code: 'name_required', path: 'name', message: 'عنوان لازم است' },
        {
          code: 'context_pending',
          path: 'categoryId',
          message: 'در حال دریافت',
          severity: 'pending',
        },
      ]),
    ).toEqual({
      blocking: [{ code: 'name_required', path: 'name', message: 'عنوان لازم است' }],
      pending: [
        {
          code: 'context_pending',
          path: 'categoryId',
          message: 'در حال دریافت',
          severity: 'pending',
        },
      ],
    });
  });

  it('provides a short action/outcome guide for every workflow step', () => {
    expect(getProductCreationStepGuidance(0)).toMatchObject({
      title: 'از یک منبع معتبر شروع کنید',
      action: expect.any(String),
      outcome: expect.any(String),
    });
    expect(getProductCreationStepGuidance(99)).toMatchObject({
      title: 'نتیجه را با read-back بررسی کنید',
    });
  });

  it('keeps advanced tools opt-in so the default workflow stays focused', () => {
    expect(getProductCreationAdvancedToolsState(false)).toEqual({
      label: 'ابزارهای پیشرفته',
      description: 'AI، JSON خام و جزئیات تخصصی فقط در صورت نیاز نمایش داده می‌شوند.',
    });
    expect(getProductCreationAdvancedToolsState(true)).toEqual({
      label: 'بستن ابزارهای پیشرفته',
      description: 'ابزارهای تخصصی باز هستند؛ برای تمرکز بیشتر می‌توانید آن‌ها را ببندید.',
    });
  });
});
