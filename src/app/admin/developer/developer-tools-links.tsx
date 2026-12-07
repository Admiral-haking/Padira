'use client';

import Link from 'next/link';
import { Alert, Box, Button, Divider, Paper, Stack, Typography } from '@mui/material';
import LaunchRounded from '@mui/icons-material/LaunchRounded';
import type { developerProtectedPages } from '@/lib/developer-access';

export function DeveloperToolsLinks({ pages }: { pages: typeof developerProtectedPages }) {
  return (
    <Stack spacing={2}>
      <Alert severity="info">
        صفحه های زیر از منوی عمومی ادمین حذف شده اند و فقط از این بخش باز می شوند.
      </Alert>
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        <Stack divider={<Divider />}>
          {pages.map((page) => (
            <Stack
              key={page.href}
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
              spacing={1.5}
              sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography fontWeight={700}>{page.title}</Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  dir="ltr"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {page.href}
                </Typography>
              </Box>
              <Button
                LinkComponent={Link}
                href={page.href}
                variant="outlined"
                startIcon={<LaunchRounded />}
                sx={{ alignSelf: { xs: 'stretch', sm: 'center' }, flexShrink: 0 }}
              >
                نمایش
              </Button>
            </Stack>
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}
