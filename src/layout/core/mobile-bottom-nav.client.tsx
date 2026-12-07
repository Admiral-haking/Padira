'use client';

import { Box, Stack, Typography } from '@mui/material';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import CartButton from '../components/cart-button';
import MegaMenuMobile from '../components/mega-menu-mobile';
import UserButton from '../components/user-button';
import { SHELL_HEADER_Z_INDEX, shellSurfaceSx } from '@/theme/shell-tokens';

const itemSx = {
  flex: '1 1 0%',
  minWidth: 0,
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 0,
  color: 'text.primary',
  textDecoration: 'none',
  minHeight: 44,
  '&:focus-visible': {
    outline: '2px solid',
    outlineColor: 'secondary.main',
    outlineOffset: -2,
  },
  borderRadius: 1,
  transition: 'background-color .15s ease, color .15s ease',
  '&:active': { bgcolor: 'action.selected' },
  '& .MuiIconButton-root': { width: 44, height: 44, p: 0 },
  '& .MuiButton-root': { minWidth: 44, width: 44, height: 44, p: 0, fontSize: 0 },
  '& .MuiAvatar-root': { width: 28, height: 28 },
} as const;

function Label({ children }: { children: React.ReactNode }) {
  return (
    <Typography sx={{ fontSize: 10.5, fontWeight: 650, lineHeight: 1 }}>{children}</Typography>
  );
}

function activeSx(active: boolean) {
  return active
    ? {
        bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.1)',
        color: 'secondary.main',
        '& .MuiSvgIcon-root, & button, & .MuiIconButton-root': { color: 'secondary.main' },
      }
    : undefined;
}

export default function MobileBottomNavClient({ categories }: { categories: CategoryDocument[] }) {
  const pathname = usePathname() || '/';

  return (
    <Stack
      component="nav"
      aria-label="ناوبری موبایل"
      direction="row"
      sx={{
        display: { xs: 'flex', lg: 'none' },
        position: 'fixed',
        insetInline: 0,
        bottom: 0,
        zIndex: SHELL_HEADER_Z_INDEX,
        height: 'calc(56px + env(safe-area-inset-bottom))',
        minHeight: 'calc(56px + env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        px: 0.75,
        pt: '5px',
        pb: 'calc(5px + env(safe-area-inset-bottom))',
        ...shellSurfaceSx,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box
        component={Link}
        href="/"
        aria-current={pathname === '/' ? 'page' : undefined}
        sx={{ ...itemSx, ...activeSx(pathname === '/') }}
      >
        <HomeOutlinedIcon sx={{ fontSize: 23 }} />
        <Label>خانه</Label>
      </Box>
      <Box
        component="div"
        aria-current={pathname.startsWith('/store') ? 'page' : undefined}
        sx={{ ...itemSx, ...activeSx(pathname.startsWith('/store')) }}
      >
        <MegaMenuMobile categories={categories} />
        <Label>دسته‌بندی</Label>
      </Box>
      <Box
        component="div"
        aria-current={pathname.startsWith('/cart') ? 'page' : undefined}
        sx={{ ...itemSx, ...activeSx(pathname.startsWith('/cart')) }}
      >
        <CartButton />
        <Label>سبد خرید</Label>
      </Box>
      <Box
        component={Link}
        href="/wishlist"
        aria-current={pathname.startsWith('/wishlist') ? 'page' : undefined}
        sx={{ ...itemSx, ...activeSx(pathname.startsWith('/wishlist')) }}
      >
        <FavoriteBorderRoundedIcon sx={{ fontSize: 23 }} />
        <Label>علاقه‌مندی‌ها</Label>
      </Box>
      <Box
        sx={{
          ...itemSx,
          ...activeSx(pathname.startsWith('/auth') || pathname.startsWith('/orders')),
        }}
        aria-current={
          pathname.startsWith('/auth') || pathname.startsWith('/orders') ? 'page' : undefined
        }
      >
        <UserButton compact />
        <Label>حساب من</Label>
      </Box>
    </Stack>
  );
}
