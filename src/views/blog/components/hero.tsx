'use client';

import { Box, Chip, Divider, Stack, Typography } from '@mui/material';

import SearchBox from '@/components/search';

import type { BlogCategoryItem } from '../data';

const DEFAULT_HERO_TITLE = 'الهام، دانش و تجربه برای مسیر ورزشی شما';
const DEFAULT_HERO_SUBTITLE =
  'تازه‌ترین مطالب آموزشی، الهام‌بخش و داستان‌های موفقیت ورزشکاران را کشف کنید.';

type BlogHeroProps = {
  searchTerm: string;
  selectedCategory: BlogCategoryItem | null;
  total: number;
  allCount: number;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  title?: string;
};

export default function BlogHero({
  searchTerm,
  selectedCategory,
  total,
  allCount,
  heroTitle,
  heroSubtitle,
  title,
}: BlogHeroProps) {
  const sanitizedTitle = typeof heroTitle === 'string' ? heroTitle.trim() : '';
  const sanitizedSubtitle = typeof heroSubtitle === 'string' ? heroSubtitle.trim() : '';

  const headline = sanitizedTitle.length > 0 ? sanitizedTitle : DEFAULT_HERO_TITLE;
  const baseSubtitle = sanitizedSubtitle.length > 0 ? sanitizedSubtitle : DEFAULT_HERO_SUBTITLE;

  const subtitle = selectedCategory ? `در حال مرور ${selectedCategory.name}` : baseSubtitle;

  return (
    <Box
      sx={{
        position: 'relative',
        borderRadius: 1,
        overflow: 'hidden',
        px: { xs: 1.5, md: 2.5 },
        py: { xs: 2, md: 2.5 },
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        color: 'text.primary',
      }}
    >
      <Stack spacing={{ xs: 1.5, md: 2 }}>
        <Stack spacing={0.75}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1.5 }}>
              مجله {title}
            </Typography>
            <Divider flexItem sx={{ borderColor: 'divider' }} />
          </Stack>
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 21, md: 28 }, fontWeight: 750, lineHeight: 1.35 }}
          >
            {headline}
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: { md: '70%' }, fontSize: 13 }}>
            {subtitle}
          </Typography>
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
        >
          <SearchBox
            onSearchUrl="/blog"
            alwaysShowSearch
            initialQuery={searchTerm}
            preserveQueryParams
            placeholder="دنبال چه محتوایی می‌گردید؟"
            boxSx={{
              maxWidth: { xs: '100%', md: 420 },
              borderRadius: 1,
              border: '1px solid var(--mui-palette-divider)',
              background: 'var(--mui-palette-background-paper)',
            }}
            sx={{
              color: 'text.primary',
              '& input': { color: 'inherit' },
              '& input::placeholder': {
                color: 'var(--mui-palette-text-secondary)',
              },
            }}
          />
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Chip
              label={`${allCount} مقاله`}
              sx={{
                bgcolor: 'action.hover',
                color: 'text.primary',
                fontWeight: 600,
                px: 0.75,
                '& .MuiChip-label': { px: 1 },
              }}
            />
            <Typography variant="body2" color="text.secondary">
              {total === allCount ? 'همه مقالات نمایش داده می‌شوند' : `${total} نتیجه پیدا شد`}
            </Typography>
          </Stack>
        </Stack>
      </Stack>
    </Box>
  );
}
