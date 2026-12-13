'use client';

import { useState } from 'react';
import { LockKeyhole, Save } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';
import { axiosRequest } from '@/utils/axios-request';

interface EnvironmentSecretEditorProps {
  items: EnvVariableSummary[];
  canEdit: boolean;
  onSaved: () => void | Promise<void>;
}

export default function EnvironmentSecretEditor({
  items,
  canEdit,
  onSaved,
}: EnvironmentSecretEditorProps) {
  const editableItems = items.filter(
    (item) =>
      item.key !== 'SITE_CONFIG_ENCRYPTION_KEY' &&
      (item.siteEditable || item.secret || item.editPolicy === 'secret-store'),
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!editableItems.length) return null;

  async function save(key: string) {
    const value = values[key]?.trim();
    if (!value) {
      setError('برای ذخیره، مقدار جدید را وارد کنید. مقدار قبلی نمایش داده نمی‌شود.');
      return;
    }
    setSavingKey(key);
    setError(null);
    setMessage(null);
    try {
      const response = await axiosRequest('/api/settings/site-config/env', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ key, value }),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
      } | null;
      if (!response.ok || !body?.ok) throw new Error(body?.code || 'SECRET_STORE_UNAVAILABLE');
      setValues((current) => ({ ...current, [key]: '' }));
      setMessage(
        `${key} ذخیره و در runtime اعمال شد؛ restart فقط برای بررسی مستقل process لازم است.`,
      );
      await onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیره secret ناموفق بود.');
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardHeader className="flex flex-row items-center gap-3 border-b px-4 py-4 sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-warning/10 text-warning-foreground">
          <LockKeyhole aria-hidden="true" className="size-5" />
        </span>
        <CardTitle className="text-base font-bold">ویرایش امن تنظیمات و مقدارهای حساس</CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <Alert
          role="note"
          className="border-warning/40 bg-warning/5 leading-7 text-warning-foreground"
        >
          مقدار فعلی secret هرگز نمایش داده نمی‌شود. تنظیمات runtime و مقدارهای غیرحساس بلافاصله
          ذخیره می‌شوند؛ secretها فقط به‌صورت جایگزینی و رمزنگاری‌شده نگهداری می‌شوند.
        </Alert>
        {message ? (
          <Alert role="status" className="border-success/40 bg-success/5 text-success">
            {message}
          </Alert>
        ) : null}
        {error ? (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        ) : null}

        {editableItems.map((item) => {
          const fieldId = `environment-secret-${item.key}`;
          const isSaving = savingKey === item.key;

          return (
            <section
              key={item.key}
              aria-busy={isSaving || undefined}
              className="space-y-3 rounded-xl border bg-background p-3 sm:p-4"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div className="min-w-0 space-y-1">
                  <h3 dir="ltr" className="break-all text-start font-mono text-sm font-bold">
                    {item.key}
                  </h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {item.label} — {item.description}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={
                    item.present
                      ? 'shrink-0 border-success/40 text-success'
                      : 'shrink-0 border-warning/40 text-warning-foreground'
                  }
                >
                  {item.present ? 'تنظیم‌شده' : 'تنظیم‌نشده'}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor={fieldId}>مقدار جدید</Label>
                  <Input
                    id={fieldId}
                    dir="ltr"
                    type={item.secret ? 'password' : 'text'}
                    autoComplete="new-password"
                    value={values[item.key] ?? ''}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [item.key]: event.target.value }))
                    }
                    disabled={!canEdit || savingKey !== null}
                    aria-label={`مقدار جدید ${item.label}`}
                  />
                  <p className="text-xs leading-5 text-muted-foreground">
                    {item.secret
                      ? 'مقدار قبلی قابل مشاهده نیست؛ خالی‌گذاشتن یعنی بدون تغییر.'
                      : `مقدار فعلی: ${item.value || 'تنظیم نشده'}`}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 sm:min-w-[170px]"
                  onClick={() => void save(item.key)}
                  disabled={!canEdit || savingKey !== null || !values[item.key]?.trim()}
                >
                  <Save aria-hidden="true" className="size-4" />
                  {isSaving ? 'در حال ذخیره...' : 'ذخیره مقدار جدید'}
                </Button>
              </div>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}
