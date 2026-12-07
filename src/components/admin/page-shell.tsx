'use client';

import { Box, Container, Stack, Typography, IconButton, Tooltip } from '@mui/material';
import { HelpOutlineRounded } from '@mui/icons-material';
import type { ReactNode } from 'react';

import {
  ADMIN_GAP,
  ADMIN_PAGE_BLOCK_PADDING,
  ADMIN_PAGE_PADDING,
  adminCardPadding,
  adminCardSx,
} from './admin-tokens';

/**
 * The frame every admin list page sits in.
 *
 * Before this, the four pages disagreed about their own container: products used
 * `maxWidth="xl"` nested inside a page-level `maxWidth="lg"` (so the inner
 * container was the one that actually clamped, and the outer one just added
 * padding), orders used `lg` with `py: 0` outside and `py: {xs:3,md:4}` inside,
 * tracking used `lg` with `my: 4`. Same product, four different content widths
 * and three different top margins.
 */

export interface AdminPageProps {
  children: ReactNode;
  maxWidth?: 'lg' | 'xl' | false;
}

export function AdminPage({ children, maxWidth = 'xl' }: AdminPageProps) {
  return (
    <Container
      maxWidth={maxWidth}
      sx={{
        px: maxWidth === false ? { xs: 1, sm: 1.25, md: 1.5 } : ADMIN_PAGE_PADDING,
        py: ADMIN_PAGE_BLOCK_PADDING,
      }}
      disableGutters
    >
      <Stack sx={{ gap: ADMIN_GAP, minWidth: 0 }}>{children}</Stack>
    </Container>
  );
}

export interface AdminPageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Leading glyph. Kept to 24px — the tracking page had a raw 48px inline SVG. */
  icon?: ReactNode;
  /** Primary/secondary buttons. Wrap to their own row below `sm`. */
  actions?: ReactNode;
  /** Opens the contextual floating tour for this page. */
  helpLabel?: string;
}

export function AdminPageHeader({
  title,
  subtitle,
  icon,
  actions,
  helpLabel,
}: AdminPageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      justifyContent="space-between"
      sx={{ gap: 1.5, minWidth: 0 }}
    >
      <Stack direction="row" alignItems="center" sx={{ gap: 1.25, minWidth: 0 }}>
        {icon ? (
          <Box
            aria-hidden
            sx={{
              display: 'flex',
              flexShrink: 0,
              width: 40,
              height: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 1,
              color: 'text.primary',
              bgcolor: 'rgba(var(--mui-palette-text-primaryChannel) / 0.06)',
              '& > svg': { width: 22, height: 22 },
            }}
          >
            {icon}
          </Box>
        ) : null}
        <Stack sx={{ minWidth: 0 }}>
          <Typography
            component="h1"
            sx={{
              fontWeight: 800,
              lineHeight: 1.35,
              fontSize: { xs: '1.15rem', sm: '1.3rem', md: '1.45rem' },
            }}
          >
            {title}
          </Typography>
          {subtitle ? (
            <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
              {subtitle}
            </Typography>
          ) : null}
        </Stack>
        <Tooltip title={helpLabel || `راهنمای ${title}`}>
          <IconButton
            size="small"
            aria-label={helpLabel || `راهنمای ${title}`}
            onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
            sx={{ flexShrink: 0 }}
          >
            <HelpOutlineRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Stack>
      {actions ? (
        <Stack
          direction="row"
          alignItems="center"
          flexWrap="wrap"
          sx={{ gap: 1, flexShrink: 0, justifyContent: { xs: 'stretch', sm: 'flex-end' } }}
        >
          {actions}
        </Stack>
      ) : null}
    </Stack>
  );
}

export interface AdminCardProps {
  children: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Drops the inner padding — for cards whose child is a full-bleed list. */
  disablePadding?: boolean;
  tone?: 'default' | 'warning';
}

export function AdminCard({
  children,
  title,
  description,
  actions,
  disablePadding = false,
  tone = 'default',
}: AdminCardProps) {
  const warned = tone === 'warning';
  return (
    <Box
      sx={{
        ...adminCardSx,
        minWidth: 0,
        overflow: 'hidden',
        ...(warned
          ? {
              borderColor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.4)',
              bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.06)',
            }
          : null),
      }}
    >
      {title || actions ? (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          sx={{
            gap: 1,
            px: adminCardPadding,
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" sx={{ minWidth: 0, gap: 0.5 }}>
              {title ? (
                <>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                    {title}
                  </Typography>
                  <Tooltip title={`راهنمای ${typeof title === 'string' ? title : 'این بخش'}`}>
                    <IconButton
                      size="small"
                      aria-label={`راهنمای ${typeof title === 'string' ? title : 'این بخش'}`}
                      onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
                    >
                      <HelpOutlineRounded sx={{ fontSize: 17 }} />
                    </IconButton>
                  </Tooltip>
                </>
              ) : null}
            </Stack>
            {description ? (
              <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                {description}
              </Typography>
            ) : null}
          </Stack>
          {actions ? (
            <Stack direction="row" flexWrap="wrap" sx={{ gap: 1, flexShrink: 0 }}>
              {actions}
            </Stack>
          ) : null}
        </Stack>
      ) : null}
      <Box sx={disablePadding ? { minWidth: 0 } : { p: adminCardPadding, minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
}

export interface AdminEmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

export function AdminEmptyState({ title, description, icon, action }: AdminEmptyStateProps) {
  return (
    <Stack
      alignItems="center"
      sx={{ gap: 1, px: 2, py: { xs: 4, md: 6 }, textAlign: 'center', minWidth: 0 }}
    >
      {icon ? (
        <Box aria-hidden sx={{ color: 'text.disabled', display: 'flex', fontSize: 40 }}>
          {icon}
        </Box>
      ) : null}
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      {description ? (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420, lineHeight: 1.8 }}>
          {description}
        </Typography>
      ) : null}
      {action ? <Box sx={{ mt: 1 }}>{action}</Box> : null}
    </Stack>
  );
}
