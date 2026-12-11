'use client';

import { useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Box, LoaderCircle, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { axiosRequest } from '@/utils/axios-request';
import type { ProductFormValues } from '../save-types';

const MAX_MODEL_BYTES = 50 * 1024 * 1024;

export default function Product3DModelField() {
  const { control, setValue } = useFormContext<ProductFormValues>();
  const model = useWatch({ control, name: 'model3d' });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      toast.error('فقط فایل GLB قابل استفاده است.');
      return;
    }
    if (file.size > MAX_MODEL_BYTES) {
      toast.error('حجم مدل سه‌بعدی باید کمتر از ۵۰ مگابایت باشد.');
      return;
    }

    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file, file.name);
      body.append('scope', 'attachment');
      const response = await axiosRequest('/api/media/upload', {
        method: 'POST',
        credentials: 'include',
        body,
      });
      const payload = (await response.json()) as {
        media?: { id?: string; _id?: string };
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || 'آپلود مدل انجام نشد.');
      const mediaId = payload.media?.id ?? payload.media?._id;
      if (!mediaId) throw new Error('شناسه فایل آپلودشده دریافت نشد.');
      setValue(
        'model3d',
        {
          mediaId,
          filename: file.name,
          autoRotate: true,
          initialRotation: 20,
          backgroundColor: '#F7F8FA',
          lightIntensity: 1.2,
        },
        { shouldDirty: true, shouldValidate: true },
      );
      toast.success('مدل سه‌بعدی آماده اتصال به محصول است.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'آپلود مدل انجام نشد.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <Card className="overflow-hidden shadow-none">
      <CardHeader className="border-b bg-muted/20">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Box className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <CardTitle className="text-base">نمایش سه‌بعدی کالا</CardTitle>
            <CardDescription>
              فایل GLB شامل مدل، متریال و بافت‌ها؛ حداکثر ۵۰ مگابایت
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        <input
          ref={inputRef}
          hidden
          type="file"
          accept=".glb,model/gltf-binary"
          aria-label="انتخاب فایل سه‌بعدی GLB"
          onChange={(event) => void upload(event.target.files?.[0])}
        />

        {model?.mediaId ? (
          <>
            <Alert className="border-primary/30 bg-primary/5">
              <Box className="size-4 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <AlertTitle>مدل سه‌بعدی متصل است</AlertTitle>
                <AlertDescription className="break-all" dir="ltr">
                  {model.filename || 'مدل سه‌بعدی محصول'}
                </AlertDescription>
              </div>
            </Alert>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
                جایگزینی فایل
              </Button>
              <Button
                type="button"
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                onClick={() => setValue('model3d', undefined, { shouldDirty: true })}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                حذف از محصول
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <Label htmlFor="model-auto-rotate" className="cursor-pointer leading-5">
                  چرخش خودکار پیش از تعامل کاربر
                </Label>
                <Switch
                  id="model-auto-rotate"
                  checked={model.autoRotate}
                  onChange={(event) =>
                    setValue('model3d.autoRotate', event.target.checked, { shouldDirty: true })
                  }
                  aria-label="چرخش خودکار پیش از تعامل کاربر"
                />
              </div>

              <div className="space-y-2 rounded-lg border p-3">
                <Label htmlFor="model-background-color">رنگ پس‌زمینه</Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="model-background-color"
                    type="color"
                    value={model.backgroundColor}
                    onChange={(event) =>
                      setValue('model3d.backgroundColor', event.target.value, { shouldDirty: true })
                    }
                    className="h-10 w-16 cursor-pointer p-1"
                  />
                  <span className="text-sm font-medium uppercase tabular-nums" dir="ltr">
                    {model.backgroundColor}
                  </span>
                </div>
              </div>

              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="model-initial-rotation">زاویه شروع</Label>
                  <span className="text-sm font-semibold tabular-nums">
                    {model.initialRotation.toLocaleString('fa-IR')} درجه
                  </span>
                </div>
                <input
                  id="model-initial-rotation"
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={model.initialRotation}
                  onChange={(event) =>
                    setValue('model3d.initialRotation', Number(event.target.value), {
                      shouldDirty: true,
                    })
                  }
                  className="h-2 w-full cursor-pointer accent-primary"
                />
              </div>

              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="model-light-intensity">شدت نور</Label>
                  <span className="text-sm font-semibold tabular-nums">
                    {model.lightIntensity.toLocaleString('fa-IR', { minimumFractionDigits: 1 })}
                  </span>
                </div>
                <input
                  id="model-light-intensity"
                  type="range"
                  min={0.2}
                  max={3}
                  step={0.1}
                  value={model.lightIntensity}
                  onChange={(event) =>
                    setValue('model3d.lightIntensity', Number(event.target.value), {
                      shouldDirty: true,
                    })
                  }
                  className="h-2 w-full cursor-pointer accent-primary"
                />
              </div>
            </div>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            {uploading ? 'در حال آپلود مدل...' : 'انتخاب فایل GLB'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
