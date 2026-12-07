import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import Link from 'next/link';

const actions = [
  { href: '/admin/orders', label: 'سفارش‌ها' },
  { href: '/admin/catalog/variants', label: 'موجودی و تنوع‌ها' },
  { href: '/admin/inventory-comparison', label: 'مقایسه مارکت‌پلیس‌ها' },
  { href: '/admin/marketplace-health', label: 'سلامت اتصال‌ها' },
] as const;

export default function QuickActionsPanel() {
  return (
    <Paper
      elevation={0}
      sx={{
        mb: 3,
        p: { xs: 1.25, md: 1.5 },
        borderRadius: 2.5,
        border: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        alignItems={{ xs: 'stretch', sm: 'center' }}
      >
        <Typography variant="body2" fontWeight={850} sx={{ px: 0.5, whiteSpace: 'nowrap' }}>
          اقدام سریع
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {actions.map((action) => (
            <Button
              key={action.href}
              component={Link}
              href={action.href}
              size="small"
              variant="outlined"
            >
              {action.label}
            </Button>
          ))}
        </Box>
      </Stack>
    </Paper>
  );
}
