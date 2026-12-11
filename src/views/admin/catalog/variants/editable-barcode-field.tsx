'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, LoaderCircle, X } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { copyTextToClipboard } from '@/utils/clipboard';
import { normalizeBarcodeInput } from '@/utils/barcode-input';
import type { VariantResponse } from './type';

type EditableBarcodeFieldProps = {
  item: VariantResponse;
  handlePatch: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
};

export function EditableBarcodeField({ item, handlePatch }: EditableBarcodeFieldProps) {
  const savedValue = item.barcode ?? '';
  const [value, setValue] = useState(savedValue);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => {
    if (!savingRef.current) setValue(savedValue);
  }, [savedValue]);

  const normalized = normalizeBarcodeInput(value);
  const dirty = normalized !== savedValue;
  async function commit() {
    if (savingRef.current) return;
    if (!dirty) {
      if (value !== normalized) setValue(normalized);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setValue(normalized);
    try {
      const saved = await handlePatch(item._id, { barcode: normalized });
      if (!saved) setValue(savedValue);
    } catch {
      setValue(savedValue);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="relative w-full min-w-0 md:min-w-[146px] md:max-w-[208px]">
      <Input
        type="text"
        value={value}
        placeholder="بارکد"
        disabled={saving}
        dir="ltr"
        aria-label={`ویرایش بارکد ${item.displayName}`}
        onChange={(event) => setValue(normalizeBarcodeInput(event.target.value))}
        onBlur={() => void commit()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void commit();
          }
          if (event.key === 'Escape') {
            event.preventDefault();
            setValue(savedValue);
          }
        }}
        className="h-8 min-w-0 rounded-none border-0 border-b border-border bg-transparent ps-[5.25rem] pe-1 text-left text-xs shadow-none focus-visible:border-primary focus-visible:ring-0"
      />

      <div className="absolute bottom-0 left-0 flex h-8 items-center gap-0.5">
        {saving ? (
          <span
            role="status"
            aria-label="در حال ثبت بارکد"
            className="grid size-7 place-items-center"
          >
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          </span>
        ) : (
          <>
            {dirty && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-sm"
                title="ثبت بارکد"
                aria-label={`ثبت بارکد ${item.displayName}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void commit()}
              >
                <Check aria-hidden="true" className="size-4" />
              </Button>
            )}
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 rounded-sm"
                title="پاک‌کردن بارکد"
                aria-label={`پاک‌کردن بارکد ${item.displayName}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setValue('')}
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 rounded-sm"
              title={savedValue ? 'کپی کد محصول' : 'بارکدی برای کپی وجود ندارد'}
              disabled={!savedValue}
              aria-label={`کپی کد محصول ${item.displayName}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                copyTextToClipboard(savedValue)
                  .then(() => toast.success('کد محصول کپی شد'))
                  .catch(() => toast.error('کپی انجام نشد'))
              }
            >
              <Copy aria-hidden="true" className="size-4" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
