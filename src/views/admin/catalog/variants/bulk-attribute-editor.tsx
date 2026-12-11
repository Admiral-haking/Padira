'use client';

import { useId } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type BulkAttributeEditorProps = {
  attributeKey: string;
  attributeValue: string;
  multiple: boolean;
  disabled?: boolean;
  onKeyChange: (value: string) => void;
  onValueChange: (value: string) => void;
  onMultipleChange: (value: boolean) => void;
};

export function BulkAttributeEditor({
  attributeKey,
  attributeValue,
  multiple,
  disabled = false,
  onKeyChange,
  onValueChange,
  onMultipleChange,
}: BulkAttributeEditorProps) {
  const editorId = useId();

  return (
    <section className="rounded-xl border border-success/30 bg-success/5 p-3">
      <h3 className="mb-2 text-sm font-bold">مشخصهٔ مشترک برای همهٔ انتخاب‌ها</h3>
      <div className="mb-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-1">
          <Label htmlFor={`${editorId}-key`}>کلید مشخصه</Label>
          <Input
            id={`${editorId}-key`}
            placeholder="مثلاً size یا material"
            value={attributeKey}
            onChange={(event) => onKeyChange(event.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${editorId}-value`}>مقدار</Label>
          <Input
            id={`${editorId}-value`}
            placeholder="مثلاً فری سایز یا چرم"
            value={attributeValue}
            onChange={(event) => onValueChange(event.target.value)}
            disabled={disabled}
          />
        </div>
        <div className="flex min-h-11 items-center gap-2 sm:min-w-[120px]">
          <Checkbox
            id={`${editorId}-multiple`}
            checked={multiple}
            onChange={(event) => onMultipleChange(event.target.checked)}
            disabled={disabled}
          />
          <Label htmlFor={`${editorId}-multiple`}>چندمقداری</Label>
        </div>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        فقط همان کلید جایگزین یا اضافه می‌شود؛ در حالت چندمقداری، مقدارها را با ویرگول جدا کنید.
      </p>
    </section>
  );
}
