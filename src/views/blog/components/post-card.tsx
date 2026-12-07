'use client';

import Link from 'next/link';
import { Box, Card, CardActionArea, Chip, Stack, Typography } from '@mui/material';

import type { BlogPostListItem } from '../data';

const DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
});

function formatDate(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) {
    return null;
  }
  return DATE_FORMATTER.format(parsed);
}

type BlogPostCardProps = {
  post: BlogPostListItem;
  featured?: boolean;
  compact?: boolean;
};

export default function BlogPostCard({
  post,
  featured = false,
  compact = false,
}: BlogPostCardProps) {
  const dateLabel = formatDate(post.publishedAt);
  const primaryCategory = post.categories[0];
  const tagPreview = post.tags.slice(0, 2);

  return (
    <Card
      component="article"
      elevation={0}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        // Same flat card language as the rest of the site: a hairline border on
        // white, no tinted gradient, no hover lift. The old 32/40px radii and the
        // 6px rise read as a different design system next to the product cards
        // this now sits beside on the homepage.
        borderRadius: featured ? 1 : 1,
        overflow: 'hidden',
        position: 'relative',
        border: '1px solid',
        borderColor: 'divider',
        backgroundImage: 'none',
        transition: 'border-color .2s ease',
        '&:hover': {
          borderColor: 'text.primary',
        },
      }}
    >
      <CardActionArea
        LinkComponent={Link}
        href={`/blog/${post.slug}`}
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
        }}
      >
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: compact ? '1.65 / 1' : undefined,
            pt: compact ? 0 : featured ? '45%' : '56%',
          }}
        >
          {post.coverImageUrl ? (
            <Box
              component="img"
              src={post.coverImageUrl}
              alt={post.title}
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transition: 'transform .4s ease',
              }}
            />
          ) : (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(135deg, rgba(var(--mui-palette-primary-mainChannel) / 0.25), rgba(var(--mui-palette-secondary-mainChannel) / 0.35))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.75)',
                fontWeight: 700,
                letterSpacing: 2,
              }}
            >
              GHL
            </Box>
          )}
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, transparent 0%, rgba(var(--mui-palette-common-onBackgroundChannel) / 0.05) 70%, rgba(var(--mui-palette-common-onBackgroundChannel) / 0.4) 100%)',
            }}
          />
          {primaryCategory && (
            <Chip
              label={primaryCategory.name}
              size="small"
              sx={{
                position: 'absolute',
                bottom: 8,
                right: 8,
                px: 0.5,
                color: 'var(--mui-palette-common-white)',
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.85)',
                fontWeight: 600,
              }}
            />
          )}
        </Box>

        <Stack
          spacing={compact ? 0.5 : 1}
          sx={{
            width: '100%',
            flex: 1,
            px: compact ? 1.25 : { xs: 1.5, md: 2 },
            py: compact ? 1.25 : { xs: 1.5, md: 2 },
            alignItems: 'flex-start',
          }}
        >
          <Stack spacing={0.5}>
            {dateLabel && (
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
                {dateLabel}
              </Typography>
            )}
            <Typography
              component="h2"
              variant={featured ? 'h5' : 'h6'}
              sx={{
                fontWeight: 800,
                lineHeight: 1.4,
                color: 'text.primary',
                display: '-webkit-box',
                WebkitLineClamp: featured ? 3 : 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                minHeight: compact ? '2.8em' : undefined,
                fontSize: compact ? { xs: 14, lg: 16 } : undefined,
                overflowWrap: 'anywhere',
              }}
            >
              {post.title}
            </Typography>
          </Stack>

          {!compact && post.excerpt && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{
                display: '-webkit-box',
                WebkitLineClamp: featured ? 4 : 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                minHeight: featured ? 58 : 44,
              }}
            >
              {post.excerpt}
            </Typography>
          )}

          {!compact && tagPreview.length > 0 && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {tagPreview.map((tag) => (
                <Chip
                  key={tag}
                  label={`#${tag}`}
                  size="small"
                  sx={{
                    bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.08)',
                    color: 'var(--mui-palette-primary-main)',
                    fontWeight: 500,
                  }}
                />
              ))}
            </Stack>
          )}
        </Stack>
      </CardActionArea>
    </Card>
  );
}
