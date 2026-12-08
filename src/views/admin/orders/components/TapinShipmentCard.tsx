'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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

const CONTROL_CLASS =
  'h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <Field label={label}>
      <select
        className={CONTROL_CLASS}
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
      >
        {children}
      </select>
    </Field>
  );
}

function NumberField({
  label,
  value,
  onChange,
  dir,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  dir?: 'ltr' | 'rtl';
}) {
  return (
    <Field label={label}>
      <Input
        className="h-10"
        type="number"
        value={value}
        min={0}
        dir={dir}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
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
  if (shipment) {
    return (
      <Card className="rounded-lg">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>مرسوله تاپین</CardTitle>
            <Badge>{STATUS_LABELS[shipment.status] ?? `وضعیت ${shipment.status}`}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm">
            شناسه: <span dir="ltr">{shipment.orderId}</span>
          </p>
          <p className="text-sm">
            بارکد: <span dir="ltr">{shipment.barcode || 'هنوز صادر نشده'}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={loading} variant="outline" onClick={() => syncOrStatus()}>
              به‌روزرسانی
            </Button>
            {[0, 1, 100, -1].includes(shipment.status) && shipment.provinceCode ? (
              <Button disabled={loading} variant="outline" onClick={updateShipment}>
                ارسال ویرایش‌ها به تاپین
              </Button>
            ) : null}
            {shipment.barcode ? (
              <Button asChild variant="outline">
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={`/api/admin/tapin/shipments/${invoice.id}/label`}
                >
                  چاپ لیبل
                </a>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <a
                target="_blank"
                rel="noreferrer"
                href={`/api/admin/tapin/shipments/${invoice.id}/invoice`}
              >
                فاکتور تاپین
              </a>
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
                variant="destructive"
                onClick={() => window.confirm('مرسوله حذف شود؟') && syncOrStatus(80)}
              >
                حذف مرسوله
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>ثبت مرسوله تاپین</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SelectField label="فروشگاه تاپین" value={shopId} onChange={setShopId}>
          <option value="">انتخاب کنید</option>
          {options?.shops.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </SelectField>
        {optionsError ? (
          <Alert className="border-destructive/40 bg-destructive/10 text-destructive">
            {optionsError}
          </Alert>
        ) : null}
        {productWeight <= 0 ? (
          <Alert className="border-warning/40 bg-warning/10 text-warning-foreground">
            وزن محصولات این سفارش ثبت نشده است.
          </Alert>
        ) : (
          <p className="text-xs text-muted-foreground">
            وزن کالا: {productWeight.toLocaleString('fa-IR')} گرم
          </p>
        )}
        <div className="space-y-3 rounded-md border bg-muted/20 p-3">
          <h3 className="text-sm font-extrabold">وزن هر کالا برای تاپین</h3>
          {invoice.lines.map((line) => {
            const key = line.variantId ?? line.sku;
            const count = Math.max(1, line.quantity ?? line.requestedQty ?? 1);
            const weight = key ? (itemWeights[key] ?? 0) : 0;
            return (
              <div key={key || line.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold" title={line.title}>
                    {line.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    تعداد: {count.toLocaleString('fa-IR')} — وزن کل ردیف:{' '}
                    {(weight * count).toLocaleString('fa-IR')} گرم
                  </p>
                </div>
                <NumberField
                  label="وزن هر عدد (گرم)"
                  value={weight}
                  onChange={(next) => {
                    if (!key) return;
                    setItemWeights((previous) => ({
                      ...previous,
                      [key]: Math.max(0, Math.round(Number(next) || 0)),
                    }));
                    setQuote(null);
                  }}
                  dir="ltr"
                />
              </div>
            );
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="استان"
            value={provinceCode}
            onChange={(next) => {
              setProvinceCode(Number(next));
              setCityCode(0);
            }}
          >
            <option value="0">انتخاب کنید</option>
            {options?.states.map((item) => (
              <option key={item.code} value={item.code}>
                {item.title}
              </option>
            ))}
          </SelectField>
          <SelectField label="شهر" value={cityCode} onChange={(next) => setCityCode(Number(next))}>
            <option value="0">انتخاب کنید</option>
            {cities.map((item) => (
              <option key={item.code} value={item.code}>
                {item.title}
              </option>
            ))}
          </SelectField>
          <SelectField label="ابعاد بسته" value={boxId} onChange={(next) => setBoxId(Number(next))}>
            <option value="0">انتخاب کنید</option>
            {options?.boxes.map((item) => (
              <option key={item.pk} value={item.pk}>
                {item.title}
              </option>
            ))}
          </SelectField>
          <NumberField
            label="وزن بسته‌بندی (گرم)"
            value={packageWeight}
            onChange={(next) => setPackageWeight(Math.max(0, Number(next)))}
            dir="ltr"
          />
          <SelectField
            label="نوع سرویس"
            value={orderType}
            onChange={(next) => setOrderType(Number(next) as 1 | 3 | 5)}
          >
            <option value="1">پیشتاز</option>
            <option value="3">ویژه</option>
            <option value="5">اکسپرس</option>
          </SelectField>
          <SelectField
            label="نوع پرداخت"
            value={payType}
            onChange={(next) => {
              const value = next === '' ? '' : Number(next);
              setPayType(value);
              if (value !== 1) setHasInsurance(false);
            }}
          >
            <option value="">مطابق سفارش</option>
            <option value="0">پرداخت در محل COD</option>
            <option value="1">آنلاین</option>
            <option value="2">پس‌کرایه</option>
            <option value="3">ارسال رایگان</option>
          </SelectField>
          <SelectField
            label="نوع بسته‌بندی"
            value={packetType}
            onChange={(next) => setPacketType(Number(next))}
          >
            <option value="1">پاکت</option>
            <option value="2">بسته</option>
            <option value="3">پاکت جوف</option>
          </SelectField>
          <SelectField
            label="محتوای مرسوله"
            value={contentType}
            onChange={(next) => setContentType(Number(next))}
          >
            <option value="1">عادی</option>
            <option value="2">مایعات</option>
            <option value="3">شکستنی</option>
          </SelectField>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <Switch
            checked={hasInsurance}
            disabled={!insuranceAllowed}
            onChange={(event) => setHasInsurance(event.target.checked)}
          />
          {insuranceAllowed ? 'بیمه تاپین' : 'بیمه تاپین (فقط پرداخت آنلاین)'}
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberField
            label="هزینه بسته‌بندی (تومان)"
            value={packagingPriceToman}
            onChange={(next) => setPackagingPriceToman(Math.max(0, Number(next)))}
            dir="ltr"
          />
          {payType === 0 ? (
            <NumberField
              label="پیش‌پرداخت COD (تومان)"
              value={prePaidPriceToman}
              onChange={(next) => setPrePaidPriceToman(Math.max(0, Number(next)))}
              dir="ltr"
            />
          ) : null}
          <NumberField
            label="کد کارمند"
            value={employeeCode}
            onChange={(next) => setEmployeeCode(Number(next))}
            dir="ltr"
          />
          <NumberField
            label="کد معرف (اختیاری)"
            value={presenterCode}
            onChange={setPresenterCode}
            dir="ltr"
          />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Button
            type="button"
            variant="outline"
            disabled={!provinceCode || !cityCode || !shopId || loading}
            onClick={loadKiosks}
          >
            دریافت لاکرها
          </Button>
          {kiosks.length ? (
            <div className="min-w-0 flex-1">
              <SelectField
                label="لاکر مقصد (اختیاری)"
                value={kioskId}
                onChange={(next) => setKioskId(next === '' ? '' : Number(next))}
              >
                <option value="">بدون لاکر</option>
                {kiosks.map((item) => (
                  <option key={item.pk} value={item.pk}>
                    {item.company} — {item.address}
                  </option>
                ))}
              </SelectField>
            </div>
          ) : null}
        </div>
        {kioskId !== '' ? (
          <label className="flex items-center gap-3 text-sm">
            <Switch
              checked={parcelTurning}
              onChange={(event) => setParcelTurning(event.target.checked)}
            />
            مرسوله قابلیت چرخش دارد
          </label>
        ) : null}
        <SelectField
          label="وضعیت ثبت"
          value={registerType}
          onChange={(next) => setRegisterType(Number(next) as 0 | 1 | 2)}
        >
          <option value="0">تحت بررسی</option>
          <option value="1">آماده چاپ</option>
          <option value="2">آماده ارسال</option>
        </SelectField>
        {quote ? (
          <Alert className="border-success/40 bg-success/10 text-success-foreground">
            هزینه کل: {Math.round(quote.total_price / 10).toLocaleString('fa-IR')} تومان — وزن کل:{' '}
            {quote.total_weight?.toLocaleString('fa-IR')} گرم
          </Alert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button disabled={!ready || loading} variant="outline" onClick={() => run('quote')}>
            استعلام قیمت
          </Button>
          <Button
            disabled={!ready || loading}
            onClick={() => window.confirm('مرسوله در تاپین ثبت شود؟') && run('register')}
          >
            ثبت مرسوله
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TapinShipmentCard(props: { invoice: InvoiceView; onChanged: () => void }) {
  return useTapinShipmentCardView(props);
}
