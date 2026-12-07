import type { BlogPostDTO, BlogPostStatus } from './blog-post-types';
import type { PostFormValues } from './blog-post-schema';

export const STATUS_OPTIONS: Array<{ value: BlogPostStatus; label: string; description: string }> =
  [
    {
      value: 'draft',
      label: 'پیش‌نویس',
      description: 'مقاله برای ادامه ویرایش محفوظ می‌ماند و منتشر نخواهد شد.',
    },
    { value: 'published', label: 'منتشر شده', description: 'مقاله در وبلاگ نمایش داده می‌شود.' },
    {
      value: 'archived',
      label: 'آرشیوشده',
      description: 'برای استناد داخلی نگهداری می‌شود و در وب‌سایت نمایش داده نمی‌شود.',
    },
  ];

export function slugify(value: string): string {
  const base = value
    .trim()
    .toLowerCase()
    .replace(/[^\w\s/-]+/g, '')
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.length > 0 ? base : `post-${Date.now().toString(36)}`;
}

export function formatDateTimeInput(value?: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return '';
  const offset = parsed.getTimezoneOffset() * 60000;
  return new Date(parsed.valueOf() - offset).toISOString().slice(0, 16);
}

export function parseDateInput(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return undefined;
  return parsed.toISOString();
}

export function formatJson(value: unknown): string {
  if (!value) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

export function parseJson(value?: string): unknown | undefined {
  if (!value) return undefined;
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;
  try {
    return JSON.parse(trimmedValue);
  } catch {
    throw new Error('ساختار JSON-LD معتبر نیست');
  }
}

export function trimmed(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const next = value.trim();
  return next.length > 0 ? next : undefined;
}

export function buildDefaultValues(dto?: BlogPostDTO | null): PostFormValues {
  return {
    title: dto?.title ?? '',
    slug: dto?.slug ?? '',
    status: dto?.status ?? 'draft',
    excerpt: dto?.excerpt ?? '',
    content: dto?.content ?? '<p></p>',
    coverImageId: dto?.coverImageId ?? '',
    categories: dto?.categories ?? [],
    tags: dto?.tags?.join(', ') ?? '',
    authorId: dto?.authorId ?? '',
    publishedAt: formatDateTimeInput(dto?.publishedAt ?? undefined),
    seoTitle: dto?.seo?.title ?? '',
    seoDescription: dto?.seo?.description ?? '',
    canonical: dto?.seo?.canonical ?? '',
    noindex: dto?.seo?.noindex ?? false,
    ogImageId: dto?.seo?.ogImageId ?? '',
    jsonLd: formatJson(dto?.seo?.jsonLd),
  };
}
