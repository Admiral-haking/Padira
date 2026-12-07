'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { TAPIN_STATUS_LABELS as STATUS_LABELS } from '@/services/tapin/statuses';
import type { InvoiceView } from '../detail-helpers';
import { requestTapin } from './tapin-shipment-api';
import type {
  KioskOption,
  TapinKiosksResponse,
  TapinOptionsResponse,
  TapinQuoteResponse,
} from './tapin-shipment.types';
import { shouldLoadShopSpecificOptions } from './tapin-options-state';

function normalize(value: string) {
  return value.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\s+/g, '').trim().toLowerCase();
}

function useTapinShipmentCardView({
  invoice,
  onChanged,
}: {
  invoice: InvoiceView;
  onChanged: () => void;
}) {
  const [options, setOptions] = useState<TapinOptionsResponse['data']>();
  const [loading, setLoading] = useState(false);
  const [optionsError, setOptionsError] = useState('');
  const [provinceCode, setProvinceCode] = useState(0);
  const [cityCode, setCityCode] = useState(0);
  const [boxId, setBoxId] = useState(0);
  const [packageWeight, setPackageWeight] = useState(100);
  const [orderType, setOrderType] = useState<1 | 3 | 5>(1);
  const [registerType, setRegisterType] = useState<0 | 1 | 2>(0);
  const [shopId, setShopId] = useState('');
  const [payType, setPayType] = useState<number | ''>('');
  const [packetType, setPacketType] = useState(2);
  const [contentType, setContentType] = useState(1);
  const [hasInsurance, setHasInsurance] = useState(true);
  const [packagingPriceToman, setPackagingPriceToman] = useState(0);
  const [prePaidPriceToman, setPrePaidPriceToman] = useState(0);
  const [employeeCode, setEmployeeCode] = useState(-1);
  const [presenterCode, setPresenterCode] = useState('');
  const [kiosks, setKiosks] = useState<KioskOption[]>([]);
  const [kioskId, setKioskId] = useState<number | ''>('');
  const [parcelTurning, setParcelTurning] = useState(false);
  const [quote, setQuote] = useState<Record<string, number> | null>(null);
  const [itemWeights, setItemWeights] = useState<Record<string, number>>({});
  const tapinShipment = invoice.tapinShipment;
  const shippingPaymentMethod = invoice.shippingPaymentMethod;
  const addressState = invoice.addressSnapshot?.state;
  const addressCity = invoice.addressSnapshot?.city;
  const initialOptionsRequestedRef = useRef(false);
  const loadedShopIdRef = useRef<string | null>(null);
  const shopOptionsRequestIdRef = useRef(0);

  useEffect(() => {
    if (tapinShipment || options || initialOptionsRequestedRef.current) return;
    initialOptionsRequestedRef.current = true;
    setPayType(shippingPaymentMethod === 'on_delivery' ? 2 : 1);
    setOptionsError('');
    requestTapin<TapinOptionsResponse>('/api/admin/tapin/options')
      .then((result) => {
        const next = result.data;
        if (!next) {
          initialOptionsRequestedRef.current = false;
          setOptionsError('تنظیمات تاپین در پاسخ سرویس وجود ندارد.');
          return;
        }
        setOptions(next);
        if (next.warnings?.length) {
          setOptionsError(`بخشی از تنظیمات تاپین در دسترس نیست: ${next.warnings.join('، ')}`);
        }
        if (next.boxes[0]) setBoxId(next.boxes[0].pk);
        const firstShopId = next.shops[0]?.id;
        if (firstShopId) {
          setShopId(firstShopId);
        }
      })
      .catch((error) => {
        initialOptionsRequestedRef.current = false;
        setOptionsError(error instanceof Error ? error.message : 'اتصال تاپین برقرار نیست.');
      });
  }, [options, shippingPaymentMethod, tapinShipment]);

  useEffect(() => {
    if (tapinShipment || !options) return;
    const province = options.states.find(
      (item) => normalize(item.title) === normalize(String(addressState || '')),
    );
    if (!province || provinceCode > 0) return;
    setProvinceCode(province.code);
    const city = province.cities?.find(
      (item) => normalize(item.title) === normalize(String(addressCity || '')),
    );
    if (city) setCityCode(city.code);
  }, [addressCity, addressState, options, provinceCode, tapinShipment]);

  useEffect(() => {
    if (invoice.tapinShipment) return;
    setItemWeights(
      Object.fromEntries(
        invoice.lines
          .filter((line) => line.variantId)
          .map((line) => [
            line.variantId as string,
            Math.max(0, Math.round(line.weightGrams ?? 0)),
          ]),
      ),
    );
  }, [invoice.lines, invoice.tapinShipment]);

  useEffect(() => {
    if (
      invoice.tapinShipment ||
      !shouldLoadShopSpecificOptions(shopId, loadedShopIdRef.current, Boolean(options))
    )
      return;
    const requestId = ++shopOptionsRequestIdRef.current;
    const requestedShopId = shopId;
    loadedShopIdRef.current = requestedShopId;
    requestTapin<TapinOptionsResponse>(
      `/api/admin/tapin/options?shopId=${encodeURIComponent(requestedShopId)}`,
    )
      .then((result) => {
        if (requestId !== shopOptionsRequestIdRef.current) return;
        const next = result.data;
        if (!next) {
          loadedShopIdRef.current = null;
          setOptionsError('تنظیمات فروشگاه تاپین در پاسخ سرویس وجود ندارد.');
          return;
        }
        setOptions(next);
        setOptionsError(
          next.warnings?.length
            ? `بخشی از تنظیمات تاپین در دسترس نیست: ${next.warnings.join('، ')}`
            : '',
        );
        setBoxId(next.boxes[0]?.pk ?? 0);
        setKiosks([]);
        setKioskId('');
        setQuote(null);
      })
      .catch((error) => {
        if (requestId !== shopOptionsRequestIdRef.current) return;
        loadedShopIdRef.current = null;
        setOptionsError(
          error instanceof Error ? error.message : 'دریافت بسته‌های فروشگاه ناموفق بود.',
        );
      });
  }, [invoice.tapinShipment, options, shopId]);

  const cities = useMemo(
    () => options?.states.find((item) => item.code === provinceCode)?.cities ?? [],
    [options, provinceCode],
  );
  const productWeight = invoice.lines.reduce((sum, line) => {
    const key = line.variantId ?? line.sku;
    const weight = key ? itemWeights[key] : line.weightGrams;
    return (
      sum +
      Math.max(0, Math.round(weight ?? 0)) * Math.max(1, line.quantity ?? line.requestedQty ?? 1)
    );
  }, 0);
  const itemWeightsPayload = invoice.lines
    .filter((line) => line.variantId)
    .map((line) => ({
      variantId: line.variantId as string,
      weightGrams: Math.max(0, Math.round(itemWeights[line.variantId as string] ?? 0)),
    }));
  const effectivePayType =
    invoice.shippingPaymentMethod === 'on_delivery' ? 2 : payType === '' ? 1 : payType;
  const insuranceAllowed = effectivePayType === 1;
  const payload = {
    invoiceId: invoice.id,
    shopId: shopId || undefined,
    provinceCode,
    cityCode,
    boxId,
    packetType,
    packageWeight,
    orderType,
    registerType,
    contentType,
    hasInsurance,
    payType: payType === '' ? undefined : payType,
    employeeCode,
    prePaidPrice: Math.round(prePaidPriceToman * 10),
    packagingPrice: Math.round(packagingPriceToman * 10),
    presenterCode: presenterCode ? Number(presenterCode) : undefined,
    kioskId: kioskId === '' ? undefined : kioskId,
    duration: kioskId === '' ? undefined : 48,
    parcelTurning: kioskId === '' ? undefined : parcelTurning,
    itemWeights: itemWeightsPayload,
  };
  const ready =
    provinceCode > 0 && cityCode > 0 && boxId > 0 && productWeight > 0 && shopId.length > 0;

  const run = async (action: 'quote' | 'register') => {
    setLoading(true);
    try {
      const result = await requestTapin<TapinQuoteResponse | TapinOptionsResponse>(
        action === 'quote' ? '/api/admin/tapin/quote' : '/api/admin/tapin/shipments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (action === 'quote') {
        setQuote(result.data as Record<string, number>);
        toast.success('هزینه ارسال از تاپین دریافت شد.');
      } else {
        toast.success('مرسوله در تاپین ثبت شد.');
        onChanged();
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'عملیات تاپین ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const loadKiosks = async () => {
    if (!provinceCode || !cityCode || !shopId) return;
    setLoading(true);
    try {
      const result = await requestTapin<TapinKiosksResponse>(
        `/api/admin/tapin/kiosks?provinceCode=${provinceCode}&cityCode=${cityCode}&shopId=${shopId}`,
      );
      setKiosks((result.data?.list ?? []) as KioskOption[]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'دریافت لاکرها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const syncOrStatus = async (status?: number) => {
    setLoading(true);
    try {
      await requestTapin<object>(
        `/api/admin/tapin/shipments/${invoice.id}`,
        status === undefined
          ? undefined
          : {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ status }),
            },
      );
      toast.success(status === undefined ? 'وضعیت مرسوله به‌روز شد.' : 'وضعیت مرسوله تغییر کرد.');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'عملیات تاپین ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const updateShipment = async () => {
    if (!window.confirm('اطلاعات فعلی سفارش در تاپین به‌روزرسانی شود؟')) return;
    setLoading(true);
    try {
      await requestTapin<object>(`/api/admin/tapin/shipments/${invoice.id}`, { method: 'PUT' });
      toast.success('اطلاعات مرسوله در تاپین ویرایش شد.');
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ویرایش مرسوله ناموفق بود.');
    } finally {
      setLoading(false);
    }
  };

  const shipment = invoice.tapinShipment;
  if (shipment)
    return (
      <Card variant="outlined" sx={{ borderRadius: 1 }}>
        <CardContent>
          <Stack spacing={1.5}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">مرسوله تاپین</Typography>
              <Chip
                color="primary"
                label={STATUS_LABELS[shipment.status] ?? `وضعیت ${shipment.status}`}
              />
            </Stack>
            <Typography variant="body2">
              شناسه: <span dir="ltr">{shipment.orderId}</span>
            </Typography>
            <Typography variant="body2">
              بارکد: <span dir="ltr">{shipment.barcode || 'هنوز صادر نشده'}</span>
            </Typography>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button disabled={loading} variant="outlined" onClick={() => syncOrStatus()}>
                به‌روزرسانی
              </Button>
              {[0, 1, 100, -1].includes(shipment.status) && shipment.provinceCode ? (
                <Button disabled={loading} variant="outlined" onClick={updateShipment}>
                  ارسال ویرایش‌ها به تاپین
                </Button>
              ) : null}
              {shipment.barcode ? (
                <Button
                  component="a"
                  target="_blank"
                  href={`/api/admin/tapin/shipments/${invoice.id}/label`}
                >
                  چاپ لیبل
                </Button>
              ) : null}
              <Button
                component="a"
                target="_blank"
                href={`/api/admin/tapin/shipments/${invoice.id}/invoice`}
              >
                فاکتور تاپین
              </Button>
              {shipment.status === 0 ? (
                <Button disabled={loading} onClick={() => syncOrStatus(1)}>
                  آماده چاپ
                </Button>
              ) : null}
              {shipment.status === 1 ? (
                <Button disabled={loading} onClick={() => syncOrStatus(2)}>
                  آماده ارسال
                </Button>
              ) : null}
              {[0, 1, 3].includes(shipment.status) ? (
                <Button
                  disabled={loading}
                  color="error"
                  onClick={() => window.confirm('مرسوله حذف شود؟') && syncOrStatus(80)}
                >
                  حذف مرسوله
                </Button>
              ) : null}
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    );

  return (
    <Card variant="outlined" sx={{ borderRadius: 1 }}>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">ثبت مرسوله تاپین</Typography>
          <TextField
            select
            size="small"
            label="فروشگاه تاپین"
            value={shopId}
            onChange={(event) => setShopId(event.target.value)}
          >
            {options?.shops.map((item) => (
              <MenuItem key={item.id} value={item.id}>
                {item.title}
              </MenuItem>
            ))}
          </TextField>
          {optionsError ? <Alert severity="error">{optionsError}</Alert> : null}
          {productWeight <= 0 ? (
            <Alert severity="warning">وزن محصولات این سفارش ثبت نشده است.</Alert>
          ) : (
            <Typography variant="caption">
              وزن کالا: {productWeight.toLocaleString('fa-IR')} گرم
            </Typography>
          )}
          <Stack
            spacing={1}
            sx={{
              p: 1.25,
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 1,
              bgcolor: 'background.default',
            }}
          >
            <Typography variant="subtitle2" fontWeight={800}>
              وزن هر کالا برای تاپین
            </Typography>
            {invoice.lines.map((line) => {
              const key = line.variantId ?? line.sku;
              const count = Math.max(1, line.quantity ?? line.requestedQty ?? 1);
              const weight = key ? (itemWeights[key] ?? 0) : 0;
              return (
                <Stack
                  key={key || line.id}
                  direction={{ xs: 'column', sm: 'row' }}
                  gap={1}
                  alignItems={{ xs: 'stretch', sm: 'center' }}
                >
                  <Stack sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" fontWeight={700} noWrap title={line.title}>
                      {line.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      تعداد: {count.toLocaleString('fa-IR')} — وزن کل ردیف:{' '}
                      {(weight * count).toLocaleString('fa-IR')} گرم
                    </Typography>
                  </Stack>
                  <TextField
                    size="small"
                    type="number"
                    label="وزن هر عدد (گرم)"
                    value={weight}
                    onChange={(event) => {
                      if (!key) return;
                      setItemWeights((previous) => ({
                        ...previous,
                        [key]: Math.max(0, Math.round(Number(event.target.value) || 0)),
                      }));
                      setQuote(null);
                    }}
                    sx={{ width: { xs: '100%', sm: 180 } }}
                  />
                </Stack>
              );
            })}
          </Stack>
          <TextField
            select
            size="small"
            label="استان"
            value={provinceCode}
            onChange={(event) => {
              setProvinceCode(Number(event.target.value));
              setCityCode(0);
            }}
          >
            <MenuItem value={0}>انتخاب کنید</MenuItem>
            {options?.states.map((item) => (
              <MenuItem key={item.code} value={item.code}>
                {item.title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="شهر"
            value={cityCode}
            onChange={(event) => setCityCode(Number(event.target.value))}
          >
            <MenuItem value={0}>انتخاب کنید</MenuItem>
            {cities.map((item) => (
              <MenuItem key={item.code} value={item.code}>
                {item.title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="ابعاد بسته"
            value={boxId}
            onChange={(event) => setBoxId(Number(event.target.value))}
          >
            <MenuItem value={0}>انتخاب کنید</MenuItem>
            {options?.boxes.map((item) => (
              <MenuItem key={item.pk} value={item.pk}>
                {item.title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            type="number"
            label="وزن بسته‌بندی (گرم)"
            value={packageWeight}
            onChange={(event) => setPackageWeight(Math.max(0, Number(event.target.value)))}
          />
          <TextField
            select
            size="small"
            label="نوع سرویس"
            value={orderType}
            onChange={(event) => setOrderType(Number(event.target.value) as 1 | 3 | 5)}
          >
            <MenuItem value={1}>پیشتاز</MenuItem>
            <MenuItem value={3}>ویژه</MenuItem>
            <MenuItem value={5}>اکسپرس</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="نوع پرداخت"
            value={payType}
            onChange={(event) =>
              (() => {
                const next = event.target.value === '' ? '' : Number(event.target.value);
                setPayType(next);
                if (next !== 1) setHasInsurance(false);
              })()
            }
          >
            <MenuItem value="">مطابق سفارش</MenuItem>
            <MenuItem value={0}>پرداخت در محل COD</MenuItem>
            <MenuItem value={1}>آنلاین</MenuItem>
            <MenuItem value={2}>پس‌کرایه</MenuItem>
            <MenuItem value={3}>ارسال رایگان</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="نوع بسته‌بندی"
            value={packetType}
            onChange={(event) => setPacketType(Number(event.target.value))}
          >
            <MenuItem value={1}>پاکت</MenuItem>
            <MenuItem value={2}>بسته</MenuItem>
            <MenuItem value={3}>پاکت جوف</MenuItem>
          </TextField>
          <TextField
            select
            size="small"
            label="محتوای مرسوله"
            value={contentType}
            onChange={(event) => setContentType(Number(event.target.value))}
          >
            <MenuItem value={1}>عادی</MenuItem>
            <MenuItem value={2}>مایعات</MenuItem>
            <MenuItem value={3}>شکستنی</MenuItem>
          </TextField>
          <FormControlLabel
            control={
              <Switch
                checked={hasInsurance}
                disabled={!insuranceAllowed}
                onChange={(event) => setHasInsurance(event.target.checked)}
              />
            }
            label={insuranceAllowed ? 'بیمه تاپین' : 'بیمه تاپین (فقط پرداخت آنلاین)'}
          />
          <TextField
            size="small"
            type="number"
            label="هزینه بسته‌بندی (تومان)"
            value={packagingPriceToman}
            onChange={(event) => setPackagingPriceToman(Math.max(0, Number(event.target.value)))}
          />
          {payType === 0 ? (
            <TextField
              size="small"
              type="number"
              label="پیش‌پرداخت COD (تومان)"
              value={prePaidPriceToman}
              onChange={(event) => setPrePaidPriceToman(Math.max(0, Number(event.target.value)))}
            />
          ) : null}
          <TextField
            size="small"
            type="number"
            label="کد کارمند"
            value={employeeCode}
            onChange={(event) => setEmployeeCode(Number(event.target.value))}
          />
          <TextField
            size="small"
            type="number"
            label="کد معرف (اختیاری)"
            value={presenterCode}
            onChange={(event) => setPresenterCode(event.target.value)}
          />
          <Stack direction="row" gap={1}>
            <Button
              variant="outlined"
              disabled={!provinceCode || !cityCode || !shopId || loading}
              onClick={loadKiosks}
            >
              دریافت لاکرها
            </Button>
            {kiosks.length ? (
              <TextField
                select
                fullWidth
                size="small"
                label="لاکر مقصد (اختیاری)"
                value={kioskId}
                onChange={(event) =>
                  setKioskId(event.target.value === '' ? '' : Number(event.target.value))
                }
              >
                <MenuItem value="">بدون لاکر</MenuItem>
                {kiosks.map((item) => (
                  <MenuItem key={item.pk} value={item.pk}>
                    {item.company} — {item.address}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}
          </Stack>
          {kioskId !== '' ? (
            <FormControlLabel
              control={
                <Switch
                  checked={parcelTurning}
                  onChange={(event) => setParcelTurning(event.target.checked)}
                />
              }
              label="مرسوله قابلیت چرخش دارد"
            />
          ) : null}
          <TextField
            select
            size="small"
            label="وضعیت ثبت"
            value={registerType}
            onChange={(event) => setRegisterType(Number(event.target.value) as 0 | 1 | 2)}
          >
            <MenuItem value={0}>تحت بررسی</MenuItem>
            <MenuItem value={1}>آماده چاپ</MenuItem>
            <MenuItem value={2}>آماده ارسال</MenuItem>
          </TextField>
          {quote ? (
            <Alert severity="success">
              هزینه کل: {Math.round(quote.total_price / 10).toLocaleString('fa-IR')} تومان — وزن کل:{' '}
              {quote.total_weight?.toLocaleString('fa-IR')} گرم
            </Alert>
          ) : null}
          <Stack direction="row" gap={1}>
            <Button disabled={!ready || loading} variant="outlined" onClick={() => run('quote')}>
              استعلام قیمت
            </Button>
            <Button
              disabled={!ready || loading}
              variant="contained"
              onClick={() => window.confirm('مرسوله در تاپین ثبت شود؟') && run('register')}
            >
              ثبت مرسوله
            </Button>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function TapinShipmentCard(props: { invoice: InvoiceView; onChanged: () => void }) {
  return useTapinShipmentCardView(props);
}
