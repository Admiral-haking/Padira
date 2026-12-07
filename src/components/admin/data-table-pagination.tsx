'use client';

import { Box, Pagination, Stack, Typography } from '@mui/material';

export function DataTablePagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, pageSize)));
  if (pages <= 1) return null;
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems="center"
      justifyContent="center"
      gap={1.25}
      sx={{ py: 0.5 }}
    >
      <Typography variant="caption" color="text.secondary">
        {total.toLocaleString('fa-IR')} نتیجه
      </Typography>
      <Box component="nav" aria-label="صفحه‌بندی جدول">
        <Pagination
          page={Math.min(Math.max(1, page), pages)}
          count={pages}
          onChange={(_, nextPage) => onPageChange(nextPage)}
          size="small"
          siblingCount={1}
          boundaryCount={1}
        />
      </Box>
    </Stack>
  );
}
