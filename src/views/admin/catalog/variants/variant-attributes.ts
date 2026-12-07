export function attributeText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (Array.isArray(value)) {
    return value
      .map((entry) => attributeText(entry))
      .filter(Boolean)
      .join('، ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.name ?? record.label ?? record.value ?? record.key ?? '');
  }
  return String(value);
}

const attributeLabels: Record<string, string> = {
  size: 'سایز',
  width: 'عرض',
  pattern: 'طرح',
  material: 'جنس',
  volume: 'حجم',
  capacity: 'گنجایش',
  model: 'مدل',
  scent: 'رایحه',
  weightGrams: 'وزن (گرم)',
  gender: 'جنسیت',
  season: 'فصل',
  occasion: 'مناسب برای',
};

export const attributePriority: Record<string, number> = {
  color: 0,
  size: 1,
  width: 2,
  material: 3,
  model: 4,
  volume: 5,
  capacity: 6,
  weightGrams: 7,
};

export function attributeLabel(key: string): string {
  return attributeLabels[key.trim().toLowerCase()] || key;
}
