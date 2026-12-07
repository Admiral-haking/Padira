import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const slugRegex = /^[a-z0-9]+(?:[a-z0-9-\/]*[a-z0-9])?$/;

export const postFormSchema = z.object({
  title: z.string().trim().min(1, 'عنوان نوشته الزامی است'),
  slug: z
    .string()
    .trim()
    .min(1, 'اسلاگ نوشته را وارد کنید')
    .regex(slugRegex, 'اسلاگ باید با حروف کوچک انگلیسی، اعداد و خط‌تیره ساخته شود'),
  status: z.enum(['draft', 'published', 'archived']),
  excerpt: z.string().trim().max(600, 'حداکثر ۶۰۰ کاراکتر').optional().or(z.literal('')),
  content: z.string().min(1, 'محتوای مقاله را وارد کنید'),
  coverImageId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'شناسه تصویر نامعتبر است')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  categories: z.array(z.string()).optional().default([]),
  tags: z.string().optional(),
  authorId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'شناسه نویسنده نامعتبر است')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  publishedAt: z
    .string()
    .optional()
    .refine(
      (value) => !value || !Number.isNaN(new Date(value).valueOf()),
      'تاریخ انتشار معتبر نیست',
    ),
  seoTitle: z.string().trim().max(160, 'حداکثر ۱۶۰ کاراکتر').optional().default(''),
  seoDescription: z.string().trim().max(320, 'حداکثر ۳۲۰ کاراکتر').optional().default(''),
  canonical: z.string().trim().url('آدرس canonical معتبر نیست').optional().or(z.literal('')),
  noindex: z.boolean().default(false),
  ogImageId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'شناسه تصویر نامعتبر است')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  jsonLd: z.string().optional(),
});

export type PostFormValues = z.infer<typeof postFormSchema>;
