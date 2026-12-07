import { z } from 'zod';
import { logoSchema } from './site-info-schema';

const addressSchema = z.object({
  label: z.string().trim().max(100).optional(),
  address: z.string().trim().min(1, 'آدرس را وارد کنید'),
});
const phoneSchema = z.object({
  label: z.string().trim().max(100).optional(),
  number: z.string().trim().min(3, 'شماره تلفن معتبر نیست'),
});
const socialSchema = z.object({
  platform: z.string().trim().min(1, 'نام شبکه اجتماعی را وارد کنید'),
  url: z.string().trim(),
});
const imageIdSchema = z
  .union([z.string(), z.null()])
  .transform((value) => (value ?? '').trim())
  .pipe(z.string().min(1, 'تصویر را انتخاب کنید'));
const hotLinkSchema = z.object({
  title: z.string().trim().min(1, 'عنوان لینک را وارد کنید'),
  href: z.string().trim(),
  imageId: imageIdSchema,
});

export const formSchema = z.object({
  appName: z.string().trim().min(1, 'نام سایت الزامی است'),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  bio: z.string().trim().max(800).optional().or(z.literal('')),
  blogTitle: z.string().trim().max(160).optional().or(z.literal('')),
  blogSubtitle: z.string().trim().max(400).optional().or(z.literal('')),
  videoBackground: z.string().trim().max(500).optional().or(z.literal('')),
  homeBannerEnabled: z.boolean(),
  homeBannerImageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  homeBannerHref: z.string().trim().max(500).optional().or(z.literal('')),
  homeBannerAlt: z.string().trim().max(200).optional().or(z.literal('')),
  topPromoEnabled: z.boolean(),
  topPromoImageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  topPromoMobileImageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  topPromoHref: z.string().trim().max(500).optional().or(z.literal('')),
  topPromoAlt: z.string().trim().max(200).optional().or(z.literal('')),
  topPromoText1: z.string().trim().max(120).optional().or(z.literal('')),
  topPromoText2: z.string().trim().max(120).optional().or(z.literal('')),
  topPromoText3: z.string().trim().max(120).optional().or(z.literal('')),
  topPromoTextStyle: z.enum(['fade', 'slide', 'ticker']),
  topPromoBackground: z.string().trim().max(300).optional().or(z.literal('')),
  addresses: z.array(addressSchema),
  phones: z.array(phoneSchema),
  socials: z.array(socialSchema),
  hotLinks: z.array(hotLinkSchema),
  logo: z.union([logoSchema, z.null()]),
  enamad: z.string().optional(),
  zarinLink: z.string().optional(),
  enamadLink: z.string().optional(),
  enamadLogoUrl: z.string().trim().url().optional().or(z.literal('')),
});

export type SiteInfoFormValues = z.infer<typeof formSchema>;
