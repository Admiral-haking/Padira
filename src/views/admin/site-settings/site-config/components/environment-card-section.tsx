'use client';

import {
  BrainCircuit,
  CreditCard,
  Database,
  Globe,
  Hammer,
  LockKeyhole,
  MessageSquare,
  Network,
  Phone,
  Wifi,
  type LucideIcon,
} from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';

type Tone = 'primary' | 'secondary' | 'success' | 'warning' | 'info';

export type EnvironmentCategoryMeta = {
  label: string;
  icon: LucideIcon;
  tone: Tone;
};

export const ENV_CATEGORY_META: Record<string, EnvironmentCategoryMeta> = {
  core: { label: 'پیکربندی عمومی', icon: Globe, tone: 'primary' },
  database: { label: 'دیتابیس', icon: Database, tone: 'secondary' },
  auth: { label: 'احراز هویت', icon: LockKeyhole, tone: 'warning' },
  payments: { label: 'پرداخت', icon: CreditCard, tone: 'success' },
  marketplaces: { label: 'مارکت‌پلیس‌ها', icon: Network, tone: 'info' },
  notifications: { label: 'پیامک و اعلان', icon: MessageSquare, tone: 'info' },
  ai: { label: 'هوش مصنوعی', icon: BrainCircuit, tone: 'secondary' },
  voice: { label: 'تماس و مرکز تلفن', icon: Phone, tone: 'secondary' },
  network: { label: 'شبکه و پروکسی', icon: Wifi, tone: 'secondary' },
  operations: { label: 'عملیات و استقرار', icon: Hammer, tone: 'warning' },
};

const toneClasses: Record<Tone, string> = {
  primary: 'bg-primary/10 text-primary',
  secondary: 'bg-secondary text-secondary-foreground',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning-foreground',
  info: 'bg-accent/10 text-accent-foreground',
};

interface EnvironmentCardSectionProps {
  category: string;
  items: EnvVariableSummary[];
}

export default function EnvironmentCardSection({ category, items }: EnvironmentCardSectionProps) {
  const meta = ENV_CATEGORY_META[category] ?? ENV_CATEGORY_META.core;
  const Icon = meta.icon;

  return (
    <Card className="h-full gap-0 rounded-xl border-border p-0 shadow-none">
      <CardHeader className="flex flex-row items-center gap-2 px-4 py-4">
        <span className={`grid size-9 place-items-center rounded-lg ${toneClasses[meta.tone]}`}>
          <Icon aria-hidden="true" className="size-[18px]" />
        </span>
        <CardTitle className="text-sm font-bold">{meta.label}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-4">
        {items.map((env) => {
          const status = env.status ?? (env.present ? 'ok' : 'error');
          const isError = status === 'error';
          const isWarning = status === 'warning';
          const statusClass = isError
            ? 'border-destructive/40 text-destructive'
            : isWarning
              ? 'border-warning/40 text-warning-foreground'
              : 'border-success/40 text-success';

          return (
            <section key={env.key} className="space-y-2 border-s-2 border-border ps-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold">{env.label}</h3>
                <Badge variant="outline" className={statusClass}>
                  {isError ? 'نیاز به اصلاح' : isWarning ? 'هشدار' : 'سالم'}
                </Badge>
                {env.optional ? (
                  <Badge variant="outline" className="text-muted-foreground">
                    اختیاری
                  </Badge>
                ) : null}
              </div>

              <p className="text-sm leading-6 text-muted-foreground">{env.description}</p>

              {env.issues?.length ? (
                <Alert
                  role="alert"
                  className={
                    isError
                      ? 'border-destructive/40 bg-destructive/5 py-2 text-destructive'
                      : 'border-warning/40 bg-warning/5 py-2 text-warning-foreground'
                  }
                >
                  {env.issues.join(' ')}
                </Alert>
              ) : null}

              {env.example ? (
                <p className="text-xs leading-5 text-muted-foreground">مثال: {env.example}</p>
              ) : null}
              {env.aliases?.length ? (
                <p dir="ltr" className="break-all text-start text-xs text-muted-foreground">
                  aliases: {env.aliases.join(', ')}
                </p>
              ) : null}
              {env.sourceKey && env.sourceKey !== env.key ? (
                <p dir="ltr" className="break-all text-start text-xs text-warning-foreground">
                  active source: {env.sourceKey}
                </p>
              ) : null}
              {env.callbackUrl ? (
                <p dir="ltr" className="break-all text-start text-xs text-primary">
                  callback: {env.callbackUrl}
                </p>
              ) : null}
              {env.secret ? (
                <p dir="ltr" className="break-all text-start font-mono text-xs">
                  {env.maskedValue ?? '***'}
                </p>
              ) : env.value ? (
                <p dir="ltr" className="break-all text-start font-mono text-xs">
                  {env.value}
                </p>
              ) : null}
              <p className="text-xs leading-5 text-muted-foreground">
                {env.secret || env.editPolicy === 'secret-store'
                  ? 'نحوهٔ تنظیم: فقط secret store سرور'
                  : 'نحوهٔ تنظیم: ENV سرور؛ اعمال پس از راه‌اندازی مجدد'}
              </p>
            </section>
          );
        })}
        <Separator />
      </CardContent>
    </Card>
  );
}
