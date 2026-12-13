'use client';

import {
  BellRing,
  LogIn,
  PackageCheck,
  ReceiptText,
  ShoppingBag,
  Star,
  Store,
  Truck,
  type LucideIcon,
} from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SMS_TEMPLATE_PRESETS, type SmsTemplatePreset } from '../sms-template-presets';
import { useTemplateCardController } from './sms-templates-field.template-card-controller';
import { renderTemplateCard } from './sms-templates-field.template-card-view';

export interface SmsTemplatesFieldProps {
  disabled?: boolean;
}

export const GHASEDAK_DOC_URL = 'https://ghasedak.me/docs';

export const TEMPLATE_ICON_MAP: Record<string, LucideIcon> = {
  loginCode: LogIn,
  orderConfirmation: ShoppingBag,
  paymentReceipt: ReceiptText,
  orderProcessing: ShoppingBag,
  shipmentTracking: Truck,
  orderCompleted: PackageCheck,
  reviewRequest: Star,
  stockNotification: BellRing,
  walkInWelcome: Store,
};

export default function SmsTemplatesField({ disabled }: SmsTemplatesFieldProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h3 className="text-base font-semibold">قالب‌های پیامک Ghasedak</h3>
          <p className="max-w-3xl text-sm leading-7 text-muted-foreground">
            برای هر سناریو مشخص کنید کدام قالب Ghasedak استفاده شود و پارامترهای آن با چه داده‌هایی پر
            شوند.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <a href={GHASEDAK_DOC_URL} target="_blank" rel="noopener noreferrer">
            راهنمای Ghasedak
          </a>
        </Button>
      </div>

      <Alert className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground">
        قوانین قالب OTP قاصدک: قالب جدید باید پارامترهایی مثل %Code% داشته باشد؛ قالب قدیمی از
        %param1% تا %param10% استفاده می‌کند. متن قالب باید نام برند/خدمات را داشته باشد و
        پارامترها نباید شامل خط جدید، فاصله، زیرخط یا جداکننده باشند. اگر لینک می‌گذارید، لینک باید
        معتبر و از قبل در قاصدک احراز شده باشد.
      </Alert>

      <div className="grid gap-3 lg:grid-cols-2">
        {SMS_TEMPLATE_PRESETS.map((preset: SmsTemplatePreset) => (
          <TemplateCard key={preset.kind} preset={preset} disabled={disabled} />
        ))}
      </div>
    </div>
  );
}

export interface TemplateCardProps {
  preset: SmsTemplatePreset;
  disabled?: boolean;
}

function TemplateCard({ preset, disabled }: TemplateCardProps) {
  const model = useTemplateCardController({ preset, disabled });
  return renderTemplateCard(model);
}
