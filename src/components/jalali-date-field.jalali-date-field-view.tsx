'use client';

import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toPersianDigits } from '@/lib/jalali';
import { MONTHS, WEEKDAYS } from './jalali-date-field';
import type { useJalaliDateFieldController } from './jalali-date-field.jalali-date-field-controller';

type Model = ReturnType<typeof useJalaliDateFieldController>;

export function renderJalaliDateField(model: Model) {
  const {
    withTime,
    helperText,
    rest,
    text,
    error,
    anchorEl,
    setAnchorEl,
    calendarPosition,
    draft,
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
    inputId,
  } = model;
  const {
    label,
    error: externalError,
    fullWidth,
    size = 'medium',
    className,
    inputProps,
    disabled,
    required,
    onBlur,
    onKeyDown,
    ...inputAttributes
  } = rest;
  const hasError = error || Boolean(externalError);
  const descriptionId = `${inputId}-description`;
  const describedBy = [
    inputAttributes['aria-describedby'],
    inputProps?.['aria-describedby'],
    helperText || hasError ? descriptionId : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  const calendarId = `${inputId}-calendar`;

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);
    inputProps?.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    }
  }

  return (
    <div
      data-jalali-date-field
      dir="rtl"
      className={cn(
        'relative flex min-w-0 flex-col gap-1.5',
        fullWidth ? 'w-full' : 'w-[13rem] max-w-full',
        className,
      )}
    >
      {label !== undefined && label !== null && label !== false ? (
        <Label htmlFor={inputId} className="text-xs text-muted-foreground">
          {label}
          {required ? <span className="ms-1 text-destructive">*</span> : null}
        </Label>
      ) : null}

      <div className="relative">
        <Input
          {...inputAttributes}
          {...inputProps}
          id={inputId}
          type="text"
          dir={inputProps?.dir ?? 'ltr'}
          inputMode={inputProps?.inputMode ?? 'numeric'}
          value={text}
          disabled={disabled}
          required={required}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy || undefined}
          placeholder={
            inputAttributes.placeholder ?? (withTime ? '۱۴۰۳/۰۵/۲۱ ۱۴:۳۰' : '۱۴۰۳/۰۵/۲۱')
          }
          className={cn(
            'px-10 text-center tabular-nums',
            size === 'small' ? 'h-9' : 'h-11',
            hasError &&
              'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20',
            inputProps?.className,
          )}
          style={{
            ...inputAttributes.style,
            ...inputProps?.style,
            textAlign: inputProps?.style?.textAlign ?? inputAttributes.style?.textAlign ?? 'center',
          }}
          onChange={(event) => handleTextChange(event.target.value)}
          onBlur={(event) => {
            commit();
            onBlur?.(event);
            inputProps?.onBlur?.(event);
          }}
          onKeyDown={handleInputKeyDown}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={disabled}
          aria-label="باز کردن تقویم شمسی"
          aria-expanded={Boolean(anchorEl)}
          aria-controls={calendarId}
          title="انتخاب از تقویم شمسی"
          className="absolute end-1 top-1/2 size-8 -translate-y-1/2 text-muted-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => openPicker(event.currentTarget)}
        >
          <CalendarDays aria-hidden="true" />
        </Button>
      </div>

      {helperText || hasError ? (
        <div
          id={descriptionId}
          className={cn(
            'min-h-4 text-xs leading-5',
            hasError ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {error ? (
            'تاریخ شمسی نامعتبر است (مثال: ۱۴۰۳/۰۵/۲۱)'
          ) : helperText || committedWeekday ? (
            <>
              {helperText}
              {helperText && committedWeekday ? ' — ' : null}
              {committedWeekday}
            </>
          ) : null}
        </div>
      ) : null}

      {model.open && calendarPosition && typeof document !== 'undefined'
        ? createPortal(
            <div
              id={calendarId}
              data-jalali-date-calendar
              role="dialog"
              aria-label="انتخاب تاریخ شمسی"
              dir="rtl"
              style={calendarPosition}
              className="fixed z-[70] max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border border-border bg-card p-3 text-card-foreground shadow-lg"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="ماه بعد"
                    onClick={() => setMonth(1)}
                  >
                    <ChevronRight aria-hidden="true" />
                  </Button>
                  <div className="text-center">
                    <div className="text-sm font-bold">
                      {MONTHS[draft.jm - 1]} {toPersianDigits(draft.jy)}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-primary">
                      {selectedWeekday}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="ماه قبل"
                    onClick={() => setMonth(-1)}
                  >
                    <ChevronLeft aria-hidden="true" />
                  </Button>
                </div>

                <div className="flex gap-2">
                  {[
                    { label: 'امروز', offset: 0 },
                    { label: 'فردا', offset: 1 },
                    { label: '۷ روز بعد', offset: 7 },
                  ].map((item) => (
                    <Button
                      key={item.label}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-w-0 flex-1 px-2"
                      onClick={() => pickRelativeDay(item.offset)}
                    >
                      {item.label}
                    </Button>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((day) => (
                    <div
                      key={day}
                      className="py-1 text-center text-xs font-semibold text-muted-foreground"
                    >
                      {day}
                    </div>
                  ))}
                  {calendarCells.map((day, index) =>
                    day === 0 ? (
                      <div key={`empty-${index}`} className="aspect-square" aria-hidden="true" />
                    ) : (
                      <Button
                        key={day}
                        type="button"
                        variant={day === draft.jd ? 'default' : 'ghost'}
                        size="sm"
                        aria-pressed={day === draft.jd}
                        className="h-auto aspect-square min-w-0 rounded-md p-0"
                        onClick={() => pickDay(day)}
                      >
                        {toPersianDigits(day)}
                      </Button>
                    ),
                  )}
                </div>

                {withTime ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Clock aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    <div className="flex min-w-0 flex-1 gap-2">
                      <TimeSelect
                        label="ساعت"
                        value={draft.hour}
                        options={Array.from({ length: 24 }, (_, hour) => ({
                          value: hour,
                          label: toPersianDigits(String(hour).padStart(2, '0')),
                        }))}
                        onChange={(hour) => applyParts({ ...draft, hour })}
                      />
                      <TimeSelect
                        label="دقیقه"
                        value={draft.minute}
                        options={Array.from({ length: 60 }, (_, minute) => ({
                          value: minute,
                          label: toPersianDigits(String(minute).padStart(2, '0')),
                        }))}
                        onChange={(minute) => applyParts({ ...draft, minute })}
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        applyParts(draft);
                        setAnchorEl(null);
                      }}
                    >
                      تأیید زمان
                    </Button>
                  </div>
                ) : null}

                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="text-xs text-muted-foreground">
                    روز انتخاب‌شده: {selectedWeekday || '—'}
                  </span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setAnchorEl(null)}>
                    بستن
                  </Button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function TimeSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: number;
  options: Array<{ value: number; label: string }>;
  onChange: (value: number) => void;
}) {
  const selected = options.find((option) => option.value === value);

  return (
    <Select
      value={String(value)}
      onValueChange={(next) => onChange(Number(next))}
      className="min-w-0 flex-1"
    >
      <SelectTrigger aria-label={label} className="h-9 min-w-0 gap-1 px-2">
        <SelectValue>{selected?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent side="top" className="end-0 min-w-24">
        {options.map((option) => (
          <SelectItem key={option.value} value={String(option.value)} className="justify-center">
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
