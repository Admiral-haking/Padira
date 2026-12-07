'use client';

import { Get } from '@/services/http/client';
import { Box, Button, Container, LinearProgress, Stack, Typography, Alert } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import snapp from '@/layout/assets/snapp.jpg';
import Image from 'next/image';
import { SaveDigikalaVendor } from '../digikala/components/save-vendor';
import MarketplaceCredentialsDialog from '../digikala/components/marketplace-credentials-dialog';
import { MarketplaceHealthSummary } from '../marketplace-health/MarketplaceHealthSummary';
import { summarizeSnappConnection, type SnappConnectionSummary } from '@/snapp/connection-status';
import { snappConnectionFetchUrl } from '@/snapp/connection-cache';
import { SnappVendorTable, type SnappVendor } from './snapp-vendor-table';

type Vendor = SnappVendor[];
export default function SnappHomeView() {
  const [vendors, setVendors] = useState<Record<string, Vendor>>({});
  const [connectionErrors, setConnectionErrors] = useState<
    Record<string, { code: string; message: string }>
  >({});

  const [loading, setLoading] = useState(false);

  const [save, setSave] = useState(false);
  const [authVendor, setAuthVendor] = useState<string | null>(null);
  const [connectionNotice, setConnectionNotice] = useState<SnappConnectionSummary | null>(null);

  function handleLoadVendors() {
    setLoading(true);
    Get(snappConnectionFetchUrl())
      .then((res: any) => {
        const nextVendors = res && typeof res === 'object' && 'vendors' in res ? res.vendors : res;
        setVendors(nextVendors && typeof nextVendors === 'object' ? nextVendors : {});
        setConnectionErrors(
          res && typeof res === 'object' && res.errors && typeof res.errors === 'object'
            ? res.errors
            : {},
        );
      })
      .catch(() => toast.error('خطا در بارگیری شعبه‌های اسنپ‌شاپ'))
      .finally(() => setLoading(false));
  }

  function handleAuthToken(vendorId: string) {
    setAuthVendor(vendorId);
  }

  const vendorNames = useMemo(() => Object.keys(vendors), [vendors]);

  useEffect(handleLoadVendors, []);

  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      {loading && <LinearProgress />}
      <Alert severity="info" sx={{ mt: 1 }}>
        ابتدا یک پروفایل داخلی برای اتصال بسازید، سپس توکن و «کد یکتای اسنپ‌شاپ (User-Agent)» را
        وارد کنید. فعال یا غیرفعال بودن شعبه را خود اسنپ‌شاپ تعیین می‌کند؛ ما فقط شعبهٔ ACTIVE را
        برای ورود و عملیات نشان می‌دهیم.
      </Alert>
      {Object.entries(connectionErrors).map(([vendorId, failure]) => (
        <Alert key={vendorId} severity="warning" sx={{ mt: 1 }}>
          اتصال «{vendorId}» فعال نشد: {failure.message}
        </Alert>
      ))}
      {connectionNotice ? (
        <Alert severity={connectionNotice.severity} sx={{ mt: 1 }}>
          <Typography variant="body2" fontWeight={700}>
            {connectionNotice.message}
          </Typography>
          <Typography variant="caption" display="block" sx={{ mt: 0.5 }}>
            {connectionNotice.registered
              ? `شعبه‌های پاسخ‌داده‌شده: ${connectionNotice.branchCount.toLocaleString('fa-IR')} · شعبه‌های فعال: ${connectionNotice.activeBranches.toLocaleString('fa-IR')}`
              : 'ثبت محلی انجام نشده است.'}
          </Typography>
        </Alert>
      ) : null}
      <Stack direction="row" gap={2} alignItems="center">
        <Box
          component={Image}
          src={snapp}
          width={48}
          height={48}
          alt="snapp"
          sx={{ borderRadius: 0.6 }}
        />
        <Stack>
          <Typography variant="h4">شعبه‌های اسنپ‌شاپ</Typography>
          <Typography variant="caption">لطفا شعبه مورد نظر را انتخاب کنید</Typography>
        </Stack>
        <Box flex="1 1 auto" />
        <Button variant="contained" onClick={() => setSave(true)}>
          افزودن پروفایل اتصال
        </Button>
      </Stack>
      <MarketplaceHealthSummary platform="snapp" />

      <SnappVendorTable
        vendors={vendors}
        vendorNames={vendorNames}
        loading={loading}
        connectionErrors={connectionErrors}
        onAuthToken={handleAuthToken}
      />
      {!loading && !vendorNames.length ? (
        <Alert severity="warning" sx={{ mt: 2 }}>
          هنوز اتصال اسنپ‌شاپی ثبت نشده یا اعتبارنامهٔ آن پذیرفته نشده است. از «افزودن پروفایل
          اتصال» شروع کنید.
        </Alert>
      ) : null}

      <SaveDigikalaVendor
        open={save}
        onClose={() => setSave(false)}
        onUpdate={(vendorId) => {
          handleLoadVendors();
          setSave(false);
          if (vendorId) setAuthVendor(vendorId);
        }}
        service="snapp"
        dialogTitle="افزودن پروفایل اتصال اسنپ‌شاپ"
        nameLabel="نام داخلی پروفایل"
        successMessage="پروفایل اتصال اسنپ‌شاپ ذخیره شد"
      />
      {authVendor && (
        <MarketplaceCredentialsDialog
          open
          service="snapp"
          vendorId={authVendor}
          onClose={() => setAuthVendor(null)}
          onSuccess={(response) => {
            setConnectionNotice(
              summarizeSnappConnection(response as { status?: unknown; data?: unknown }),
            );
            handleLoadVendors();
          }}
        />
      )}
    </Container>
  );
}
