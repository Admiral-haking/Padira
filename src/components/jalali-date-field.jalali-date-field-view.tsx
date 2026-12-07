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
} from './jalali-date-field';

import type { useJalaliDateFieldController } from './jalali-date-field.jalali-date-field-controller';

type Model = ReturnType<typeof useJalaliDateFieldController>;

export function renderJalaliDateField(model: Model) {
  const {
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
  } = model;
  return (
    <>
      <TextField
        {...rest}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
        error={error || rest.error}
        helperText={
          error
            ? 'تاریخ شمسی نامعتبر است (مثال: ۱۴۰۳/۰۵/۲۱)'
            : committedWeekday
              ? `${helperText ? `${helperText} — ` : ''}${committedWeekday}`
              : helperText
        }
        placeholder={withTime ? '۱۴۰۳/۰۵/۲۱ ۱۴:۳۰' : '۱۴۰۳/۰۵/۲۱'}
        inputProps={{
          dir: 'ltr',
          inputMode: 'numeric',
          style: { textAlign: 'center' },
          ...rest.inputProps,
        }}
        InputProps={{
          ...rest.InputProps,
          endAdornment: (
            <>
              {rest.InputProps?.endAdornment}
              <InputAdornment position="end">
                <Tooltip title="انتخاب از تقویم شمسی">
                  <span>
                    <IconButton
                      edge="end"
                      size="small"
                      disabled={rest.disabled}
                      aria-label="باز کردن تقویم شمسی"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={(event) => openPicker(event.currentTarget)}
                    >
                      <CalendarMonthRoundedIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </InputAdornment>
            </>
          ),
        }}
      />

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { width: 320, p: 1.5, borderRadius: 1.5 } }}
      >
        <Stack spacing={1.25} dir="rtl">
          <Stack direction="row" alignItems="center" justifyContent="space-between">
            <IconButton size="small" onClick={() => setMonth(1)} aria-label="ماه بعد">
              <ChevronRightRoundedIcon />
            </IconButton>
            <Stack alignItems="center" spacing={0.25}>
              <Typography variant="subtitle2" fontWeight={800}>
                {MONTHS[draft.jm - 1]} {toPersianDigits(draft.jy)}
              </Typography>
              <Typography variant="caption" color="primary.main" fontWeight={700}>
                {selectedWeekday}
              </Typography>
            </Stack>
            <IconButton size="small" onClick={() => setMonth(-1)} aria-label="ماه قبل">
              <ChevronLeftRoundedIcon />
            </IconButton>
          </Stack>

          <Stack direction="row" spacing={0.75}>
            {[
              { label: 'امروز', offset: 0 },
              { label: 'فردا', offset: 1 },
              { label: '۷ روز بعد', offset: 7 },
            ].map((item) => (
              <Button
                key={item.label}
                size="small"
                variant="outlined"
                onClick={() => pickRelativeDay(item.offset)}
                sx={{ flex: 1 }}
              >
                {item.label}
              </Button>
            ))}
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 0.5,
            }}
          >
            {WEEKDAYS.map((day) => (
              <Typography
                key={day}
                variant="caption"
                color="text.secondary"
                textAlign="center"
                fontWeight={700}
              >
                {day}
              </Typography>
            ))}
            {calendarCells.map((day, index) =>
              day === 0 ? (
                <Box key={`empty-${index}`} sx={{ aspectRatio: '1 / 1' }} />
              ) : (
                <Button
                  key={day}
                  size="small"
                  variant={day === draft.jd ? 'contained' : 'text'}
                  color={day === draft.jd ? 'primary' : 'inherit'}
                  onClick={() => pickDay(day)}
                  sx={{
                    minWidth: 0,
                    aspectRatio: '1 / 1',
                    borderRadius: 1,
                    p: 0,
                  }}
                >
                  {toPersianDigits(day)}
                </Button>
              ),
            )}
          </Box>

          {withTime ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <AccessTimeRoundedIcon fontSize="small" color="action" />
              <TextField
                select
                size="small"
                label="ساعت"
                value={draft.hour}
                onChange={(event) => {
                  const next = { ...draft, hour: Number(event.target.value) };
                  applyParts(next);
                }}
                sx={{ flex: 1 }}
              >
                {Array.from({ length: 24 }, (_, hour) => (
                  <MenuItem key={hour} value={hour}>
                    {toPersianDigits(String(hour).padStart(2, '0'))}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="دقیقه"
                value={draft.minute}
                onChange={(event) => {
                  const next = { ...draft, minute: Number(event.target.value) };
                  applyParts(next);
                }}
                sx={{ flex: 1 }}
              >
                {Array.from({ length: 60 }, (_, minute) => (
                  <MenuItem key={minute} value={minute}>
                    {toPersianDigits(String(minute).padStart(2, '0'))}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="contained"
                onClick={() => {
                  applyParts(draft);
                  setAnchorEl(null);
                }}
              >
                تایید زمان
              </Button>
            </Stack>
          ) : null}

          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="caption" color="text.secondary">
              روز انتخاب‌شده: {selectedWeekday || '—'}
            </Typography>
            <Button size="small" onClick={() => setAnchorEl(null)}>
              بستن
            </Button>
          </Stack>
        </Stack>
      </Popover>
    </>
  );
}
