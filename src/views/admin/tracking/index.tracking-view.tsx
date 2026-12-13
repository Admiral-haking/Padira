'use client';

import { PackageOpen, Truck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import AdminDataList from '@/components/admin/data-list';
import { AdminEmptyState, AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import { AdminFilterPanel } from '@/components/admin/toolbars';
import { faNumber } from '@/components/admin/admin-tokens';
import AppPagination from '@/components/search/pagination';
import { RefreshButton } from '@/components/refresh';

import SellMetrics from './components/metric';
import { buildTrackingColumns } from './tracking-columns';
import { names } from './tracking-helpers';
import { TrackServiceIcon } from './utils/service-utils';

import type { useTrackingController } from './index.tracking-controller';

type Model = ReturnType<typeof useTrackingController>;

const PLATFORM_OPTIONS = [
  { value: '', label: 'همه پلتفرم‌ها' },
  { value: 'website', label: 'وب‌سایت' },
  { value: 'dgk', label: 'دیجی کالا' },
  { value: 'basalaam', label: 'باسلام' },
  { value: 'snapp', label: 'اسنپ‌شاپ' },
];

const ORDER_STATUS_OPTIONS = [
  { value: '', label: 'همه وضعیت‌ها' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'pending', label: 'در انتظار پرداخت' },
  { value: 'paid', label: 'پرداخت شده' },
  { value: 'refunded', label: 'مرجوع شده' },
  { value: 'canceled', label: 'لغو شده' },
  { value: 'new', label: 'جدید' },
  { value: 'accepted', label: 'پذیرفته شده' },
  { value: 'processing', label: 'در حال پردازش' },
  { value: 'shipped', label: 'ارسال شده' },
  { value: 'delivered', label: 'تحویل شده' },
  { value: 'cancelled', label: 'کنسل شده' },
];

const PROGRESS_OPTIONS = [
  { value: '', label: 'همه مراحل' },
  { value: 'in_progress', label: 'در حال آماده‌سازی' },
  { value: 'packaged_posted', label: 'بسته‌بندی/ارسال شده' },
  { value: 'order_finished', label: 'تمام شده' },
];

const TRACKING_CODE_OPTIONS = [
  { value: '', label: 'همه' },
  { value: 'yes', label: 'دارای کد رهگیری' },
  { value: 'no', label: 'بدون کد رهگیری' },
];

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  options: { value: string; label: string }[];
}) {
  const selectedLabel = options.find((option) => option.value === value)?.label;
  const id = `tracking-filter-${label}`;

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder={label}>{selectedLabel || label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || 'all'} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FilterInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  dir,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        dir={dir}
      />
    </div>
  );
}

