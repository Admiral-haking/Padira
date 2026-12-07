'use client';

import { axiosRequest } from '@/utils/axios-request';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  LinearProgress,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import BarChartRoundedIcon from '@mui/icons-material/BarChartRounded';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { InfoRow } from './seller-profile-blocks';
import SellerExtras from './seller-profile-extra';
import SellerAccess from './seller-access';

function callProxy(vendorId: string, path: string, signal?: AbortSignal) {
  const sep = path.includes('?') ? '&' : '?';
  return axiosRequest(
    `/api/digikala/open-api/${path}${sep}vendorId=${encodeURIComponent(vendorId)}`,
    {
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal,
    },
  ).then(async (r) => {
    const json = await r.json().catch(() => null);
    if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
    return json;
  });
}

function SellerInfoCard({
  profile,
  loading,
  error,
  str,
}: {
  profile: Record<string, unknown> | null;
  loading: boolean;
  error: string | null;
  str: (v: unknown) => string | undefined;
}) {
  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent>
        <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 2 }}>
          <PersonRoundedIcon color="primary" />
          <Typography variant="subtitle1" fontWeight={700}>
            اطلاعات فروشنده
          </Typography>
        </Stack>
        {loading && !profile ? (
          <Stack spacing={1}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} height={28} />
            ))}
          </Stack>
        ) : profile ? (
          <Stack divider={<Divider />}>
            <InfoRow
              label="نام"
              value={
                `${str(profile.first_name) ?? ''} ${str(profile.last_name) ?? ''}`.trim() ||
                undefined
              }
            />
            <InfoRow label="نام فروشنده" value={str(profile.seller_name)} />
            <InfoRow label="نوع" value={profile.is_private ? 'حقیقی' : 'حقوقی'} />
            <InfoRow label="شرکت" value={str(profile.company)} />
            <InfoRow label="ایمیل" value={str(profile.email)} />
            <InfoRow label="تلفن" value={str(profile.phone)} />
            <InfoRow label="کد ملی" value={str(profile.national_id)} />
            <InfoRow label="شهر" value={str(profile.city)} />
            <InfoRow label="استان" value={str(profile.state)} />
            <InfoRow label="امتیاز" value={str(profile.seller_rating)} />
            <InfoRow label="اعتبار کیف پول" value={str(profile.wallet_credit)} />
            <InfoRow label="وضعیت ثبت‌نام" value={str(profile.registration_status)} />
          </Stack>
        ) : (
          !error && (
            <Typography variant="body2" color="text.secondary">
              اطلاعاتی یافت نشد
            </Typography>
          )
        )}
      </CardContent>
    </Card>
  );
}

function StoreInfoCard({
  store,
  loading,
  error,
  str,
}: {
  store: Record<string, unknown> | null;
  loading: boolean;
  error: string | null;
  str: (v: unknown) => string | undefined;
}) {
  return (
    <Card variant="outlined" sx={{ flex: 1 }}>
      <CardContent>
        <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 2 }}>
          <StorefrontRoundedIcon color="secondary" />
          <Typography variant="subtitle1" fontWeight={700}>
            اطلاعات فروشگاه
          </Typography>
        </Stack>
        {loading && !store ? (
          <Stack spacing={1}>
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} height={28} />
            ))}
          </Stack>
        ) : store ? (
          <Stack divider={<Divider />}>
            <InfoRow label="نام فروشگاه" value={str(store.business_name)} />
            <InfoRow label="نام ثانویه" value={str(store.secondary_business_name)} />
            <InfoRow
              label="توضیحات"
              value={
                str((store.description as Record<string, unknown> | undefined)?.description) ??
                str(store.description)
              }
            />
            <InfoRow label="تلفن" value={str(store.phone)} />
            <InfoRow label="وب‌سایت" value={str(store.website)} />
            <InfoRow label="صفحه فروشگاه" value={str(store.page_slug)} />
            <InfoRow label="برند" value={str(store.brand_name)} />
            <InfoRow label="اینستاگرام" value={str(store.ig_handle)} />
            <InfoRow label="نوع فروشنده" value={str(store.seller_type)} />
          </Stack>
        ) : (
          !error && (
            <Typography variant="body2" color="text.secondary">
              اطلاعاتی یافت نشد
            </Typography>
          )
        )}
      </CardContent>
    </Card>
  );
}

