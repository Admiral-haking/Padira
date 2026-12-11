'use client';
import { useEffect, useId, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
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
  const [calendarPosition, setCalendarPosition] = useState<CSSProperties | null>(null);
  const [draft, setDraft] = useState<JalaliParts>(() => dateToParts(value));
  const generatedId = useId();

  useEffect(() => {
    setText(isoToJalaliInput(value, withTime));
    setDraft(dateToParts(value));
    setError(false);
  }, [value, withTime]);

  const open = Boolean(anchorEl);
  const inputId = rest.id || `jalali-date-${generatedId}`;

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      const field = anchorEl?.closest('[data-jalali-date-field]');
      if (target instanceof Node && field?.contains(target)) return;
      if (target instanceof Element && target.closest('[data-jalali-date-calendar]')) return;
      setAnchorEl(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAnchorEl(null);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anchorEl, open]);

  useEffect(() => {
    if (!anchorEl) {
      setCalendarPosition(null);
      return undefined;
    }

    const updatePosition = () => {
      const anchorRect = (anchorEl.parentElement ?? anchorEl).getBoundingClientRect();
      const width = Math.min(320, Math.max(0, window.innerWidth - 32));
      const expectedHeight = Math.min(withTime ? 470 : 385, Math.max(0, window.innerHeight - 32));
      const spaceBelow = window.innerHeight - anchorRect.bottom - 8;
      const top =
        spaceBelow >= expectedHeight
          ? anchorRect.bottom + 8
          : Math.max(16, anchorRect.top - expectedHeight - 8);
      const left = Math.max(16, Math.min(anchorRect.left, window.innerWidth - width - 16));

      setCalendarPosition({ top, left, width });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorEl, withTime]);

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
    inputId,
    text,
    setText,
    error,
    setError,
    anchorEl,
    setAnchorEl,
    calendarPosition,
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
