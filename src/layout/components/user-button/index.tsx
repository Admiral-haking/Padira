'use client';

import dynamic from 'next/dynamic';
import { JSX, useState } from 'react';
import { Avatar, Box, Button, CircularProgress } from '@mui/material';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import { useAuth, useLoginDialog } from '@/auth';
import UserAvatarButton from './user-avatar-button';

const AccountDrawer = dynamic(() => import('./account-drawer'), {
  ssr: false,
  loading: () => null,
});

/** Header entry point: shows a loader, login button, or the user avatar + drawer. */
export default function UserButton({ compact = false }: { compact?: boolean } = {}): JSX.Element {
  const { user, status, setUser, logout } = useAuth();
  const { openLogin } = useLoginDialog();
  const [open, setOpen] = useState(false);

  if (status === 'loading' || status === 'idle') {
    if (compact) {
      return (
        <Box sx={{ display: 'grid', placeItems: 'center', width: 28, height: 28 }}>
          <CircularProgress size={18} />
        </Box>
      );
    }
    return (
      <Avatar sx={{ bgcolor: 'background.paper', color: 'text.primary' }}>
        <CircularProgress size={20} />
      </Avatar>
    );
  }

  if (!user) {
    if (compact) {
      return (
        <Box
          component="button"
          type="button"
          aria-label="ورود یا ثبت‌نام"
          onClick={() => openLogin()}
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 28,
            height: 28,
            p: 0,
            border: 0,
            bgcolor: 'transparent',
            color: 'text.primary',
            cursor: 'pointer',
          }}
        >
          <PersonOutlineRoundedIcon sx={{ fontSize: 23 }} />
        </Box>
      );
    }

    return (
      <Button
        onClick={() => openLogin()}
        variant="contained"
        color="secondary"
        size="small"
        startIcon={<PersonOutlineRoundedIcon sx={{ fontSize: 20 }} />}
        sx={{
          height: 48,
          minWidth: 130,
          px: 2.5,
          border: 0,
          borderRadius: 999,
          color: 'secondary.contrastText',
          fontSize: 14,
          fontWeight: 700,
          whiteSpace: 'nowrap',
          bgcolor: 'secondary.main',
          boxShadow: 'none',
          '&:hover': {
            bgcolor: 'secondary.dark',
            boxShadow: 'none',
          },
          '& .MuiButton-startIcon': { m: 0, me: 0.75 },
        }}
      >
        ورود | ثبت‌نام
      </Button>
    );
  }

  return (
    <>
      <UserAvatarButton user={user} open={open} onClick={() => setOpen(true)} />
      {open ? (
        <AccountDrawer
          user={user}
          open={open}
          onClose={() => setOpen(false)}
          onUserUpdate={setUser}
          onLogout={async () => {
            setOpen(false);
            await logout();
          }}
        />
      ) : null}
    </>
  );
}
