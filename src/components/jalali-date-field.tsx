'use client';
import { useJalaliDateFieldController } from './jalali-date-field.jalali-date-field-controller';
import { renderJalaliDateField } from './jalali-date-field.jalali-date-field-view';

import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  MenuItem,
  Popover,
  Stack,
  TextField,
  Tooltip,
  Typography,
  type TextFieldProps,
} from '@mui/material';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';

import {
  daysInJalaliMonth,
  gregorianToJalali,
  isoToJalaliInput,
  jalaliToGregorian,
  parseJalaliInput,
  toPersianDigits,
} from '@/lib/jalali';

export type Props = Omit<TextFieldProps, 'value' | 'onChange'> & {
  /** Stored value: ISO or "YYYY-MM-DD[THH:mm]". */
  value?: string | null;
  /** Called with the same (Gregorian) string format on a valid commit. */
  onChange?: (value: string) => void;
  /** Include a time part (HH:mm). */
  withTime?: boolean;
};

export type JalaliParts = {
  jy: number;
  jm: number;
  jd: number;
  hour: number;
  minute: number;
};

export const MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
export const WEEKDAY_LABELS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
];

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function dateToParts(value?: string | null): JalaliParts {
  const date = value ? new Date(value) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const [jy, jm, jd] = gregorianToJalali(
    safeDate.getFullYear(),
    safeDate.getMonth() + 1,
    safeDate.getDate(),
  );

  return {
    jy,
    jm,
    jd,
    hour: safeDate.getHours(),
    minute: safeDate.getMinutes(),
  };
}

export function partsToValue(parts: JalaliParts, withTime: boolean) {
  const [gy, gm, gd] = jalaliToGregorian(parts.jy, parts.jm, parts.jd);
  const date = `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
  if (!withTime) return date;
  return `${date}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

export function getFirstWeekdayOffset(jy: number, jm: number) {
  const [gy, gm, gd] = jalaliToGregorian(jy, jm, 1);
  const day = new Date(gy, gm - 1, gd).getDay();
  return (day + 1) % 7;
}

export function getJalaliWeekdayLabel(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return WEEKDAY_LABELS[(date.getDay() + 1) % 7];
}

/**
 * RTL Jalali (Shamsi) date/time input with a calendar popover. The user
 * picks/sees a Persian-digit Jalali date, while the value committed to forms
 * stays Gregorian ("YYYY-MM-DD" or "YYYY-MM-DDTHH:mm").
 */
export default function JalaliDateField({
  value,
  onChange,
  withTime = false,
  helperText,
  ...rest
}: Props) {
  const model = useJalaliDateFieldController({ value, onChange, withTime, helperText, ...rest });
  return renderJalaliDateField(model);
}
