import { SearchRounded } from '@mui/icons-material';
import {
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  type SelectChangeEvent,
} from '@mui/material';

import { serviceLabels } from '../inventory-comparison-helpers';
import { BulkSelectionToolbar } from '@/components/admin/inventory/inventory-primitives';

type FilterOption = { value: string; label: string };

export function buildInventoryComparisonFilterOptions() {
  return {
    status: [
      { value: 'issues', label: 'همه مشکلات' },
      { value: 'mismatch', label: 'فقط اختلاف با سرویس' },
      { value: 'availability', label: 'خطای موجودی سایت' },
      { value: 'reserved', label: 'تماماً رزروشده' },
      { value: 'synced', label: 'هماهنگ‌ها' },
      { value: 'partial', label: 'اتصال ناقص' },
      { value: 'unlinked', label: 'بدون اتصال' },
      { value: 'all', label: 'همه' },
    ] satisfies FilterOption[],
    risk: [
      { value: '', label: 'همه ریسک‌ها' },
      { value: 'critical', label: 'بحرانی' },
      { value: 'warning', label: 'هشدار' },
      { value: 'any', label: 'دارای ریسک' },
      { value: 'ok', label: 'بدون ریسک' },
    ] satisfies FilterOption[],
  };
}

export function InventoryComparisonFilters({
  q,
  service,
  status,
  risk,
  selectedCount,
  resultCount,
  syncing,
  inventorySyncEnabled = true,
  onQueryChange,
  onServiceChange,
  onStatusChange,
  onRiskChange,
  onReset,
  onSync,
}: {
  q: string;
  service: string;
  status: string;
  risk: string;
  selectedCount: number;
  resultCount: number;
  syncing: boolean;
  inventorySyncEnabled?: boolean;
  onQueryChange: (value: string) => void;
  onServiceChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onRiskChange: (value: string) => void;
  onReset: () => void;
  onSync: () => void;
}) {
  const options = buildInventoryComparisonFilterOptions();
  const update = (callback: (value: string) => void) => (event: SelectChangeEvent<string>) => {
    onReset();
    callback(event.target.value);
  };

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        gap={1.5}
      >
        <TextField
          size="small"
          value={q}
          onChange={(event) => {
            onReset();
            onQueryChange(event.target.value);
          }}
          placeholder="جست‌وجو: عنوان، slug، SKU، بارکد..."
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1 }}
        />
        <FormControl size="small" sx={{ minWidth: { xs: '100%', md: 190 } }}>
          <InputLabel>سرویس</InputLabel>
          <Select value={service} label="سرویس" onChange={update(onServiceChange)}>
            <MenuItem value="">همه سرویس‌ها</MenuItem>
            {Object.entries(serviceLabels).map(([key, meta]) => (
              <MenuItem key={key} value={key}>
                {meta.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: { xs: '100%', md: 190 } }}>
          <InputLabel>وضعیت</InputLabel>
          <Select value={status} label="وضعیت" onChange={update(onStatusChange)}>
            {options.status.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: { xs: '100%', md: 175 } }}>
          <InputLabel>ریسک</InputLabel>
          <Select value={risk} label="ریسک" onChange={update(onRiskChange)}>
            {options.risk.map((option) => (
              <MenuItem key={option.value || 'all-risk'} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <BulkSelectionToolbar
          selectedCount={selectedCount}
          resultCount={resultCount}
          syncing={syncing}
          disabled={!inventorySyncEnabled}
          onSync={onSync}
        />
      </Stack>
    </Paper>
  );
}
