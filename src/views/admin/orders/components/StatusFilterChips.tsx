'use client';

import Link from 'next/link';
import { Chip, Stack } from '@mui/material';

import { STATUS_FILTERS, type InvoiceStatus } from '../constants';

interface StatusFilterChipsProps {
  currentStatus: 'all' | InvoiceStatus;
  query?: string;
}

function buildHref(status: 'all' | InvoiceStatus, query?: string) {
  const params = new URLSearchParams();
  if (query) {
    params.set('q', query);
  }
  if (status !== 'all') {
    params.set('status', status);
  }
  params.set('page', '1');
  const queryString = params.toString();
  return queryString ? `/admin/orders?${queryString}` : '/admin/orders';
}

/**
 * These chips pick a filter; they do not report a state.
 *
 * They used to be painted in each status's own colour, so the row of filters
 * was a second, larger copy of the colour language the invoice rows below were
 * already using — and the selected one turned solid, meaning the strip changed
 * hue as you clicked through it. Selection is the only thing a filter needs to
 * express, so that is the only thing these encode.
 */
export default function StatusFilterChips({ currentStatus, query }: StatusFilterChipsProps) {
  return (
    <Stack direction="row" gap={0.75} useFlexGap flexWrap="wrap" sx={{ minWidth: 0 }}>
      {STATUS_FILTERS.map((option) => {
        const active = currentStatus === option.value;
        return (
          <Chip
            key={option.value}
            label={option.label}
            component={Link}
            href={buildHref(option.value, query)}
            clickable
            size="small"
            color={active ? 'primary' : 'default'}
            variant={active ? 'filled' : 'outlined'}
            sx={{ height: 28, fontWeight: active ? 700 : 500 }}
          />
        );
      })}
    </Stack>
  );
}
