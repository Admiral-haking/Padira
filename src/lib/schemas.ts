import { z } from 'zod';
import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from '@/auth/login-code-constants';
import { normalizeIranMobile } from '@/utils/iran-mobile';

const canonicalPhone = (value: unknown) => {
  if (typeof value !== 'string') return value;
  const iranMobile = normalizeIranMobile(value);
  return iranMobile ? `+98${iranMobile.slice(1)}` : value.trim();
};

export const phoneSchema = z.preprocess(
  canonicalPhone,
  z.string().regex(/^\+[1-9]\d{7,14}$/, 'Phone number must be in E.164 format'),
);

export const mediaScopeSchema = z.enum(['avatar', 'attachment', 'gallery']);

export const requestCodeSchema = z.object({
  phone: phoneSchema,
});

export const verifyCodeSchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(LOGIN_CODE_PATTERN, `Code must be a ${LOGIN_CODE_LENGTH} digit string`),
});

const avatarSchema = z.object({
  originalId: z.string(),
  mobileId: z.string(),
  thumbId: z.string(),
  groupId: z.string(),
});

export const userUpdateSchema = z
  .object({
    fname: z.string().trim().min(1).max(100).optional(),
    lname: z.string().trim().min(1).max(100).optional(),
    age: z.number().int().min(0).max(120).optional(),
    birthDate: z.coerce.date().optional(),
    group: z.string().trim().min(1).max(100).optional(),
    gender: z.string().trim().min(1).max(50).optional(),
    by: z.string().trim().min(1).max(100).optional(),
    state: z.string().trim().min(1).max(100).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    address: z.string().trim().min(1).max(255).optional(),
    smsMarketingConsent: z.boolean().optional(),
    avatar: avatarSchema.optional(),
  })
  .strict();