/** GET /profile/address + GET /profile/warehouse */
function SellerPlacesCards({
  addresses,
  warehouses,
  str,
}: {
  addresses: Record<string, unknown>[];
  warehouses: Record<string, unknown>[];
  str: (v: unknown) => string | undefined;
}) {
  if (!addresses.length && !warehouses.length) return null;
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} gap={2} sx={{ mt: 2 }}>
      <Card variant="outlined" sx={{ flex: 1 }}>
        <CardContent>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            آدرس‌ها
          </Typography>
          {addresses.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              آدرسی ثبت نشده است
            </Typography>
          ) : (
            <Stack divider={<Divider />}>
              {addresses.map((a, i) => (
                <Stack key={String(a.id ?? i)} spacing={0.4} sx={{ py: 1 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {str(a.title) ?? `آدرس ${i + 1}`}
                  </Typography>
                  <InfoRow
                    label="نشانی"
                    value={[str(a.address), str(a.house_number)].filter(Boolean).join(' — ')}
                  />
                  <InfoRow label="کد پستی" value={str(a.postal_code)} />
                  <InfoRow
                    label="شهر"
                    value={
                      typeof a.city === 'object' && a.city
                        ? str((a.city as Record<string, unknown>).title)
                        : str(a.city)
                    }
                  />
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      <Card variant="outlined" sx={{ flex: 1 }}>
        <CardContent>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1.5 }}>
            انبارها
          </Typography>
          {warehouses.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              انباری ثبت نشده است
            </Typography>
          ) : (
            <Stack divider={<Divider />}>
              {warehouses.map((w, i) => (
                <Stack key={String(w.id ?? i)} spacing={0.4} sx={{ py: 1 }}>
                  <Typography variant="body2" fontWeight={600}>
                    {str(w.title) ?? `انبار ${i + 1}`}
                  </Typography>
                  <InfoRow label="نشانی" value={str(w.address)} />
                  <InfoRow label="کد پستی" value={str(w.postal_code)} />
                  <InfoRow label="تلفن" value={str(w.phone)} />
                  {w.is_return_address === true && (
                    <Chip size="small" variant="outlined" label="آدرس مرجوعی" />
                  )}
                </Stack>
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}

// ─── Profile Tab ─────────────────────────────────────────────────────────────

function ProfileTab({ vendorId }: { vendorId: string }) {
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [store, setStore] = useState<Record<string, unknown> | null>(null);
  const [addresses, setAddresses] = useState<Record<string, unknown>[]>([]);
  const [warehouses, setWarehouses] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    Promise.allSettled([
      callProxy(vendorId, 'profile', ctrl.signal),
      callProxy(vendorId, 'profile/store', ctrl.signal),
      callProxy(vendorId, 'profile/address', ctrl.signal),
      callProxy(vendorId, 'profile/warehouse', ctrl.signal),
    ])
      .then(([profileRes, storeRes, addrRes, whRes]) => {
        const pick = (v: any) => v?.data?.data ?? v?.data ?? {};
        if (profileRes.status === 'fulfilled') {
          // GET /profile is flat: first_name, last_name, email, phone,
          // national_id, wallet_credit, seller_rating, … — no nested business.
          setProfile(pick(profileRes.value) as Record<string, unknown>);
        }
        if (storeRes.status === 'fulfilled') {
          setStore(pick(storeRes.value) as Record<string, unknown>);
        }
        if (addrRes.status === 'fulfilled') {
          const d = pick(addrRes.value);
          setAddresses((d?.items ?? []) as Record<string, unknown>[]);
        }
        if (whRes.status === 'fulfilled') {
          const d = pick(whRes.value);
          setWarehouses((d?.items ?? []) as Record<string, unknown>[]);
        }
        if (profileRes.status === 'rejected' && storeRes.status === 'rejected') {
          const err = profileRes.reason as Error;
          if (err.name !== 'AbortError') {
            setError(err.message);
          }
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId]);

  const str = (v: unknown) => (v != null ? String(v) : undefined);

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button variant="outlined" color="error" size="small" onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}
      <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems="stretch">
        <SellerInfoCard profile={profile} loading={loading} error={error} str={str} />
        <StoreInfoCard store={store} loading={loading} error={error} str={str} />
      </Stack>

      <SellerPlacesCards addresses={addresses} warehouses={warehouses} str={str} />

      <SellerExtras vendorId={vendorId} />
    </Box>
  );
}

// ─── Performance Tab ─────────────────────────────────────────────────────────

function PerformanceTab({ vendorId }: { vendorId: string }) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    callProxy(vendorId, 'profile/performance', ctrl.signal)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        setData(d);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          toast.error(`خطا: ${err.message}`);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId]);

  const str = (v: unknown) => (v != null ? String(v) : undefined);

  function renderSection(title: string, obj: Record<string, unknown> | null | undefined) {
    if (!obj || typeof obj !== 'object') return null;
    const entries = Object.entries(obj).filter(
      ([, v]) => v !== null && v !== undefined && typeof v !== 'object',
    );
    if (entries.length === 0) return null;
    return (
      <Card variant="outlined">
        <CardContent>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
            {title}
          </Typography>
          <Stack divider={<Divider />}>
            {entries.map(([k, v]) => (
              <InfoRow key={k} label={k} value={str(v)} />
            ))}
          </Stack>
        </CardContent>
      </Card>
    );
  }

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 2 }} />}
      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button variant="outlined" color="error" size="small" onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}
      {loading && !data ? (
        <Stack spacing={2}>
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} height={120} sx={{ borderRadius: 2 }} />
          ))}
        </Stack>
      ) : data ? (
        <Stack spacing={2}>
          {typeof data === 'object' &&
            Object.entries(data).map(([key, val]) => {
              if (val === null || val === undefined) return null;
              if (typeof val === 'object' && !Array.isArray(val)) {
                return renderSection(key, val as Record<string, unknown>);
              }
              return (
                <Card key={key} variant="outlined">
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="body2" color="text.secondary">
                        {key}
                      </Typography>
                      <Chip size="small" label={String(val)} color="primary" />
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          {Object.keys(data).length === 0 && (
            <Typography variant="body2" color="text.secondary">
              داده‌ای یافت نشد
            </Typography>
          )}
        </Stack>
      ) : (
        !error && (
          <Typography variant="body2" color="text.secondary">
            داده‌ای یافت نشد
          </Typography>
        )
      )}
    </Box>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function SellerProfile({ vendorId }: { vendorId: string }) {
  const [tab, setTab] = useState<'profile' | 'performance' | 'access'>('profile');

  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 2 }}>
        <PersonRoundedIcon color="primary" />
        <Typography variant="h6" fontWeight={800}>
          پروفایل فروشنده
        </Typography>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab
          value="profile"
          label="اطلاعات فروشنده"
          icon={<StorefrontRoundedIcon fontSize="small" />}
          iconPosition="start"
        />
        <Tab
          value="performance"
          label="عملکرد"
          icon={<BarChartRoundedIcon fontSize="small" />}
          iconPosition="start"
        />
        <Tab
          value="access"
          label="دسترسی‌ها و وب‌هوک"
          icon={<KeyRoundedIcon fontSize="small" />}
          iconPosition="start"
        />
      </Tabs>

      {tab === 'profile' && <ProfileTab vendorId={vendorId} />}
      {tab === 'performance' && <PerformanceTab vendorId={vendorId} />}
      {tab === 'access' && <SellerAccess vendorId={vendorId} />}
    </Container>
  );
}
