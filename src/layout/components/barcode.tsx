'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, LoaderCircle, QrCode, Trash2, X } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';

type IPrefix = {
  name: string;
  prefix: string;
  last: number;
};

function formatBarcode(prefix: string, value: number) {
  return `${prefix}-${Math.max(0, value).toString().padStart(6, '0')}`;
}

async function copyText(text: string) {
  if (window.navigator.clipboard?.writeText) {
    try {
      await window.navigator.clipboard.writeText(text);
      return;
    } catch {
      // Clipboard API can fail outside secure contexts; fall back to execCommand.
    }
  }

  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', 'true');
  input.style.position = 'fixed';
  input.style.insetInlineStart = '-9999px';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(input);
  if (!copied) throw new Error('copy_failed');
}

type BarcodeFinderProps = {
  globalListener?: boolean;
};

export default function BarcodeFinder({ globalListener = true }: BarcodeFinderProps) {
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [prefixes, setPrefixes] = useState<IPrefix[]>();
  const [form, setForm] = useState<Omit<IPrefix, 'last'>>({ name: '', prefix: '' });

  const load = useCallback(() => {
    setLoading(true);
    axios
      .get('/api/barcode')
      .then((res) => setPrefixes(res.data))
      .catch(() => {
        toast.error('دریافت پیش‌شماره‌های بارکد انجام نشد.');
        setPrefixes([]);
      })
      .finally(() => setLoading(false));
  }, []);

  function save() {
    setLoading(true);
    axios
      .post('/api/barcode', form)
      .then(() => {
        load();
        setForm({ name: '', prefix: '' });
      })
      .catch(() => toast.error('ثبت پیش‌شمارهٔ جدید انجام نشد.'))
      .finally(() => setLoading(false));
  }

  async function copyNextBarcode(item: IPrefix) {
    setLoading(true);
    try {
      const { data } = await axios.patch('/api/barcode', {
        prefix: item.prefix,
        inc: 1,
      });
      const nextCode =
        Array.isArray(data?.codes) && data.codes.length
          ? String(data.codes[0])
          : formatBarcode(
              String(data?.prefix || item.prefix),
              Number(data?.start || item.last + 1),
            );

      await copyText(nextCode);
      toast.success(`کد ${nextCode} کپی شد و بارکد بعدی آماده است.`);
      load();
    } catch {
      toast.error('کپی یا رزرو بارکد بعدی انجام نشد.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const timer = setInterval(load, 15e3);
    return () => clearInterval(timer);
  }, [load, open]);

  useEffect(() => {
    if (!globalListener) return undefined;
    const openBarcode = () => setOpen(true);
    window.addEventListener('admin:open-barcode', openBarcode);
    return () => window.removeEventListener('admin:open-barcode', openBarcode);
  }, [globalListener]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="بارکدگیری"
        title="بارکدگیری"
        onClick={() => setOpen(true)}
      >
        <QrCode aria-hidden="true" />
      </Button>

      {mounted
        ? createPortal(
            <>
              <DialogOverlay className="z-[1200]" />
              <DialogContent
                aria-labelledby={dialogTitleId}
                aria-describedby={dialogDescriptionId}
                className="z-[1201] max-h-[85vh] max-w-xl overflow-y-auto p-5 sm:p-6"
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <DialogTitle id={dialogTitleId} className="text-xl">
                      مدیریت بارکدها
                    </DialogTitle>
                    <DialogDescription id={dialogDescriptionId}>
                      پیش‌شماره‌ها را مدیریت و بارکد بعدی را کپی کنید.
                    </DialogDescription>
                  </div>
                  <DialogClose asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label="بستن پنجره">
                      <X aria-hidden="true" />
                    </Button>
                  </DialogClose>
                </div>

                {loading ? (
                  <div
                    role="status"
                    className="mb-4 flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    <span>در حال به‌روزرسانی…</span>
                  </div>
                ) : null}

                <div className="space-y-3">
                  {prefixes?.map((item) => (
                    <div
                      key={item.prefix}
                      className="flex flex-wrap items-center gap-2 rounded-lg border p-3"
                    >
                      <Badge variant="secondary" className="max-w-full truncate">
                        {item.name}
                      </Badge>
                      <code
                        dir="ltr"
                        className="rounded-md border bg-muted/50 px-2 py-1 text-xs text-foreground"
                      >
                        {formatBarcode(item.prefix, item.last + 1)}
                      </code>
                      <div className="min-w-4 flex-1" />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`کپی بارکد بعدی برای ${item.name}`}
                        title="کپی و رزرو بارکد بعدی"
                        disabled={loading}
                        onClick={() => void copyNextBarcode(item)}
                      >
                        <Copy aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`حذف پیش‌شمارهٔ ${item.name}`}
                        title="حذف پیش‌شماره"
                        disabled={loading}
                        onClick={() => {
                          setLoading(true);
                          axios
                            .delete('/api/barcode', { params: { prefix: item.prefix } })
                            .then(() => {
                              load();
                              setForm({ name: '', prefix: '' });
                            })
                            .catch(() => toast.error('حذف پیش‌شماره انجام نشد.'))
                            .finally(() => setLoading(false));
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ))}

                  {prefixes?.length === 0 ? (
                    <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                      هنوز پیش‌شماره‌ای ثبت نشده است.
                    </p>
                  ) : null}
                </div>

                <Separator className="my-6" />

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-2 text-sm font-medium">
                    نام
                    <Input
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                      autoComplete="off"
                    />
                  </label>
                  <label className="grid gap-2 text-sm font-medium">
                    پیش‌شماره
                    <Input
                      dir="ltr"
                      value={form.prefix}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, prefix: event.target.value }))
                      }
                      autoComplete="off"
                    />
                  </label>
                </div>
                <Button type="button" className="mt-4 w-full" disabled={loading} onClick={save}>
                  ایجاد پیش‌شماره
                </Button>
              </DialogContent>
            </>,
            document.body,
          )
        : null}
    </Dialog>
  );
}
