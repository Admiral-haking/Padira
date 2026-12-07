'use client';

import Link from 'next/link';
import { Alert, Box, Button, Chip, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import { ArrowBackRounded, FunctionsRounded, WarningAmberRounded } from '@mui/icons-material';

import { INVENTORY_GLOSSARY, type GlossaryTerm } from './inventory-glossary-data';

function GlossaryCard({ item }: { item: GlossaryTerm }) {
  return (
    <Paper
      elevation={0}
      sx={{
        height: '100%',
        p: 2,
        borderRadius: 2,
        border: 1,
        borderColor: 'divider',
      }}
    >
      <Stack spacing={1}>
        <Typography variant="subtitle1" fontWeight={950}>
          {item.term}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.9 }}>
          {item.short}
        </Typography>
        <Typography variant="body2" sx={{ lineHeight: 2 }}>
          {item.detail}
        </Typography>
        {item.formula ? (
          <Stack
            direction="row"
            spacing={0.75}
            alignItems="center"
            sx={{
              px: 1.25,
              py: 0.85,
              borderRadius: 1.5,
              bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.09)',
              border: '1px solid rgba(var(--mui-palette-info-mainChannel) / 0.22)',
            }}
          >
            <FunctionsRounded sx={{ fontSize: 18, color: 'info.main' }} />
            <Typography variant="body2" fontWeight={800}>
              {item.formula}
            </Typography>
          </Stack>
        ) : null}
        {item.pitfall ? (
          <Stack
            direction="row"
            spacing={0.75}
            sx={{
              px: 1.25,
              py: 0.85,
              borderRadius: 1.5,
              bgcolor: 'rgba(var(--mui-palette-warning-mainChannel) / 0.09)',
            }}
          >
            <WarningAmberRounded sx={{ fontSize: 18, color: 'warning.main', mt: 0.2 }} />
            <Typography variant="caption" sx={{ lineHeight: 1.9 }}>
              {item.pitfall}
            </Typography>
          </Stack>
        ) : null}
      </Stack>
    </Paper>
  );
}

export default function InventoryGlossaryView() {
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3.5 },
            borderRadius: 3,
            color: 'common.white',
            background:
              'linear-gradient(135deg, var(--mui-palette-info-dark) 0%, var(--mui-palette-grey-900) 100%)',
          }}
        >
          <Stack spacing={1.25}>
            <Chip
              label="مفاهیم موجودی"
              sx={{
                alignSelf: 'flex-start',
                color: 'var(--mui-palette-grey-900)',
                bgcolor: 'common.white',
              }}
            />
            <Typography variant="h4" fontWeight={950}>
              موجودی در این سیستم چطور شمرده می‌شود؟
            </Typography>
            <Typography variant="body1" sx={{ maxWidth: 820, opacity: 0.86, lineHeight: 1.9 }}>
              اعدادی که در صفحه‌های ریسک موجودی، مقایسه موجودی و تاریخچه می‌بینید هرکدام معنی دقیق
              خودشان را دارند. این صفحه همان تعریف‌هایی است که tooltipهای پنل هم از آن استفاده
              می‌کنند.
            </Typography>
          </Stack>
        </Paper>

        <Alert severity="info" sx={{ borderRadius: 2 }}>
          قاعده‌ای که همه‌چیز از آن می‌آید: <strong>قابل فروش = موجودی اصلی − مجموع رزروها</strong>.
          هر جا این تساوی برقرار نباشد، یک خطای واقعی وجود دارد و آن ردیف نباید تا اصلاح، sync شود.
        </Alert>

        <Grid container spacing={1.5}>
          {INVENTORY_GLOSSARY.map((item) => (
            <Grid key={item.term} size={{ xs: 12, md: 6 }}>
              <GlossaryCard item={item} />
            </Grid>
          ))}
        </Grid>

        <Box>
          <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap>
            <Button variant="outlined" component={Link} href="/admin/inventory-risk">
              ریسک موجودی
            </Button>
            <Button variant="outlined" component={Link} href="/admin/inventory-comparison">
              مقایسه موجودی
            </Button>
            <Button component={Link} href="/admin/help" startIcon={<ArrowBackRounded />}>
              برگشت به آموزش پنل
            </Button>
          </Stack>
        </Box>
      </Stack>
    </Container>
  );
}
