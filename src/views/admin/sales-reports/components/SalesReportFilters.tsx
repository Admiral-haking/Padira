import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { RangePreset, ReportMode, SalesReportResponse } from '../sales-report.types';
import { rangeLabels } from '../sales-report.utils';

const modeOptions: Array<{ key: ReportMode; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'sold', label: 'فروش داشته' },
  { key: 'no_sale', label: 'بدون فروش' },
  { key: 'low', label: 'کم‌فروش' },
  { key: 'stockout', label: 'فروش‌دار بدون موجودی' },
  { key: 'reorder', label: 'نیازمند تامین' },
];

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
  const selectedPlatform = platformSummary.find(
    (row) => `${row.platform}:${row.vendorId}` === platformFilter,
  );

  return (
    <Card className="gap-4 border p-4 shadow-none">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground" htmlFor="sales-range">
            بازه گزارش
          </label>
          <Select
            value={range}
            onValueChange={(value) => onRangeChange(value as RangePreset)}
            className="w-full"
          >
            <SelectTrigger id="sales-range" aria-label="بازه گزارش" className="h-10">
              <SelectValue placeholder="بازه گزارش">{rangeLabels[range]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {Object.entries(rangeLabels).map(([key, label]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground">
          از تاریخ
          <Input
            type="date"
            value={from}
            onChange={(event) => onFromChange(event.target.value)}
            aria-label="از تاریخ"
            className="h-10"
          />
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground">
          تا تاریخ
          <Input
            type="date"
            value={to}
            onChange={(event) => onToChange(event.target.value)}
            aria-label="تا تاریخ"
            className="h-10"
          />
        </label>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground" htmlFor="sales-platform">
            پلتفرم / غرفه
          </label>
          <Select value={platformFilter} onValueChange={onPlatformChange} className="w-full">
            <SelectTrigger id="sales-platform" aria-label="پلتفرم / غرفه" className="h-10">
              <SelectValue placeholder="پلتفرم / غرفه">
                {platformFilter === 'all'
                  ? 'تجمیع همه پلتفرم‌ها'
                  : selectedPlatform
                    ? `${selectedPlatform.platformLabel} - ${selectedPlatform.vendorLabel}`
                    : 'پلتفرم انتخاب‌شده'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">تجمیع همه پلتفرم‌ها</SelectItem>
              {platformSummary.map((row) => (
                <SelectItem
                  key={`${row.platform}:${row.vendorId}`}
                  value={`${row.platform}:${row.vendorId}`}
                >
                  {row.platformLabel} - {row.vendorLabel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر وضعیت فروش">
        {modeOptions.map(({ key, label }) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={mode === key ? 'default' : 'outline'}
            aria-pressed={mode === key}
            onClick={() => onModeChange(key)}
          >
            {label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
