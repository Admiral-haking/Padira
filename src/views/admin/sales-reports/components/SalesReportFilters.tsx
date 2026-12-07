import {
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Chip,
} from '@mui/material';
import type { RangePreset, ReportMode, SalesReportResponse } from '../sales-report.types';
import { rangeLabels } from '../sales-report.utils';

export default function ReportFilters({
  range,
  from,
  to,
  mode,
  platformFilter,
  platformSummary,
  onRangeChange,
  onFromChange,
  onToChange,
  onModeChange,
  onPlatformChange,
}: {
  range: RangePreset;
  from: string;
  to: string;
  mode: ReportMode;
  platformFilter: string;
  platformSummary: SalesReportResponse['platformSummary'];
  onRangeChange: (value: RangePreset) => void;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onModeChange: (value: ReportMode) => void;
  onPlatformChange: (value: string) => void;
}) {
  return (
    <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
      <Stack direction={{ xs: 'column', lg: 'row' }} gap={1.5} alignItems={{ lg: 'center' }}>
        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 190 } }}>
          <InputLabel>بازه گزارش</InputLabel>
          <Select
            label="بازه گزارش"
            value={range}
            onChange={(event) => onRangeChange(event.target.value as RangePreset)}
          >
            {Object.entries(rangeLabels).map(([key, label]) => (
              <MenuItem key={key} value={key}>
                {label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          size="small"
          type="date"
          label="از تاریخ"
          value={from}
          onChange={(event) => onFromChange(event.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: { xs: '100%', sm: 160 } }}
        />
        <TextField
          size="small"
          type="date"
          label="تا تاریخ"
          value={to}
          onChange={(event) => onToChange(event.target.value)}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: { xs: '100%', sm: 160 } }}
        />
        <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 220 } }}>
          <InputLabel>پلتفرم / غرفه</InputLabel>
          <Select
            label="پلتفرم / غرفه"
            value={platformFilter}
            onChange={(event) => onPlatformChange(event.target.value)}
          >
            <MenuItem value="all">تجمیع همه پلتفرم‌ها</MenuItem>
            {platformSummary.map((row) => (
              <MenuItem
                key={`${row.platform}:${row.vendorId}`}
                value={`${row.platform}:${row.vendorId}`}
              >
                {row.platformLabel} - {row.vendorLabel}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ flex: 1 }}>
          {[
            ['all', 'همه'],
            ['sold', 'فروش داشته'],
            ['no_sale', 'بدون فروش'],
            ['low', 'کم‌فروش'],
            ['stockout', 'فروش‌دار بدون موجودی'],
            ['reorder', 'نیازمند تامین'],
          ].map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              color={mode === key ? 'primary' : 'default'}
              variant={mode === key ? 'filled' : 'outlined'}
              onClick={() => onModeChange(key as ReportMode)}
              sx={{ borderRadius: 1 }}
            />
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
}
