'use client';

import CompareArrowsRoundedIcon from '@mui/icons-material/CompareArrowsRounded';
import { Badge, IconButton, NoSsr, Tooltip } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { COMPARE_KEY } from '@/components/product/card.shared';

function readCompareCount(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(COMPARE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

function CompareButtonShell() {
  return (
    <IconButton
      color="inherit"
      aria-label="مقایسه کالاها"
      sx={{
        width: 42,
        height: 42,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: '0 8px 20px rgba(var(--mui-palette-text-primaryChannel) / 0.08)',
      }}
    >
      <CompareArrowsRoundedIcon fontSize="small" />
    </IconButton>
  );
}

export default function CompareButton() {
  const router = useRouter();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(readCompareCount());
    sync();
    window.addEventListener('compare-products:changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('compare-products:changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return (
    <NoSsr fallback={<CompareButtonShell />}>
      <Tooltip title={count > 0 ? `مقایسه ${count} کالا` : 'مقایسه کالاها'}>
        <IconButton
          color="inherit"
          onClick={() => router.push('/compare')}
          aria-label="مقایسه کالاها"
          sx={{
            width: 42,
            height: 42,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            boxShadow: '0 8px 20px rgba(var(--mui-palette-text-primaryChannel) / 0.08)',
            '&:hover': {
              bgcolor: 'action.hover',
            },
          }}
        >
          <Badge
            color="secondary"
            badgeContent={count > 0 ? count : null}
            overlap="circular"
            aria-hidden="true"
            sx={{
              '& .MuiBadge-badge': {
                minWidth: 18,
                height: 18,
                fontSize: 12,
                fontWeight: 800,
              },
            }}
          >
            <CompareArrowsRoundedIcon fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>
    </NoSsr>
  );
}
