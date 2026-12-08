import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { PRICEABLE_SITES } from '@/catalog/site-labels';

import { BulkPlatformTargetCards } from './bulk-platform-target-cards';
import type {
  BoothOptions,
  MarketplaceService,
  VendorTargets,
} from './bulk-vendor-targets-selector';

type BulkEditTargetsPanelProps = {
  siteTargets: string[];
  platformTargets: string[];
  vendorTargets?: VendorTargets;
  boothOptions?: BoothOptions;
  busy: boolean;
  onToggleSite: (site: string) => void;
  onTogglePlatform: (target: string, checked: boolean) => void;
  onVendorChange?: (service: MarketplaceService, vendors: string[]) => void;
};

export function BulkEditTargetsPanel({
  siteTargets,
  platformTargets,
  busy,
  onToggleSite,
  onTogglePlatform,
}: BulkEditTargetsPanelProps) {
  const siteSelected = platformTargets.includes('site');

  return (
    <section className="space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">مقصد اعمال</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            ویرایش گروهی فقط روی دفتر محصولات و فروشگاه‌های سایت پادیرا انجام می‌شود.
          </p>
        </div>
        <Badge variant={siteSelected ? 'default' : 'outline'}>
          {siteSelected ? 'سایت انتخاب شده' : 'بدون مقصد'}
        </Badge>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {PRICEABLE_SITES.map(({ key, label }) => {
          const id = `bulk-edit-site-${key}`;
          return (
            <div key={key} className="flex items-center gap-2 rounded-md border bg-background p-2">
              <Checkbox
                id={id}
                checked={siteTargets.includes(key)}
                onChange={() => onToggleSite(key)}
                disabled={busy}
              />
              <Label htmlFor={id}>{label}</Label>
            </div>
          );
        })}
      </div>

      <BulkPlatformTargetCards targets={platformTargets} busy={busy} onToggle={onTogglePlatform} />
      <p className="text-xs leading-6 text-muted-foreground">
        قیمت، تخفیف، موجودی و وضعیت فقط در سایت ثبت می‌شود؛ اطلاعات سامانه‌های خارجی در این نسخه
        تغییری نمی‌کند.
      </p>
    </section>
  );
}
