'use client';
import { Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';

import AdminDataList from '@/components/admin/data-list';
import { AdminEmptyState, AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import { AdminFilterPanel } from '@/components/admin/toolbars';
import { faNumber } from '@/components/admin/admin-tokens';
import { PageJumper } from '@/components/search/pagination';
import { Pagination } from '@mui/material';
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

function selectField(
  label: string,
  value: string,
  onChange: (next: string) => void,
  options: { value: string; label: string }[],
) {
  return (
    <TextField
      select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      label={label}
      size="small"
      fullWidth
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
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
    handleBasalaamAction,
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
        icon={<LocalShippingRoundedIcon />}
        title="رهگیری مرسوله"
        subtitle="پیگیری سفارش‌ها و مرسوله‌ها در همه پلتفرم‌ها"
        actions={
          <>
            <RefreshButton onClick={() => handleLoadTracking()} />
            <Button variant="contained" color="secondary">
              ایجاد فاکتور دستی
            </Button>
          </>
        }
      />

      <Box
        sx={{
          display: 'grid',
          // auto-fit with a floor, not a hand-assigned `lg: 3 / lg: 2` split —
          // the old grid gave the first tile a different width from the rest and
          // left the total stranded on its own row at most widths.
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fit, minmax(190px, 1fr))' },
          gap: { xs: 1.25, md: 1.5 },
          minWidth: 0,
        }}
      >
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
      </Box>

      <AdminFilterPanel
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        extras={
          <>
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              disabled={!selected.length}
              onClick={handleCopySelected}
            >
              کپی متن {selected.length ? `(${faNumber(selected.length)})` : ''}
            </Button>
            <Button
              variant="outlined"
              color="warning"
              size="small"
              onClick={handleLiveRefresh}
              disabled={loading}
            >
              به‌روزرسانی زنده سرویس‌ها
            </Button>
          </>
        }
      >
        <TextField
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
          label="جست‌وجو"
          placeholder="شماره سفارش، نام، تلفن، کالا، کد رهگیری..."
          size="small"
          fullWidth
        />
        {selectField('پلتفرم', serviceDraft, setServiceDraft, PLATFORM_OPTIONS)}
        {selectField('وضعیت سفارش', orderStatusDraft, setOrderStatusDraft, ORDER_STATUS_OPTIONS)}
        {selectField('مرحله ارسال', progressStateDraft, setProgressStateDraft, PROGRESS_OPTIONS)}
        {selectField('کد رهگیری', trackingCodeDraft, setTrackingCodeDraft, TRACKING_CODE_OPTIONS)}
        <TextField
          value={shippingServiceDraft}
          onChange={(event) => setShippingServiceDraft(event.target.value)}
          label="روش ارسال"
          placeholder="پست، تیپاکس، پیک..."
          size="small"
          fullWidth
        />
        <TextField
          value={locationDraft}
          onChange={(event) => setLocationDraft(event.target.value)}
          label="شهر/استان/کدپستی"
          placeholder="تهران، اصفهان..."
          size="small"
          fullWidth
        />
        <TextField
          value={fromDraft}
          onChange={(event) => setFromDraft(event.target.value)}
          label="از تاریخ"
          placeholder="۱۴۰۳/۰۱/۱۵"
          size="small"
          InputLabelProps={{ shrink: true }}
          fullWidth
        />
        <TextField
          value={toDraft}
          onChange={(event) => setToDraft(event.target.value)}
          label="تا تاریخ"
          placeholder="۱۴۰۳/۰۱/۱۵"
          size="small"
          InputLabelProps={{ shrink: true }}
          fullWidth
        />
      </AdminFilterPanel>

      <AdminDataList
        columns={buildTrackingColumns({
          page,
          onCopyOne: handleCopyOne,
          onBasalaamAction: handleBasalaamAction,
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
            icon={<Inventory2RoundedIcon fontSize="inherit" />}
            title="سفارشی با این فیلترها پیدا نشد"
            description="فیلترها را کمتر کنید یا «به‌روزرسانی زنده سرویس‌ها» را بزنید."
          />
        }
        footer={
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="center"
            flexWrap="wrap"
            sx={{ gap: 1.5 }}
          >
            <Pagination
              page={page}
              count={response?.pagination.pages ?? 1}
              onChange={(_, next) => setPage(next)}
              siblingCount={0}
            />
            <PageJumper pages={response?.pagination.pages ?? 1} onJump={setPage} />
          </Stack>
        }
      />
    </AdminPage>
  );
}
