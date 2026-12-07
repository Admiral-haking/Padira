'use client';

import {
  Checkbox,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { InventoryComparisonItem } from '../inventory-comparison-types';
import InventoryComparisonTableRow from './InventoryComparisonTableRow';

type Props = {
  items: InventoryComparisonItem[];
  selectedSet: Set<string>;
  selectedVisibleIds: string[];
  allVisibleSelected: boolean;
  syncingIds: string[];
  onToggleVisible: () => void;
  onToggleSelection: (id: string) => void;
  onSync: (id: string) => void;
  onOpenDetails: (item: InventoryComparisonItem) => void;
};

export default function InventoryComparisonTable({
  items,
  selectedSet,
  selectedVisibleIds,
  allVisibleSelected,
  syncingIds,
  onToggleVisible,
  onToggleSelection,
  onSync,
  onOpenDetails,
}: Props) {
  return (
    <TableContainer
      sx={{
        display: { xs: 'none', lg: 'block' },
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        overflowX: 'auto',
      }}
    >
      <Table
        stickyHeader
        sx={{
          minWidth: 1520,
          tableLayout: 'fixed',
          '& .MuiTableCell-root': { verticalAlign: 'top' },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: 56 }}>
              <Checkbox
                checked={allVisibleSelected}
                indeterminate={selectedVisibleIds.length > 0 && !allVisibleSelected}
                onChange={onToggleVisible}
              />
            </TableCell>
            <TableCell sx={{ width: 320 }}>کالا</TableCell>
            <TableCell sx={{ width: 315 }}>سایت: اصلی / رزرو / باقی‌مانده</TableCell>
            <TableCell sx={{ width: 270 }}>دیجی‌کالا</TableCell>
            <TableCell sx={{ width: 270 }}>اسنپ</TableCell>
            <TableCell sx={{ width: 270 }}>باسلام</TableCell>
            <TableCell sx={{ width: 180 }}>وضعیت</TableCell>
            <TableCell align="right" sx={{ width: 145 }}>
              عملیات
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item) => (
            <InventoryComparisonTableRow
              key={item.variantId}
              item={item}
              selected={selectedSet.has(item.variantId)}
              syncing={syncingIds.includes(item.variantId)}
              onToggleSelection={onToggleSelection}
              onSync={onSync}
              onOpenDetails={onOpenDetails}
            />
          ))}
          {!items.length ? (
            <TableRow>
              <TableCell colSpan={8}>
                <Stack alignItems="center" spacing={1} sx={{ py: 5 }}>
                  <Typography variant="subtitle2" fontWeight={900}>
                    نتیجه‌ای برای نمایش وجود ندارد.
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    فیلترها را تغییر دهید یا بعد از همگام‌سازی مارکت‌پلیس‌ها دوباره به‌روزرسانی
                    کنید.
                  </Typography>
                </Stack>
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
