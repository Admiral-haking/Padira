'use client';

import { JSX } from 'react';
import Link from 'next/link';
import { Box, Button, Drawer, Stack } from '@mui/material';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import type { AuthUser } from '@/auth';
import ProfileForm from '../profile-form';
import AccountDrawerHeader from './account-drawer-header';
import { hasElevatedRole } from './helpers';

interface AccountDrawerProps {
  user: AuthUser;
  open: boolean;
  onClose: () => void;
  onUserUpdate: (user: AuthUser) => void;
  onLogout: () => void;
}

const actionButtonSx = {
  borderRadius: 1,
  minHeight: 42,
  py: 0.75,
  fontWeight: 700,
  boxShadow: 'none',
} as const;

/** Right-anchored account drawer: hero header, profile form and actions. */
export default function AccountDrawer({
  user,
  open,
  onClose,
  onUserUpdate,
  onLogout,
}: AccountDrawerProps): JSX.Element {
  return (
    <Drawer
      id="account-navigation-drawer"
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        // Frosted backdrop so the page reads as pushed back rather than simply
        // dimmed — the panel floats above it instead of being welded to the edge.
        backdrop: {
          sx: {
            bgcolor: 'rgba(16, 16, 16, 0.32)',
          },
        },
        paper: {
          sx: {
            // Detached from the window edges. A full-height drawer flush to the
            // right edge read as part of the page furniture; insetting it and
            // rounding every corner makes it a floating panel.
            m: { xs: 0, sm: 1 },
            height: { xs: '100%', sm: 'calc(100% - 16px)' },
            maxHeight: { xs: '100%', sm: 'calc(100% - 16px)' },
            borderRadius: { xs: 0, sm: 2 },
            border: '1px solid',
            borderColor: 'divider',
            overflow: 'hidden',
            boxShadow: '0 12px 36px rgba(16, 16, 16, 0.16)',
            // MUI pins drawer papers to the anchored edge; without this the inset
            // margin is applied but the panel still stretches the full height.
            top: 'auto',
            bottom: 'auto',
          },
        },
      }}
    >
      <Box
        sx={{
          width: { xs: 300, sm: 350 },
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'background.paper',
        }}
        role="presentation"
      >
        <AccountDrawerHeader user={user} onClose={onClose} />

        <Box sx={{ flex: 1, overflowY: 'auto', p: 1.5 }}>
          <Stack spacing={0.75} onClick={onClose}>
            <Button
              component={Link}
              href="/orders"
              variant="contained"
              fullWidth
              startIcon={<ReceiptLongRoundedIcon />}
              sx={actionButtonSx}
            >
              سفارش‌ها
            </Button>
            <Button
              component={Link}
              href="/wishlist"
              variant="outlined"
              fullWidth
              startIcon={<FavoriteBorderRoundedIcon />}
              sx={actionButtonSx}
            >
              علاقه‌مندی‌ها
            </Button>
            {hasElevatedRole(user) ? (
              <Button
                component="a"
                href="/admin"
                variant="outlined"
                fullWidth
                startIcon={<AdminPanelSettingsRoundedIcon />}
                sx={actionButtonSx}
              >
                پنل مدیریت
              </Button>
            ) : null}

            <Button
              onClick={onLogout}
              variant="text"
              color="error"
              fullWidth
              startIcon={<LogoutRoundedIcon />}
              sx={actionButtonSx}
            >
              خروج از حساب
            </Button>
          </Stack>

          <Box sx={{ mt: 1.25 }}>
            <ProfileForm user={user} onSuccess={onUserUpdate} />
          </Box>
        </Box>
      </Box>
    </Drawer>
  );
}
