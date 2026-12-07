export type DigikalaThemeValue = {
  theme_id: number;
  theme_value_id: number;
};

type ThemeDescriptor = {
  id?: unknown;
  themeType?: unknown;
  theme_type?: unknown;
  required?: unknown;
  is_required?: unknown;
};

export type DigikalaSizeGuideField = {
  id?: unknown;
  title?: unknown;
  name?: unknown;
  required?: unknown;
  is_required?: unknown;
};

export type DigikalaSizeGuideValue = { id: string; value: number };

export type DigikalaCreationRules = {
  variantTheme: string;
  themes: Array<Record<string, unknown>>;
  warrantyOptions: Array<Record<string, unknown>>;
  sizeGuide: {
    required: boolean;
    fields: DigikalaSizeGuideField[];
  };
  leadTimeMax?: number;
};

export type DigikalaSizeGuideConfigIssue = {
  index: number;
  code: 'missing_id' | 'duplicate_id';
  message: string;
};

/** Normalize the different response envelopes used by Digikala creation rules. */
export function normalizeDigikalaCreationRules(input: unknown): DigikalaCreationRules {
  const config = input && typeof input === 'object' ? (input as Record<string, any>) : {};
  const sizeGuide =
    config.size_guide && typeof config.size_guide === 'object'
      ? (config.size_guide as Record<string, any>)
      : {};
  const rawFields = Array.isArray(sizeGuide.config)
    ? sizeGuide.config
    : Array.isArray(sizeGuide.fields)
      ? sizeGuide.fields
      : Array.isArray(config.sizeGuide?.fields)
        ? config.sizeGuide.fields
        : [];
  const fields: DigikalaSizeGuideField[] = rawFields.map((field: any) => ({
    id: field?.id ?? field?.field_id ?? field?.config_id,
    title: field?.title ?? field?.name ?? field?.label,
    name: field?.name ?? field?.label,
    required: field?.required ?? field?.is_required,
    is_required: field?.is_required ?? field?.required,
  }));
  const themes = Array.isArray(config.themes)
    ? config.themes.map((theme: any) => ({
        id: theme?.id,
        type: theme?.themeType ?? theme?.theme_type ?? theme?.type,
        title: theme?.title ?? theme?.name,
        required: theme?.required ?? theme?.is_required,
        values: Array.isArray(theme?.values) ? theme.values : [],
      }))
    : [];
  const warrantyOptions = Array.isArray(config.warranty_options)
    ? config.warranty_options.map((option: any) => ({
        id: option?.id,
        title: option?.title,
      }))
    : [];
  const leadTimeMax = Number(config.lead_time_max);
  return {
    variantTheme: String(config.variant_theme ?? config.variantTheme ?? 'no_color_no_size'),
    themes,
    warrantyOptions,
    sizeGuide: {
      required:
        sizeGuide.is_required_on_create === true ||
        sizeGuide.required === true ||
        config.sizeGuide?.required === true,
      fields,
    },
    ...(Number.isFinite(leadTimeMax) && leadTimeMax > 0 ? { leadTimeMax } : {}),
  };
}

