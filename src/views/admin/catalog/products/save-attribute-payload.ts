import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { AttributeRecord } from './product-dto-types';

export function buildAttributePayload(
  record: AttributeRecord,
  defs: AttributeDef[],
  setFieldError: (field: string, message: string) => void,
  fieldPrefix: string,
  options: { allowUnknownCatalogValues?: boolean } = {},
): { success: boolean; data: Array<{ key: string; value: unknown }> } {
  const data: Array<{ key: string; value: unknown }> = [];
  let success = true;

  defs.forEach((def) => {
    const raw = record?.[def.key];
    const fieldName = `${fieldPrefix}.${def.key}`;

    const pushValue = (value: unknown) => {
      data.push({ key: def.key, value });
    };

    switch (def.kind) {
      case 'text': {
        const value = typeof raw === 'string' ? raw.trim() : raw == null ? '' : String(raw).trim();
        if (!value && def.required) {
          setFieldError(fieldName, 'این فیلد الزامی است');
          success = false;
        } else if (value) {
          pushValue(value);
        }
        break;
      }
      case 'number': {
        let numberValue: number | undefined;
        if (typeof raw === 'number') {
          numberValue = raw;
        } else if (typeof raw === 'string' && raw.trim().length > 0) {
          const parsed = Number(raw);
          if (!Number.isNaN(parsed)) numberValue = parsed;
        }
        if (numberValue === undefined) {
          if (def.required) {
            setFieldError(fieldName, 'عدد معتبر وارد کنید');
            success = false;
          }
        } else {
          pushValue(numberValue);
        }
        break;
      }
      case 'boolean': {
        const value = Boolean(raw);
        if (value || def.required) {
          pushValue(value);
        }
        break;
      }
      case 'enum': {
        const value =
          typeof raw === 'object' && raw !== null
            ? String(
                (raw as any).value ??
                  (raw as any).key ??
                  (raw as any).label ??
                  (raw as any).name ??
                  '',
              ).trim()
            : typeof raw === 'string'
              ? raw.trim()
              : raw != null
                ? String(raw).trim()
                : '';
        if (!value) {
          if (def.required) {
            setFieldError(fieldName, 'یکی از گزینه‌ها را انتخاب کنید');
            success = false;
          }
        } else if (!def.enumValues || def.enumValues.includes(value)) {
          pushValue(value);
        } else if (options.allowUnknownCatalogValues) {
          // Marketplace imports may contain a legitimate value that is not in
          // the local product type yet. Preserve it for the server-side
          // deterministic catalogue repair instead of discarding the source
          // value or forcing an administrator to edit the type manually.
          pushValue(value);
        } else {
          setFieldError(fieldName, 'گزینه انتخاب‌شده معتبر نیست');
          success = false;
        }
        break;
      }
      case 'multi-enum': {
        const values: string[] = Array.isArray(raw)
          ? raw.map((item) => String(item))
          : raw != null
            ? [String(raw)]
            : [];
        const filtered = values.filter(Boolean);
        if (filtered.length === 0) {
          if (def.required) {
            setFieldError(fieldName, 'حداقل یک گزینه را انتخاب کنید');
            success = false;
          }
        } else {
          pushValue(filtered);
        }
        break;
      }
      case 'json': {
        if (typeof raw === 'string' && raw.trim().length > 0) {
          try {
            pushValue(JSON.parse(raw));
          } catch {
            setFieldError(fieldName, 'ساختار JSON معتبر نیست');
            success = false;
          }
        } else if (def.required) {
          setFieldError(fieldName, 'این فیلد الزامی است');
          success = false;
        }
        break;
      }
      case 'color': {
        const value =
          typeof raw === 'object' && raw !== null
            ? String((raw as any).name ?? (raw as any).rtlName ?? (raw as any).key ?? '').trim()
            : typeof raw === 'string'
              ? raw.trim()
              : '';
        if (!value) {
          if (def.required) {
            setFieldError(fieldName, 'انتخاب رنگ الزامی است');
            success = false;
          }
          break;
        }
        const validKeys = (def.values ?? []).map((color) => color.key);
        if (
          validKeys.length > 0 &&
          !validKeys.includes(value) &&
          !options.allowUnknownCatalogValues
        ) {
          setFieldError(fieldName, 'رنگ انتخاب‌شده معتبر نیست');
          success = false;
          break;
        }
        pushValue(value);
        break;
      }
      default:
        break;
    }
  });

  return { success, data };
}
