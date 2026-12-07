'use client';

import { JSX } from 'react';
import { Avatar, Box, Stack, Typography } from '@mui/material';
import type { AuthUser } from '@/auth';
import { getAvatarSrc, getDisplayName, getInitials } from './helpers';

interface UserAvatarButtonProps {
  user: AuthUser;
  onClick: () => void;
  open?: boolean;
}

/** Polished account trigger that opens the account drawer. */
export default function UserAvatarButton({
  user,
  onClick,
  open = false,
}: UserAvatarButtonProps): JSX.Element {
  const displayName = getDisplayName(user);
  const initials = getInitials(user);

  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      aria-label="حساب کاربری"
      aria-haspopup="dialog"
      aria-controls="account-navigation-drawer"
      aria-expanded={open}
      sx={{
        cursor: 'pointer',
        border: '1px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.28)',
        borderRadius: 1,
        p: '1px',
        display: 'inline-flex',
        alignItems: 'center',
        background: 'var(--mui-palette-background-paper)',
        boxShadow: 'none',
        transition: 'border-color .2s ease',
        '&:hover': {
          borderColor: 'var(--mui-palette-secondary-main)',
        },
        '&:focus-visible': {
          outline: '3px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.28)',
          outlineOffset: 3,
        },
      }}
    >
      <Stack
        direction="row"
        spacing={{ xs: 0, sm: 1 }}
        alignItems="center"
        sx={{
          minHeight: 42,
          px: { xs: 0.38, sm: 0.75, xl: 1.25 },
          py: 0.38,
          borderRadius: 1,
          background: 'var(--mui-palette-background-paper)',
          color: 'text.primary',
          boxShadow: 'none',
        }}
      >
        <Box
          sx={{
            position: 'relative',
            '&::after': {
              content: '""',
              position: 'absolute',
              right: 1,
              bottom: 1,
              width: 9,
              height: 9,
              borderRadius: '50%',
              bgcolor: 'success.main',
              border: '2px solid var(--mui-palette-background-paper)',
            },
          }}
        >
          <Avatar
            alt={displayName}
            sx={{
              width: 35,
              height: 35,
              fontSize: 15,
              fontWeight: 900,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
            }}
            variant="circular"
            src={getAvatarSrc(user)}
          >
            <Typography component="span" sx={{ fontWeight: 900, lineHeight: 1 }}>
              {initials ?? displayName.charAt(0)}
            </Typography>
          </Avatar>
        </Box>

        <Typography
          component="span"
          sx={{
            display: { xs: 'none', xl: 'block' },
            maxWidth: 104,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontSize: 13,
            fontWeight: 900,
          }}
        >
          {displayName}
        </Typography>
      </Stack>
    </Box>
  );
}
