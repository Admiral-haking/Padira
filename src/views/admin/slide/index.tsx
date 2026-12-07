'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useSlideAdminViewController } from './index.slide-admin-view-controller';
import { renderSlideAdminView } from './index.slide-admin-view-view';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import useRequestCache from '@/hooks/use-request-cache';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { toast } from 'sonner';

import { Form, Field } from '@/components/hook-form';
import Splash from '@/components/splash';
import {
  SLIDE_PLACEMENTS,
  SLIDE_PLACEMENT_KEYS,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICES,
  SLIDE_DEVICE_KEYS,
  DEFAULT_SLIDE_DEVICE,
  type SlideDevice,
  type SlidePlacement,
} from '@/content/slide-placements';

export {
  SLIDE_PLACEMENTS,
  SLIDE_PLACEMENT_KEYS,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICES,
  SLIDE_DEVICE_KEYS,
  DEFAULT_SLIDE_DEVICE,
};
export type { SlidePlacement, SlideDevice };

export type SlideListItem = {
  id: string;
  mediaId?: string;
  mediaDesktopId?: string;
  mediaMobileId?: string;
  href: string;
  placement?: SlidePlacement;
  device?: SlideDevice;
  position?: number;
  active?: boolean;
  createdAt?: string;
};

export type SlideResponse = {
  data?: SlideListItem[];
};

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const slideFormSchema = z
  .object({
    placement: z.enum(SLIDE_PLACEMENT_KEYS as [SlidePlacement, ...SlidePlacement[]]),
    device: z.enum(SLIDE_DEVICE_KEYS as [SlideDevice, ...SlideDevice[]]),
    // Which image is mandatory depends on `device`, so both are optional here
    // and the rule lives in the refinement below: a "mobile only" slide has no
    // desktop artwork at all.
    mediaDesktopId: z
      .string()
      .trim()
      .refine((value) => !value || objectIdRegex.test(value), {
        message: 'شناسه تصویر دسکتاپ معتبر نیست',
      })
      .optional(),
    mediaMobileId: z
      .string()
      .trim()
      .refine((value) => !value || objectIdRegex.test(value), {
        message: 'شناسه تصویر موبایل معتبر نیست',
      })
      .optional(),
    href: z
      .string()
      .trim()
      .min(1, 'لینک الزامی است')
      .refine((value) => value.startsWith('/') || /^https?:\/\//i.test(value), {
        message: 'لینک باید با / شروع شود یا آدرس کامل باشد',
      }),
    // `.optional()` rather than `.default()`, and no `z.coerce`: both of those
    // make the schema's *input* type differ from its output, and `useForm` then
    // refuses the resolver because it types the form on one and validates with
    // the other. `defaultValues` supplies the real defaults, and the submit
    // handler still falls back for an emptied number box.
    position: z
      .number()
      .int('ترتیب باید عدد صحیح باشد')
      .min(0, 'ترتیب نمی‌تواند منفی باشد')
      .max(9999, 'ترتیب بیش از حد بزرگ است')
      .optional(),
    active: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.device === 'mobile') {
      if (!value.mediaMobileId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mediaMobileId'],
          message: 'برای اسلاید «فقط موبایل» تصویر موبایل الزامی است',
        });
      }
      return;
    }
    if (!value.mediaDesktopId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mediaDesktopId'],
        message: 'تصویر دسکتاپ الزامی است',
      });
    }
    if (value.device === 'both' && !value.mediaMobileId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mediaMobileId'],
        message: 'برای نمایش در هر دو دستگاه، تصویر موبایل جداگانه الزامی است',
      });
    }
  });

export type SlideFormValues = z.infer<typeof slideFormSchema>;

export const fetcher = async (url: string): Promise<SlideResponse> => {
  const response = await axiosRequest(url, { credentials: 'include', cache: 'no-store' });
  if (!response.ok) {
    const result = await safeJson(response);
    const message = result.error || response.statusText;
    throw new Error(message || 'خطا در دریافت اسلایدها');
  }
  return response.json();
};

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return '—';
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function renderPreview(mediaId?: string) {
  if (!mediaId) {
    return (
      <Typography variant="caption" color="text.secondary">
        —
      </Typography>
    );
  }

  return (
    <Box
      sx={{
        width: 120,
        height: 70,
        borderRadius: 1,
        overflow: 'hidden',
        bgcolor: 'background.default',
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Box
        component="img"
        // A bare `/api/media/<id>` serves `thumbId` — a 320x320 `fit: 'cover'`
        // crop — so this preview showed a square with the banner's sides cut
        // off, making a perfectly good 2880x780 upload look rejected. Ask for
        // the original at preview width instead: uncropped, right proportions,
        // and still only a ~240px file.
        src={`/api/media/${mediaId}?type=original&w=240`}
        alt="Slide preview"
        sx={{ width: '100%', height: '100%', objectFit: 'contain' }}
      />
    </Box>
  );
}

export default function SlideAdminView() {
  const model = useSlideAdminViewController();
  return renderSlideAdminView(model);
}
