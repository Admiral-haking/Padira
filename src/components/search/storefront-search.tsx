'use client';

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { Box, Button, Chip, Dialog, Divider, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import OptimizedImage from '@/components/image';
import SearchBox from './index';

const HISTORY_KEY = 'storefront-search-history';
const POPULAR_SEARCHES = ['کفش', 'کیف', 'ساعت', 'عطر', 'لباس زنانه', 'لباس مردانه'];

function readHistory(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export type StorefrontSearchPromo = {
  src: string;
  href?: string;
  alt?: string;
};

export default function StorefrontSearch({
  placeholder,
  promo,
}: {
  placeholder?: string;
  promo?: StorefrontSearchPromo;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    if (open) setHistory(readHistory());
  }, [open]);

  function search(value: string) {
    const query = value.trim();
    if (query) {
      const next = [query, ...history.filter((item) => item !== query)].slice(0, 5);
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
    }
    setOpen(false);
    router.push(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
  }

  return (
    <>
      <Box
        component="button"
        type="button"
        aria-label="باز کردن جست‌وجوی فروشگاه"
        onClick={() => setOpen(true)}
        sx={{
          width: '100%',
          maxWidth: 632,
          minHeight: 44,
          border: 0,
          borderRadius: 1,
          bgcolor: 'grey.200',
          px: 1.5,
          py: 0.75,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          color: 'text.secondary',
          cursor: 'text',
          textAlign: 'start',
          '&:hover': { bgcolor: 'grey.100' },
        }}
      >
        <SearchRoundedIcon sx={{ fontSize: 21, opacity: 0.65 }} />
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {placeholder || 'جست‌وجو...'}
        </Typography>
      </Box>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth={false}
        slotProps={{
          backdrop: {
            sx: {
              bgcolor: 'rgba(16,16,16,.34)',
            },
          },
          paper: {
            sx: {
              width: 'min(calc(100vw - 24px), 880px)',
              height: { xs: 'min(64dvh, 480px)', lg: 400 },
              maxHeight: 'calc(100dvh - 24px)',
              m: 1.5,
              borderRadius: 2,
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: '0 12px 32px rgba(var(--mui-palette-text-primaryChannel) / 0.14)',
              overflow: 'hidden',
              bgcolor: 'background.paper',
              backgroundImage: 'none',
            },
          },
        }}
        sx={{
          '& .MuiDialog-container': {
            alignItems: { xs: 'flex-end', sm: 'center' },
            pb: { xs: 'calc(64px + env(safe-area-inset-bottom))', sm: 0 },
          },
          '& .MuiDialog-paper': {
            animation: 'searchDialogIn 260ms cubic-bezier(.22,1,.36,1)',
          },
          '@keyframes searchDialogIn': {
            from: { opacity: 0, transform: 'translateY(14px) scale(.985)' },
            to: { opacity: 1, transform: 'translateY(0) scale(1)' },
          },
          '@media (prefers-reduced-motion: reduce)': {
            '& .MuiDialog-paper': { animation: 'none' },
          },
        }}
      >
        <Stack sx={{ height: '100%', minHeight: 0 }}>
          <Stack
            direction="row"
            alignItems="center"
            gap={0.75}
            sx={{
              px: { xs: 1.5, sm: 2 },
              py: 1,
              bgcolor: 'background.paper',
            }}
          >
            <SearchBox
              onSearch={search}
              suggest
              alwaysShowSearch
              boxSx={{
                maxWidth: 'none',
                '& form > .MuiStack-root': {
                  height: 44,
                  minHeight: 44,
                  py: 0,
                  '&:focus-within': { bgcolor: 'grey.200', boxShadow: 'none' },
                },
                '& .MuiInputBase-root': { p: 0 },
              }}
              autoFocus
              placeholder={placeholder || 'جست‌وجوی کالا، برند یا دسته‌بندی...'}
            />
            <Button
              onClick={() => setOpen(false)}
              aria-label="بستن جست‌وجو"
              sx={{
                minWidth: 44,
                width: 44,
                height: 44,
                p: 0,
                color: 'text.primary',
                border: '1px solid',
                borderColor: 'divider',
                bgcolor: 'background.paper',
                '&:hover': { bgcolor: 'grey.100' },
              }}
            >
              <CloseRoundedIcon />
            </Button>
          </Stack>

          <SearchPromoBanner promo={promo} onClose={() => setOpen(false)} />

          <Divider sx={{ mt: 1 }} />
          <SearchSuggestions
            history={history}
            search={search}
            onClear={() => {
              window.localStorage.removeItem(HISTORY_KEY);
              setHistory([]);
            }}
          />
        </Stack>
      </Dialog>
    </>
  );
}

const historyChipSx = {
  minHeight: 34,
  borderRadius: '999px',
  bgcolor: 'grey.100',
  fontSize: { xs: 12, lg: 13 },
  fontWeight: 600,
  '& .MuiChip-label': { px: 1.25 },
};

const popularChipSx = {
  ...historyChipSx,
  minHeight: 34,
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
  '&:hover': { bgcolor: 'grey.100' },
};

function SearchPromoBanner({
  promo,
  onClose,
}: {
  promo?: StorefrontSearchPromo;
  onClose: () => void;
}) {
  return (
    <Box
      component={Link}
      href={promo?.href || '/store'}
      onClick={onClose}
      aria-label={promo?.alt || 'مشاهده پیشنهادهای فروشگاه'}
      sx={{
        position: 'relative',
        display: { xs: 'none', sm: 'block' },
        height: 48,
        minHeight: 48,
        mx: { xs: 1.5, sm: 2 },
        overflow: 'hidden',
        borderRadius: 1,
        bgcolor: 'grey.100',
        border: '1px solid',
        borderColor: 'divider',
        background: promo ? undefined : undefined,
      }}
    >
      {promo ? (
        <OptimizedImage
          src={promo.src}
          alt={promo.alt || ''}
          fill
          sizes="(max-width: 1023px) calc(100vw - 32px), 1408px"
          containerStyle={{ backgroundColor: 'var(--mui-palette-grey-100)' }}
          style={{ objectFit: 'contain', opacity: 0.72, filter: 'saturate(.9)' }}
        />
      ) : (
        <Stack justifyContent="center" sx={{ height: '100%', px: 3 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 700 }}>انتخاب تازه از پادیرا</Typography>
        </Stack>
      )}
      {promo ? (
        <Stack
          justifyContent="center"
          sx={{
            position: 'absolute',
            inset: 0,
            px: 3,
            color: 'common.white',
            background:
              'linear-gradient(90deg, rgba(16,16,16,.78), rgba(16,16,16,.12) 62%, rgba(16,16,16,.5))',
          }}
        >
          <Typography sx={{ fontSize: 13, fontWeight: 700 }}>پیشنهاد ویژه پادیرا</Typography>
        </Stack>
      ) : null}
    </Box>
  );
}

function SearchSuggestions({
  history,
  search,
  onClear,
}: {
  history: string[];
  search: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        px: 1.5,
        pt: 1.25,
        pb: 1.25,
      }}
    >
      {history.length > 0 ? (
        <Stack spacing={0.75} sx={{ mb: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>جست‌وجوهای قبلی</Typography>
            <Button
              size="small"
              color="inherit"
              onClick={onClear}
              sx={{ minHeight: 40, color: 'text.secondary', fontSize: 13 }}
            >
              پاک کردن
            </Button>
          </Stack>
          <Stack
            direction="row"
            gap={1}
            sx={{
              overflowX: 'auto',
              scrollbarWidth: 'none',
              '&::-webkit-scrollbar': { display: 'none' },
            }}
          >
            {history.map((item) => (
              <Chip
                key={item}
                label={item}
                onClick={() => search(item)}
                sx={{ ...historyChipSx, flexShrink: 0 }}
              />
            ))}
          </Stack>
        </Stack>
      ) : null}

      <Stack spacing={0.75}>
        <Stack direction="row" gap={1} alignItems="center">
          <TrendingUpRoundedIcon sx={{ color: 'secondary.main', fontSize: 21 }} />
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>جست‌وجوهای محبوب</Typography>
        </Stack>
        <Stack
          direction="row"
          gap={1}
          sx={{
            overflowX: 'auto',
            pb: 0.5,
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {POPULAR_SEARCHES.map((item) => (
            <Chip
              key={item}
              label={item}
              onClick={() => search(item)}
              sx={{ ...popularChipSx, flexShrink: 0 }}
            />
          ))}
        </Stack>
      </Stack>
    </Box>
  );
}