/** Normalize localized numeric input without changing the provider wire contract. */
export function normalizeDigikalaSizeGuideNumber(value: unknown): number | undefined {
  if (value == null) return undefined;
  const normalized = String(value)
    .normalize('NFKC')
    .replace(/[۰-۹٠-٩]/g, (digit) => {
      const persian = '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit);
      if (persian >= 0) return String(persian);
      const arabic = '٠١٢٣٤٥٦٧٨٩'.indexOf(digit);
      return arabic >= 0 ? String(arabic) : digit;
    })
    .replace(/٫/g, '.')
    .replace(/,/g, '.')
    .trim();
  if (!normalized) return undefined;
  const number = Number(normalized);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

export function validateDigikalaSizeGuideConfig(
  config: DigikalaSizeGuideField[],
): DigikalaSizeGuideConfigIssue[] {
  const seen = new Set<string>();
  const issues: DigikalaSizeGuideConfigIssue[] = [];
  config.forEach((field, index) => {
    const id = String(field.id ?? '').trim();
    if (!id) {
      issues.push({ index, code: 'missing_id', message: 'شناسهٔ راهنمای سایز مقصد دریافت نشد.' });
    } else if (seen.has(id)) {
      issues.push({
        index,
        code: 'duplicate_id',
        message: `شناسهٔ راهنمای سایز «${id}» تکراری است.`,
      });
    } else {
      seen.add(id);
    }
  });
  return issues;
}

function positiveInteger(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
}

function normalizeLabel(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[\u200c\u200f\u200e\s_\-ـ]+/g, ' ')
    .replace(/[()[\]{}،,:：/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDigikalaThemeLabel(value: unknown): string {
  return normalizeLabel(value);
}

export type DigikalaThemeValueIndex = Map<string, Set<number>>;

export function buildDigikalaThemeValueIndex(items: unknown[]): DigikalaThemeValueIndex {
  const index: DigikalaThemeValueIndex = new Map();
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, any>;
    const id = Number(record.id ?? record.theme_value_id ?? record.value?.id);
    const nestedThemeValue =
      record.themeValue && typeof record.themeValue === 'object'
        ? (record.themeValue as Record<string, unknown>)
        : undefined;
    const nestedId = Number(nestedThemeValue?.id);
    const resolvedId = Number.isInteger(nestedId) && nestedId > 0 ? nestedId : id;
    if (!Number.isInteger(resolvedId) || resolvedId <= 0) continue;
    const labels = [
      record.titleFa,
      record.titleEn,
      record.title_fa,
      record.title_en,
      record.titleFA,
      record.titleEN,
      record.title,
      record.name,
      record.value,
      record.value?.value,
      record.value?.title,
      record.value?.name,
      record.value?.titleFa,
      record.value?.titleEn,
      record.value?.title_fa,
      record.value?.title_en,
      nestedThemeValue?.titleFa,
      nestedThemeValue?.titleEn,
      nestedThemeValue?.title_fa,
      nestedThemeValue?.title_en,
      nestedThemeValue?.title,
      nestedThemeValue?.name,
    ];
    for (const label of labels) {
      const normalized = normalizeLabel(label);
      if (!normalized) continue;
      const ids = index.get(normalized) ?? new Set<number>();
      ids.add(resolvedId);
      index.set(normalized, ids);
    }
  }
  return index;
}

export function resolveDigikalaThemeValueId(
  index: DigikalaThemeValueIndex,
  value: unknown,
): { id?: number; ambiguous: boolean } {
  const ids = index.get(normalizeLabel(value));
  if (!ids?.size) return { ambiguous: false };
  if (ids.size !== 1) return { ambiguous: true };
  return { id: [...ids][0], ambiguous: false };
}

/** Resolve provider size-guide values by stable field id, with title matching as a legacy fallback. */
export function resolveDigikalaSizeGuideValues(
  config: DigikalaSizeGuideField[],
  source: unknown,
): DigikalaSizeGuideValue[] {
  const container = source && typeof source === 'object' ? (source as Record<string, unknown>) : {};
  const candidates = Array.isArray(source)
    ? source
    : Array.isArray(container.values)
      ? container.values
      : Array.isArray(container.config)
        ? container.config
        : [];
  const expanded = candidates.flatMap((candidate) => {
    if (!candidate || typeof candidate !== 'object') return [];
    const item = candidate as Record<string, unknown>;
    const extras =
      item.extraData && typeof item.extraData === 'object'
        ? Object.entries(item.extraData as Record<string, unknown>).map(
            ([key, value]) =>
              ({
                key,
                value,
              }) as Record<string, unknown>,
          )
        : [];
    return [item, ...extras];
  });

  return config.flatMap((field) => {
    const id = String(field.id ?? '').trim();
    if (!id) return [];
    const title = normalizeLabel(field.title ?? field.name);
    const match = expanded.find((candidate) => {
      const candidateId = String(
        candidate.id ?? candidate.config_id ?? candidate.field_id ?? '',
      ).trim();
      const candidateTitle = normalizeLabel(candidate.title ?? candidate.name ?? candidate.key);
      return candidateId === id || Boolean(title && candidateTitle === title);
    });
    const rawValue = match?.value ?? match?.amount ?? match?.content;
    if (rawValue == null || (typeof rawValue === 'string' && !rawValue.trim())) return [];
    const value = normalizeDigikalaSizeGuideNumber(rawValue);
    return value === undefined ? [] : [{ id, value }];
  });
}

export function missingRequiredDigikalaSizeGuideFields(
  config: DigikalaSizeGuideField[],
  source: unknown,
): DigikalaSizeGuideField[] {
  const invalidConfig = validateDigikalaSizeGuideConfig(config);
  if (invalidConfig.length) {
    return invalidConfig.map(({ index }) => config[index]);
  }
  const resolved = new Set(resolveDigikalaSizeGuideValues(config, source).map((item) => item.id));
  return config.filter(
    (field) =>
      field.required !== false &&
      field.is_required !== false &&
      !resolved.has(String(field.id ?? '').trim()),
  );
}

/** Keep every provider theme value while replacing the known color/size values. */
export function mergeDigikalaThemeValues(
  source: unknown,
  overrides: Array<DigikalaThemeValue | undefined>,
): DigikalaThemeValue[] {
  const values = new Map<number, DigikalaThemeValue>();
  const candidates = Array.isArray(source) ? source : [];
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'object') continue;
    const item = candidate as Record<string, unknown>;
    const theme =
      item.theme && typeof item.theme === 'object'
        ? (item.theme as Record<string, unknown>)
        : undefined;
    const themeValue =
      item.themeValue && typeof item.themeValue === 'object'
        ? (item.themeValue as Record<string, unknown>)
        : undefined;
    const value =
      item.value && typeof item.value === 'object'
        ? (item.value as Record<string, unknown>)
        : undefined;
    const themeId = positiveInteger(item.theme_id ?? item.themeId ?? theme?.id);
    const themeValueId = positiveInteger(
      item.theme_value_id ?? item.themeValueId ?? themeValue?.id ?? value?.id,
    );
    if (themeId && themeValueId)
      values.set(themeId, { theme_id: themeId, theme_value_id: themeValueId });
  }
  for (const override of overrides) {
    if (override?.theme_id && override.theme_value_id) values.set(override.theme_id, override);
  }
  return [...values.values()];
}