export function renderTracking(model: Model) {
  const {
    loading,
    loadingMetrics,
    response,
    statistics,
    selected,
    searchDraft,
    setSearchDraft,
    fromDraft,
    setFromDraft,
    toDraft,
    setToDraft,
    serviceDraft,
    setServiceDraft,
    orderStatusDraft,
    setOrderStatusDraft,
    progressStateDraft,
    setProgressStateDraft,
    shippingServiceDraft,
    setShippingServiceDraft,
    locationDraft,
    setLocationDraft,
    trackingCodeDraft,
    setTrackingCodeDraft,
    statAll,
    page,
    setPage,
    handleLoadTracking,
    handleLiveRefresh,
    handleApplyFilters,
    handleClearFilters,
    handleCopySelected,
    handleCopyOne,
    handleWebsiteAction,
  } = model;

  const totalAmount = statistics.reduce(
    (total, current) =>
      total +
      (current._id !== 'website' && current._id === 'other' ? current.amount / 10 : current.amount),
    0,
  );
  const tiles = [...statistics].sort((a, b) => b.amount - a.amount);

  return (
    <AdminPage>
      <AdminPageHeader
        icon={<Truck aria-hidden="true" />}
        title="رهگیری مرسوله"
        subtitle="پیگیری سفارش‌ها و مرسوله‌های فروشگاه"
        actions={
          <>
            <RefreshButton onClick={() => handleLoadTracking()} />
            <Button type="button" variant="secondary">
              ایجاد فاکتور دستی
            </Button>
          </>
        }
      />

      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
        {statistics.length === 0 && loadingMetrics
          ? null
          : tiles.map((stat) => (
              <SellMetrics
                key={stat._id}
                allCount={statAll}
                amount={stat.amount}
                count={stat.count}
                name={names[stat._id]}
                icon={<TrackServiceIcon serviceId={stat._id} />}
              />
            ))}
        <SellMetrics allCount={statAll} amount={totalAmount} count={statAll} name="جمع همه" />
      </div>

      <AdminFilterPanel
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        extras={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!selected.length}
              onClick={handleCopySelected}
            >
              کپی متن {selected.length ? `(${faNumber(selected.length)})` : ''}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLiveRefresh}
              disabled={loading}
            >
              به‌روزرسانی سفارش‌های فروشگاه
            </Button>
          </>
        }
      >
        <FilterInput
          id="tracking-search"
          value={searchDraft}
          onChange={setSearchDraft}
          label="جست‌وجو"
          placeholder="شماره سفارش، نام، تلفن، کالا، کد رهگیری..."
        />
        <SelectField
          label="پلتفرم"
          value={serviceDraft}
          onChange={setServiceDraft}
          options={PLATFORM_OPTIONS}
        />
        <SelectField
          label="وضعیت سفارش"
          value={orderStatusDraft}
          onChange={setOrderStatusDraft}
          options={ORDER_STATUS_OPTIONS}
        />
        <SelectField
          label="مرحله ارسال"
          value={progressStateDraft}
          onChange={setProgressStateDraft}
          options={PROGRESS_OPTIONS}
        />
        <SelectField
          label="کد رهگیری"
          value={trackingCodeDraft}
          onChange={setTrackingCodeDraft}
          options={TRACKING_CODE_OPTIONS}
        />
        <FilterInput
          id="tracking-shipping-service"
          value={shippingServiceDraft}
          onChange={setShippingServiceDraft}
          label="روش ارسال"
          placeholder="پست، تیپاکس، پیک..."
        />
        <FilterInput
          id="tracking-location"
          value={locationDraft}
          onChange={setLocationDraft}
          label="شهر/استان/کدپستی"
          placeholder="تهران، اصفهان..."
        />
        <FilterInput
          id="tracking-from"
          value={fromDraft}
          onChange={setFromDraft}
          label="از تاریخ"
          placeholder="۱۴۰۳/۰۱/۱۵"
          dir="ltr"
        />
        <FilterInput
          id="tracking-to"
          value={toDraft}
          onChange={setToDraft}
          label="تا تاریخ"
          placeholder="۱۴۰۳/۰۱/۱۵"
          dir="ltr"
        />
      </AdminFilterPanel>

      <AdminDataList
        columns={buildTrackingColumns({
          page,
          onCopyOne: handleCopyOne,
          onWebsiteAction: handleWebsiteAction,
        })}
        rows={response?.items ?? []}
        getRowKey={(item) => item._id}
        loading={loading}
        minWidth={1120}
        selection={{
          selectedIds: new Set(selected),
          selectableIds: (response?.items ?? []).map((item) => item._id),
          onToggle: (id) => model.handleToggleSelected(id),
          onToggleAll: (checked) =>
            model.setSelected(checked ? (response?.items ?? []).map((item) => item._id) : []),
          getLabel: (id) =>
            `انتخاب سفارش ${(response?.items ?? []).find((item) => item._id === id)?.orderId ?? ''}`,
        }}
        emptyState={
          <AdminEmptyState
            icon={<PackageOpen aria-hidden="true" />}
            title="سفارشی با این فیلترها پیدا نشد"
            description="فیلترها را کمتر کنید یا سفارش‌های فروشگاه را به‌روزرسانی کنید."
          />
        }
        footer={
          <AppPagination
            page={page}
            pages={response?.pagination.pages ?? 1}
            onChange={setPage}
          />
        }
      />
    </AdminPage>
  );
}
