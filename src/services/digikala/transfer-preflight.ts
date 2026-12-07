import {
  missingRequiredDigikalaSizeGuideFields,
  validateDigikalaSizeGuideConfig,
  type DigikalaSizeGuideField,
} from './creation-contract';
import { mapDigikalaVariantThemeIds } from './transfer-planner';

export type DigikalaTransferPreflightState = 'ready' | 'deferred' | 'blocked';

export type DigikalaTransferPreflightDecision = {
  state: DigikalaTransferPreflightState;
  message?: string;
  creationRules?: Record<string, unknown>;
};

function sizeGuideAppliesToVariantTheme(rules: Record<string, unknown> | undefined) {
  // A creation response can expose a generic size-guide config even for a
  // colour-only product.  That config must not turn a valid coloured source
  // variant into a missing-size failure.  The selected variant theme is the
  // provider's authoritative signal for whether size data belongs in this
  // transfer.
  const theme = String(rules?.variantTheme ?? rules?.variant_theme ?? '').toLowerCase();
  // Older preview fixtures omit the theme; retain their conservative
  // validation until the provider gives us an explicit variant type.
  return !theme || theme === 'sized';
}

export function evaluateDigikalaTransferPreflight(input: {
  body: Record<string, unknown>;
  variants: Array<Record<string, unknown>>;
}): DigikalaTransferPreflightDecision {
  const body = input.body;
  const beSeller =
    body.beSeller && typeof body.beSeller === 'object'
      ? (body.beSeller as Record<string, unknown>)
      : undefined;
  const commission =
    beSeller?.commission && typeof beSeller.commission === 'object'
      ? (beSeller.commission as Record<string, unknown>)
      : undefined;
  const canSell = body.canSell ?? commission?.canSell;
  if (canSell === false)
    return { state: 'blocked', message: 'پنل مقصد مجاز به فروش این محصول نیست' };

  const rules =
    body.creationRules && typeof body.creationRules === 'object'
      ? (body.creationRules as Record<string, unknown>)
      : undefined;
  const withRules = (decision: DigikalaTransferPreflightDecision) => ({
    ...decision,
    ...(rules ? { creationRules: rules } : {}),
  });

  const deferred = body.creationRulesDeferred === true;
  const warning = String(body.creationRulesWarning ?? '').trim();
  if (deferred) {
    return withRules({
      state: 'deferred',
      message: warning || 'قوانین مقصد پس از آماده‌سازی فروشنده دریافت می‌شوند',
    });
  }
  if (warning)
    return withRules({
      state: 'blocked',
      message: warning,
    });
  const sizeGuide =
    rules?.sizeGuide && typeof rules.sizeGuide === 'object'
      ? (rules.sizeGuide as { required?: boolean; fields?: DigikalaSizeGuideField[] })
      : undefined;
  if (sizeGuide?.required === true && sizeGuideAppliesToVariantTheme(rules)) {
    const fields = Array.isArray(sizeGuide.fields) ? sizeGuide.fields : [];
    const configIssues = validateDigikalaSizeGuideConfig(fields);
    if (!fields.length || configIssues.length)
      return withRules({
        state: 'blocked',
        message:
          configIssues.map((issue) => issue.message).join(' — ') ||
          'راهنمای سایز مقصد اجباری است اما فیلدهای آن دریافت نشد',
      });
    const variants = input.variants.map((variant) =>
      mapDigikalaVariantThemeIds(variant, rules as any),
    );
    const incomplete = variants.filter(
      (variant) =>
        missingRequiredDigikalaSizeGuideFields(
          fields,
          variant.size_guide ?? variant.sizes ?? variant.sizeGuide ?? variant.theme_values,
        ).length > 0,
    ).length;
    if (incomplete)
      return withRules({
        state: 'blocked',
        message: `راهنمای سایز اجباری ${incomplete} واریانت ناقص است`,
      });
  }
  return withRules({ state: 'ready' });
}