export type DigikalaCreationFieldIssue = {
  field: string;
  code: 'theme_value_missing' | 'size_guide_incomplete' | 'size_guide_config_invalid';
  message: string;
};

/** Validate provider-required fields before any write request is sent. */
export function validateDigikalaCreationFields(input: {
  variantTheme: string;
  size?: unknown;
  color?: unknown;
  sizeThemeId?: number;
  colorThemeId?: number;
  sizeId?: number;
  colorId?: number;
  themes?: ThemeDescriptor[];
  themeValues?: DigikalaThemeValue[];
  sizeGuideRequired?: boolean;
  sizeGuideConfig?: Array<{ id?: unknown; required?: unknown; is_required?: unknown }>;
  sizeGuideValues?: Array<{ id?: unknown; value?: unknown }>;
}): DigikalaCreationFieldIssue[] {
  const issues: DigikalaCreationFieldIssue[] = [];
  const hasSizeValue = Boolean(input.sizeId);
  const hasColorValue = Boolean(input.colorId);
  const themeValues = input.themeValues ?? [];
  const hasThemeValue = (themeId?: number) =>
    Boolean(themeId && themeValues.some((item) => item.theme_id === themeId));
  const hasAnyThemeValue = themeValues.length > 0;

  const sizeLabel = String(input.size ?? '').trim();
  const colorLabel = String(input.color ?? '').trim();
  if (
    (input.variantTheme === 'sized' || input.sizeThemeId) &&
    !hasSizeValue &&
    !(input.sizeThemeId ? hasThemeValue(input.sizeThemeId) : hasAnyThemeValue)
  ) {
    issues.push({
      field: 'size_id',
      code: 'theme_value_missing',
      message: `سایز «${sizeLabel || 'نامشخص'}» در گزینه‌های واقعی مقصد پیدا نشد؛ قبل از ارسال اصلاح شود.`,
    });
  }
  if (
    (input.variantTheme === 'colored' || input.colorThemeId) &&
    !hasColorValue &&
    !(input.colorThemeId ? hasThemeValue(input.colorThemeId) : hasAnyThemeValue)
  ) {
    issues.push({
      field: 'color_id',
      code: 'theme_value_missing',
      message: `رنگ «${colorLabel || 'نامشخص'}» در گزینه‌های واقعی مقصد پیدا نشد؛ قبل از ارسال اصلاح شود.`,
    });
  }

  if (input.variantTheme !== 'no_color_no_size' && (input.themes?.length ?? 0) > 2) {
    const requiredThemes = (input.themes ?? []).filter(
      (theme) => theme.required !== false && theme.is_required !== false,
    );
    const missing = requiredThemes.filter((theme) => {
      const themeId = positiveInteger(theme.id);
      return themeId ? !hasThemeValue(themeId) : false;
    });
    if (missing.length) {
      issues.push({
        field: 'theme_values',
        code: 'theme_value_missing',
        message: `برای ${missing.length} ویژگی تنوع مقصد، مقدار واقعی ارسال نشده است.`,
      });
    }
  }

  const sizeGuideConfig = input.sizeGuideConfig ?? [];
  const configIssues = validateDigikalaSizeGuideConfig(sizeGuideConfig);
  if (configIssues.length || (input.sizeGuideRequired && sizeGuideConfig.length === 0)) {
    issues.push({
      field: 'sizes',
      code: 'size_guide_config_invalid',
      message:
        configIssues.map((issue) => issue.message).join(' — ') ||
        'راهنمای سایز مقصد اجباری است اما فهرست فیلدهای آن دریافت نشد.',
    });
  }
  if (input.sizeGuideRequired && sizeGuideConfig.length > 0 && !configIssues.length) {
    const values = new Set(
      (input.sizeGuideValues ?? []).map((item) => String(item.id ?? '').trim()).filter(Boolean),
    );
    const requiredFields = sizeGuideConfig.filter(
      (field) => field.required !== false && field.is_required !== false,
    );
    const missing = requiredFields.filter((field) => !values.has(String(field.id ?? '').trim()));
    if (missing.length) {
      issues.push({
        field: 'sizes',
        code: 'size_guide_incomplete',
        message: `راهنمای سایز برای ${missing.length} فیلد اجباری کامل نیست؛ مقدارها را از راهنمای رسمی مقصد وارد کنید.`,
      });
    }
  }

  return issues;
}
