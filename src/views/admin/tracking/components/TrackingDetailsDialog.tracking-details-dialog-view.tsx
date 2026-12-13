'use client';

import { Box, Check, Copy, MapPin, Package, Phone, Truck, UserRound, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { useTrackingDetailsDialogController } from './TrackingDetailsDialog.tracking-details-dialog-controller';

type Model = ReturnType<typeof useTrackingDetailsDialogController>;

type SelectOption = { value: string; label: string };

function DialogSelectField({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label;
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder={label}>{selectedLabel || label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option, index) => (
            <SelectItem key={`${option.value}-${index}`} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function DialogInputField({
  id,
  label,
  value,
  onChange,
  dir,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  dir?: 'ltr' | 'rtl';
  className?: string;
}) {
  return (
    <div className={cn('min-w-0 space-y-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        dir={dir}
      />
    </div>
  );
}

const websiteStatusOptions: SelectOption[] = [
  { value: '', label: 'بدون تغییر' },
  { value: 'pending', label: 'در انتظار پرداخت' },
  { value: 'paid', label: 'پرداخت شده' },
  { value: 'refunded', label: 'مرجوع شده' },
  { value: 'canceled', label: 'لغو شده' },
];

const websiteProgressOptions: SelectOption[] = [
  { value: '', label: 'بدون تغییر' },
  { value: 'in-progress', label: 'در حال آماده‌سازی' },
  { value: 'packaged-posted', label: 'ارسال شده' },
  { value: 'order-finished', label: 'تحویل/تکمیل شده' },
];

function InfoBadge({ icon: Icon, children }: { icon: typeof UserRound; children: ReactNode }) {
  return (
    <Badge variant="outline" className="max-w-full gap-1.5 px-2.5 py-1 text-start font-normal">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="break-words">{children}</span>
    </Badge>
  );
}

export function renderTrackingDetailsDialog(model: Model) {
  const {
    item,
    onCopy,
    onWebsiteAction,
    websiteStatus,
    setWebsiteStatus,
    websiteProgress,
    setWebsiteProgress,
    websiteTrackingCode,
    setWebsiteTrackingCode,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    customerPostalCode,
    setCustomerPostalCode,
    customerAddress,
    setCustomerAddress,
    customerCity,
    setCustomerCity,
    customerState,
    setCustomerState,
    customerFirstName,
    customerLastName,
  } = model;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="outline">
          جزئیات ({item.items.length})
        </Button>
      </DialogTrigger>
      <DialogOverlay />
      <DialogContent className="max-w-4xl overflow-y-auto p-0">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b bg-card/95 px-5 py-4 backdrop-blur sm:px-6">
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-black">جزئیات سفارش {item.orderId}</DialogTitle>
            <DialogDescription>اطلاعات گیرنده، مرسوله و اقلام سفارش</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="بستن جزئیات">
              <X aria-hidden="true" />
            </Button>
          </DialogClose>
        </header>

        <div className="space-y-5 p-4 sm:p-6">
          <section aria-label="اطلاعات گیرنده" className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <InfoBadge icon={UserRound}>گیرنده: {item.customerName || '—'}</InfoBadge>
              <InfoBadge icon={Phone}>موبایل: {item.customerPhone || '—'}</InfoBadge>
              <InfoBadge icon={Package}>کد پستی: {item.customerPostalCode || '—'}</InfoBadge>
              <InfoBadge icon={MapPin}>
                مقصد: {[item.customerState, item.customerCity].filter(Boolean).join('، ') || '—'}
              </InfoBadge>
            </div>
            <p className="text-sm leading-7 text-muted-foreground">{item.customerAddress || '—'}</p>
            <Button type="button" variant="outline" size="sm" onClick={onCopy}>
              <Copy aria-hidden="true" /> کپی متن ارسال
            </Button>
          </section>

          {item.serviceId !== 'website' ? (
            <section className="space-y-4 rounded-xl border p-4">
              <h3 className="font-bold">سابقهٔ سفارش</h3>
              <p className="text-sm leading-7 text-muted-foreground">
                این رکورد از سامانهٔ فروش غیرفعال وارد شده و فقط برای مشاهدهٔ سوابق نگهداری می‌شود.
                عملیات زنده برای این سامانه در دسترس نیست.
              </p>
            </section>
          ) : null}

          {item.serviceId === 'website' ? (
            <section className="space-y-4 rounded-xl border p-4">
              <h3 className="font-bold">ویرایش سفارش وب‌سایت</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <DialogSelectField
                  id={`website-status-${item._id}`}
                  label="وضعیت سفارش"
                  value={websiteStatus}
                  onChange={setWebsiteStatus}
                  options={websiteStatusOptions}
                />
                <DialogSelectField
                  id={`website-progress-${item._id}`}
                  label="مرحله پردازش"
                  value={websiteProgress}
                  onChange={setWebsiteProgress}
                  options={websiteProgressOptions}
                />
                <DialogInputField
                  id={`website-tracking-${item._id}`}
                  label="کد رهگیری"
                  value={websiteTrackingCode}
                  onChange={setWebsiteTrackingCode}
                  dir="ltr"
                />
                <DialogInputField
                  id={`customer-name-${item._id}`}
                  label="نام گیرنده"
                  value={customerName}
                  onChange={setCustomerName}
                />
                <DialogInputField
                  id={`customer-phone-${item._id}`}
                  label="موبایل"
                  value={customerPhone}
                  onChange={setCustomerPhone}
                  dir="ltr"
                />
                <DialogInputField
                  id={`customer-postal-${item._id}`}
                  label="کد پستی"
                  value={customerPostalCode}
                  onChange={setCustomerPostalCode}
                  dir="ltr"
                />
                <DialogInputField
                  id={`customer-state-${item._id}`}
                  label="استان"
                  value={customerState}
                  onChange={setCustomerState}
                />
                <DialogInputField
                  id={`customer-city-${item._id}`}
                  label="شهر"
                  value={customerCity}
                  onChange={setCustomerCity}
                />
                <DialogInputField
                  id={`customer-address-${item._id}`}
                  label="آدرس"
                  value={customerAddress}
                  onChange={setCustomerAddress}
                  className="sm:col-span-2 lg:col-span-3"
                />
              </div>
              <Button
                type="button"
                onClick={() =>
                  onWebsiteAction(item, {
                    status: websiteStatus,
                    progress: websiteProgress,
                    trackingCode: websiteTrackingCode,
                    customerFirstName,
                    customerLastName,
                    customerPhone,
                    customerPostalCode,
                    customerAddress,
                    customerCity,
                    customerState,
                  })
                }
              >
                ذخیره تغییرات سفارش
              </Button>
            </section>
          ) : null}

          <section aria-label="کالاهای سفارش و کدهای پیگیری" className="space-y-3">
            <h3 className="font-bold">کالاهای سفارش — اتصال کد پیگیری</h3>
            <div className="space-y-2">
              {item.items.map((row, rowIndex) => {
                const hasCode = Boolean(row.trackingCode);
                return (
                  <article
                    key={`${row.serviceVariantId}-${rowIndex}`}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border p-3 transition-colors sm:flex-row sm:items-center',
                      hasCode ? 'border-success/30 bg-success/5' : 'bg-muted/30',
                    )}
                  >
                    {row.src ? (
                      <Image
                        src={row.src}
                        alt={row.title}
                        width={48}
                        height={48}
                        unoptimized
                        className="size-12 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Package aria-hidden="true" className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <Link
                        href={row.url || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-words text-sm font-semibold text-foreground hover:text-primary"
                      >
                        {row.title}
                      </Link>
                      <p className="text-xs leading-5 text-muted-foreground">
                        مقصد:{' '}
                        {[row.state || item.customerState, row.city || item.customerCity]
                          .filter(Boolean)
                          .join(' — ') || '—'}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Badge variant="outline">×{row.quantity}</Badge>
                      {hasCode ? (
                        <Badge className="border-success/30 bg-success/10 text-success">
                          <Check aria-hidden="true" /> {row.trackingCode}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="border-warning/40 text-warning-foreground">
                          کد پیگیری ندارد
                        </Badge>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
