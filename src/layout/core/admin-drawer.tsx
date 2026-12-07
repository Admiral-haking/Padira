'use client';

import { Box, Drawer, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import MenuOpenRounded from '@mui/icons-material/MenuOpenRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { useEffect, useState } from 'react';
import AdminMenu from '../components/admin-menu';

export default function AdminDrawer() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((last) => !last);
    const buttons = ['menu-admin-button', 'menu-admin-button-xs']
      .map((id) => window.document.getElementById(id))
      .filter((button): button is HTMLElement => Boolean(button));
    buttons.forEach((button) => button.addEventListener('click', toggle));
    return () => buttons.forEach((button) => button.removeEventListener('click', toggle));
  }, []);
  return (
    <Drawer
      id="admin-navigation-drawer"
      open={open}
      onClose={() => setOpen(false)}
      ModalProps={{ keepMounted: true }}
      PaperProps={{ 'aria-label': 'منوی مدیریت' }}
    >
      <Box
        sx={{
          maxHeight: '100vh',
          overflowY: 'auto',
          width: collapsed ? 76 : 'min(400px, calc(100vw - 24px))',
          minWidth: 0,
          height: '100%',
          p: { xs: 1.5, sm: 2 },
          bgcolor: 'background.paper',
          pt: 10,
          pb: 2,
          '& .MuiList-root': { pb: 3 },
        }}
      >
        <AdminMenu collapsed={collapsed} />
      </Box>

      <Stack
        direction="row"
        alignItems="center"
        gap={2}
        justifyContent="space-between"
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          left: 0,
          p: 2,
          bgcolor: 'background.paper',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        {!collapsed ? (
          <Typography fontWeight="bold" variant="subtitle1">
            منوی مدیریت
          </Typography>
        ) : null}

        <Stack direction="row" spacing={0.5}>
          <Tooltip title={collapsed ? 'نمایش منوی کامل' : 'حالت فشرده'}>
            <IconButton
              aria-label={collapsed ? 'نمایش منوی کامل' : 'حالت فشرده'}
              onClick={() => setCollapsed((value) => !value)}
            >
              <MenuOpenRounded />
            </IconButton>
          </Tooltip>
          <IconButton aria-label="بستن منو" onClick={() => setOpen(false)}>
            <CloseRounded />
          </IconButton>
        </Stack>
      </Stack>
    </Drawer>
  );
}
