import { Box, Chip, Container, Stack, Typography } from '@mui/material';

type BlogPostHeroProps = {
  title: string;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  categories: Array<{ id: string; name: string }>;
  publishedLabel: string | null;
  updatedLabel: string | null;
  readingMinutes: number;
};

export default function BlogPostHero({
  title,
  excerpt,
  coverImageUrl,
  categories,
  publishedLabel,
  updatedLabel,
  readingMinutes,
}: BlogPostHeroProps) {
  return (
    <Box
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: { xs: 0, md: 1.5 },
        mx: { xs: '-12px', md: 0 },
        background: coverImageUrl
          ? 'linear-gradient(135deg, rgba(var(--mui-palette-primary-mainChannel) / 0.87), rgba(var(--mui-palette-secondary-mainChannel) / 0.8))'
          : 'var(--mui-palette-background-paper)',
        color: 'var(--mui-palette-common-white)',
      }}
    >
      {coverImageUrl ? (
        <Box
          component="img"
          src={coverImageUrl}
          alt={title}
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.55,
          }}
        />
      ) : null}
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(var(--mui-palette-common-onBackgroundChannel) / 0.65) 0%, rgba(var(--mui-palette-common-onBackgroundChannel) / 0.94) 75%, rgba(var(--mui-palette-common-onBackgroundChannel) / 1) 100%)',
        }}
      />

      <Container maxWidth="md" sx={{ position: 'relative', zIndex: 1, py: { xs: 3, md: 4 } }}>
        <Stack spacing={1.25}>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
            {categories.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                sx={{
                  bgcolor: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.12)',
                  color: 'inherit',
                  fontWeight: 600,
                  px: 0.5,
                }}
              />
            ))}
          </Stack>
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 24, md: 34 }, fontWeight: 800, lineHeight: 1.3 }}
          >
            {title}
          </Typography>
          {excerpt ? (
            <Typography sx={{ opacity: 0.85, maxWidth: { md: '85%' }, fontSize: 13.5 }}>
              {excerpt}
            </Typography>
          ) : null}
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={{ xs: 0.35, md: 1.5 }}
            sx={{ opacity: 0.85 }}
          >
            {publishedLabel ? (
              <Typography variant="body2">تاریخ انتشار: {publishedLabel}</Typography>
            ) : null}
            {updatedLabel ? (
              <Typography variant="body2">آخرین به‌روزرسانی: {updatedLabel}</Typography>
            ) : null}
            <Typography variant="body2">زمان مطالعه تقریبی: {readingMinutes} دقیقه</Typography>
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
