'use client';

import { JSX } from 'react';
import { Avatar, Box, IconButton, Stack, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import type { AuthUser } from '@/auth';
import { getAvatarSrc, getDisplayName, getInitials } from './helpers';

interface AccountDrawerHeaderProps {
  user: AuthUser;
  onClose: () => void;
}

/** Gradient hero with avatar, name and phone at the top of the drawer. */
export default function AccountDrawerHeader({
  user,
  onClose,
}: AccountDrawerHeaderProps): JSX.Element {
  const displayName = getDisplayName(user);
  const initials = getInitials(user);

  return (
    <Box
      sx={{
        position: 'relative',
        px: 2,
        py: 1.5,
        overflow: 'hidden',
        color: 'var(--mui-palette-secondary-contrastText)',
        background: 'var(--mui-palette-secondary-main)',
      }}
    >
      <IconButton
        onClick={onClose}
        aria-label="بستن"
        sx={{
          position: 'absolute',
          top: 10,
          left: 10,
          width: 44,
          height: 44,
          color: 'inherit',
          bgcolor: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.18)',
          '&:hover': { bgcolor: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.3)' },
        }}
      >
        <CloseRoundedIcon />
      </IconButton>

      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ position: 'relative', zIndex: 1, paddingInlineEnd: 5 }}
      >
        <Avatar
          alt={displayName}
          src={getAvatarSrc(user)}
          sx={{
            width: 52,
            height: 52,
            fontSize: 20,
            fontWeight: 700,
            bgcolor: 'background.paper',
            color: 'text.primary',
            border: '2px solid rgba(var(--mui-palette-common-backgroundChannel) / 0.66)',
            boxShadow: 'none',
          }}
        >
          {initials ?? displayName.charAt(0)}
        </Avatar>
        <Stack spacing={0.1} alignItems="flex-start" minWidth={0}>
          <Typography variant="subtitle1" fontWeight={800} noWrap>
            {displayName}
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.85, direction: 'ltr' }}>
            {user.phone}
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
