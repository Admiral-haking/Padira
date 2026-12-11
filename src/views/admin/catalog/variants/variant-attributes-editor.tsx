'use client';

import { useId, useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { VariantResponse } from './type';
import { attributeLabel, attributePriority, attributeText } from './variant-attributes';

type VariantPatch = (id: string, patch: Record<string, unknown>) => Promise<boolean>;

type VariantAttributesEditorProps = {
  item: VariantResponse;
  handlePatch: VariantPatch;
};

type EditableAttribute = { key: string; value: string; multiple: boolean };

export function VariantAttributesEditor({ item, handlePatch }: VariantAttributesEditorProps) {
  const editorId = useId();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<EditableAttribute[]>([]);
  const [saving, setSaving] = useState(false);

  function openEditor() {
    setValues(
      (item.attributeValues ?? [])
        .map(({ key, value }) => ({
          key,
          value: attributeText(value),
          multiple: Array.isArray(value),
        }))
        .sort((a, b) => (attributePriority[a.key] ?? 100) - (attributePriority[b.key] ?? 100)),
    );
    setOpen(true);
  }

  function addAttribute() {
    setValues((prev) => [...prev, { key: '', value: '', multiple: false }]);
  }

  async function save() {
    const cleaned = values
      .map(({ key, value, multiple }) => ({
        key: key.trim(),
        value: multiple
          ? value
              .split(/[،,]/)
              .map((part) => part.trim())
              .filter(Boolean)
          : value.trim(),
      }))
      .filter(({ key, value }) => key && value);
    const keys = new Set<string>();
    if (cleaned.some(({ key }) => keys.has(key) || !keys.add(key))) {
      toast.error('کلید مشخصه‌ها باید یکتا باشد.');
      return;
    }
    setSaving(true);
    try {
      const ok = await handlePatch(item._id, {
        attributeValues: cleaned,
        expectedUpdatedAt: item.updatedAt,
      });
      if (ok) {
        toast.success('مشخصات واریانت ذخیره شد');
        setOpen(false);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" size="sm" variant="link" className="h-auto px-1" onClick={openEditor}>
        <Pencil aria-hidden="true" className="size-3.5" />
        ویرایش مشخصات
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!saving) setOpen(next);
        }}
      >
        <DialogOverlay />
        <DialogContent
          aria-labelledby={`${editorId}-title`}
          className="max-w-xl space-y-4 p-4 sm:p-6"
        >
          <DialogTitle id={`${editorId}-title`}>ویرایش مشخصات واریانت</DialogTitle>
          <div className="space-y-3">
            {values.map((entry, index) => (
              <div
                key={`${entry.key}-${index}`}
                className="grid items-start gap-2 sm:grid-cols-[minmax(150px,1fr)_minmax(0,2fr)_auto]"
              >
                <div className="space-y-1">
                  <Label htmlFor={`${editorId}-key-${index}`}>کلید مشخصه</Label>
                  <Input
                    id={`${editorId}-key-${index}`}
                    value={entry.key}
                    disabled={saving}
                    onChange={(event) =>
                      setValues((prev) =>
                        prev.map((value, rowIndex) =>
                          rowIndex === index ? { ...value, key: event.target.value } : value,
                        ),
                      )
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${editorId}-value-${index}`}>
                    {attributeLabel(entry.key) || 'مقدار'}
                  </Label>
                  <Input
                    id={`${editorId}-value-${index}`}
                    value={entry.value}
                    disabled={saving}
                    onChange={(event) =>
                      setValues((prev) =>
                        prev.map((value, rowIndex) =>
                          rowIndex === index ? { ...value, value: event.target.value } : value,
                        ),
                      )
                    }
                  />
                  {entry.multiple ? (
                    <p className="text-xs text-muted-foreground">
                      برای چند مقدار، با ویرگول جدا کنید.
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  aria-label={`حذف مشخصه ${attributeLabel(entry.key) || index + 1}`}
                  disabled={saving}
                  onClick={() =>
                    setValues((prev) => prev.filter((_, rowIndex) => rowIndex !== index))
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            ))}
            {!values.length && (
              <p className="text-sm text-muted-foreground">
                برای این واریانت مشخصه‌ای ثبت نشده است.
              </p>
            )}
            <Button type="button" variant="outline" onClick={addAttribute} disabled={saving}>
              <Plus aria-hidden="true" />
              افزودن مشخصه
            </Button>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={saving}
            >
              انصراف
            </Button>
            <Button type="button" onClick={() => void save()} disabled={saving}>
              <Save aria-hidden="true" />
              ذخیره
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
