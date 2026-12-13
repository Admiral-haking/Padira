'use client';

import { Banknote, CreditCard, LoaderCircle, Mail, Truck } from 'lucide-react';
import { useEffect } from 'react';
import { Alert as ShadcnAlert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

import { useCart } from '@/hooks/cart/useCart';
import { useTransportOptions, type TransportOption } from '@/hooks/cart/useTransportOptions';

type ShippingPaymentMethod = 'online' | 'on_delivery';

const shippingPaymentOptions = [
  {
    value: 'online',
    label: 'همراه مبلغ کالا',
    helper: 'هزینه ارسال هم در پرداخت نهایی محاسبه می‌شود.',
    icon: <CreditCard className="size-4" aria-hidden="true" />,
  },
  {
    value: 'on_delivery',
    label: 'به مأمور ارسال',
    helper: 'فقط هزینه ارسال را هنگام تحویل می‌پردازید.',
    icon: <Banknote className="size-4" aria-hidden="true" />,
  },
] as const;

function CarrierOptionList({
  options,
  selectedCarrier,
  value,
  singleOption,
  onSelect,
}: {
  options: TransportOption[];
  selectedCarrier?: TransportOption;
  value: string;
  singleOption: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={onSelect}
      name="carrier"
      aria-label="روش ارسال"
      className="gap-2"
    >
      {options.map((carrier) => {
        const selected =
          selectedCarrier?.id === carrier.id || (singleOption && carrier.id === value);
        const isPost = /پست|post|postal/i.test(carrier.name);
        return (
          <label
            key={carrier.id}
            className={`flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-right transition-colors ${
              selected
                ? 'border-emerald-600/70 bg-emerald-50/70'
                : 'border-border bg-card hover:border-emerald-600/40 hover:bg-muted/40'
            }`}
          >
            <RadioGroupItem value={carrier.id} aria-label={carrier.name} className="order-last" />
            <span
              className={`grid size-[34px] shrink-0 place-items-center rounded-lg ${
                selected ? 'bg-emerald-100 text-emerald-700' : 'bg-muted text-muted-foreground'
              }`}
            >
              {isPost ? (
                <Mail className="size-4" aria-hidden="true" />
              ) : (
                <Truck className="size-4" aria-hidden="true" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-extrabold">{carrier.name}</span>
              {selected && !singleOption ? (
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  روش انتخاب‌شده برای ارسال
                </span>
              ) : null}
            </span>
            {singleOption ? (
              <Badge variant="outline" className="border-emerald-600/50 text-emerald-700">
                خودکار
              </Badge>
            ) : null}
          </label>
        );
      })}
    </RadioGroup>
  );
}

function ShippingPaymentList({
  paymentMethod,
  onSelect,
}: {
  paymentMethod: ShippingPaymentMethod;
  onSelect: (value: ShippingPaymentMethod) => void;
}) {
  return (
    <fieldset className="w-full border-0 p-0">
      <div className="mb-2 space-y-1">
        <p className="text-sm font-extrabold">زمان پرداخت هزینه ارسال</p>
        <p className="text-xs leading-5 text-muted-foreground">
          این انتخاب فقط مربوط به هزینه ارسال است؛ درگاه پرداخت مبلغ کالا در مرحله بعد انتخاب
          می‌شود.
        </p>
      </div>
      <RadioGroup
        value={paymentMethod}
        onValueChange={(value) => onSelect(value as ShippingPaymentMethod)}
        name="shipping-payment-method"
        aria-label="پرداخت هزینه ارسال"
        className="grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {shippingPaymentOptions.map((option) => {
          const selected = paymentMethod === option.value;
          return (
            <label
              key={option.value}
              className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-right transition-colors ${
                selected
                  ? 'border-primary/70 bg-primary/10'
                  : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40'
              }`}
            >
              <RadioGroupItem
                value={option.value}
                aria-label={option.label}
                className="order-last"
              />
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                  selected ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
                }`}
              >
                {option.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold leading-5">{option.label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {option.helper}
                </span>
              </span>
            </label>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}

export default function CarrierSelect() {
  const { state, setTransportId, setShippingPaymentMethod } = useCart();
  const { options, isLoading, error } = useTransportOptions();

  const value = state.transportId ?? '';
  const paymentMethod = (state.shippingPaymentMethod ?? 'online') as ShippingPaymentMethod;
  const hasOptions = options.length > 0;
  const singleOption = options.length === 1;
  const selectedCarrier = options.find((carrier) => carrier.id === value);

  useEffect(() => {
    if (isLoading) return;
    if (!hasOptions) {
      if (value) setTransportId(null);
      return;
    }
    if (options.some((carrier) => carrier.id === value)) return;
    setTransportId(options[0].id);
  }, [isLoading, hasOptions, options, setTransportId, value]);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 p-3 text-sm text-muted-foreground"
      >
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        <span>در حال دریافت روش‌های ارسال...</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <ShadcnAlert
          role="alert"
          className="rounded-xl border-destructive/30 bg-destructive/5 text-destructive"
        >
          خطا در دریافت روش‌های ارسال؛ لطفاً صفحه را دوباره بارگیری کنید.
        </ShadcnAlert>
      ) : !hasOptions ? (
        <ShadcnAlert className="rounded-xl border-primary/20 bg-primary/5 text-foreground">
          فعلاً روشی برای ارسال ثبت نشده است.
        </ShadcnAlert>
      ) : (
        <CarrierOptionList
          options={options}
          selectedCarrier={selectedCarrier}
          value={value}
          singleOption={singleOption}
          onSelect={setTransportId}
        />
      )}
      {hasOptions ? (
        <ShippingPaymentList
          paymentMethod={paymentMethod}
          onSelect={(method) => setShippingPaymentMethod(method)}
        />
      ) : null}
    </div>
  );
}
