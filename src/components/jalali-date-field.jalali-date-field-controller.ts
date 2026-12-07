'use client';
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
import {
  Props,
  JalaliParts,
  MONTHS,
  WEEKDAYS,
  clamp,
  dateToParts,
  partsToValue,
  getFirstWeekdayOffset,
  getJalaliWeekdayLabel,
} from './jalali-date-field';

export function useJalaliDateFieldController({
  value,
  onChange,
  withTime = false,
  helperText,
  ...rest
}: Props) {
  const [text, setText] = useState(() => isoToJalaliInput(value, withTime));
  const [error, setError] = useState(false);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState<JalaliParts>(() => dateToParts(value));

  useEffect(() => {
    setText(isoToJalaliInput(value, withTime));
    setDraft(dateToParts(value));
    setError(false);
  }, [value, withTime]);

  const open = Boolean(anchorEl);
  const monthDays = daysInJalaliMonth(draft.jy, draft.jm);
  const offset = getFirstWeekdayOffset(draft.jy, draft.jm);
  const calendarCells = useMemo(
    () => [
      ...Array.from({ length: offset }, () => 0),
      ...Array.from({ length: monthDays }, (_, index) => index + 1),
    ],
    [monthDays, offset],
  );

  function commit() {
    const parsed = parseJalaliInput(text, withTime);
    if (parsed === null) {
      setError(true);
      return;
    }
    setError(false);
    onChange?.(parsed);
  }

  function handleTextChange(nextText: string) {
    setText(nextText);
    const parsed = parseJalaliInput(nextText, withTime);
    if (parsed !== null) {
      setError(false);
      onChange?.(parsed);
    }
  }

  function applyParts(nextParts: JalaliParts) {
    const nextValue = partsToValue(nextParts, withTime);
    setDraft(nextParts);
    setText(isoToJalaliInput(nextValue, withTime));
    setError(false);
    onChange?.(nextValue);
  }

  function setMonth(delta: number) {
    setDraft((current) => {
      const monthIndex = current.jm - 1 + delta;
      const jy = current.jy + Math.floor(monthIndex / 12);
      const jm = (((monthIndex % 12) + 12) % 12) + 1;

      return {
        ...current,
        jy,
        jm,
        jd: clamp(current.jd, 1, daysInJalaliMonth(jy, jm)),
      };
    });
  }

  function openPicker(element: HTMLElement) {
    const parsed = parseJalaliInput(text, withTime);
    setDraft(dateToParts(parsed || value || undefined));
    setAnchorEl(element);
  }

  function pickDay(day: number) {
    const nextParts = { ...draft, jd: day };
    applyParts(nextParts);
    if (!withTime) setAnchorEl(null);
  }

  function pickRelativeDay(daysFromToday: number) {
    const date = new Date();
    date.setDate(date.getDate() + daysFromToday);
    const [jy, jm, jd] = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
    applyParts({ jy, jm, jd, hour: draft.hour, minute: draft.minute });
  }

  const selectedWeekday = getJalaliWeekdayLabel(partsToValue(draft, withTime));
  const committedWeekday = getJalaliWeekdayLabel(parseJalaliInput(text, withTime) || value || null);

  return {
    value,
    onChange,
    withTime,
    helperText,
    rest,
    text,
    setText,
    error,
    setError,
    anchorEl,
    setAnchorEl,
    draft,
    setDraft,
    open,
    monthDays,
    offset,
    calendarCells,
    commit,
    handleTextChange,
    applyParts,
    setMonth,
    openPicker,
    pickDay,
    pickRelativeDay,
    selectedWeekday,
    committedWeekday,
  };
}
