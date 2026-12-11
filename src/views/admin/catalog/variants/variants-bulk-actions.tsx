'use client';

import { Button } from '@/components/ui/button';

type VariantsBulkActionsProps = {
  busy: boolean;
  selectedCount: number;
  onSelectAllFiltered: () => void | Promise<void>;
  onExport: () => void;
  onExportXlsx: () => void;
  onOpenEdit: () => void;
  onApplyActive: (active: boolean) => void;
  onOpenConfirm: (value: { active: boolean }) => void;
};

export function VariantsBulkActions({
  busy,
  selectedCount,
  onSelectAllFiltered,
  onExport,
  onExportXlsx,
  onOpenEdit,
  onApplyActive,
  onOpenConfirm,
}: VariantsBulkActionsProps) {
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => void onSelectAllFiltered()}
        className="border-sky-600/30 text-sky-700 hover:bg-sky-50 hover:text-sky-800"
      >
        انتخاب همه نتایج فیلتر
      </Button>
      <Button size="sm" variant="outline" disabled={busy || selectedCount === 0} onClick={onExport}>
        خروجی CSV
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={busy || selectedCount === 0}
        onClick={onExportXlsx}
      >
        خروجی Excel
      </Button>
      <Button size="sm" variant="secondary" disabled={busy} onClick={onOpenEdit}>
        ویرایش گروهی
      </Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => onApplyActive(true)}>
        فعال‌سازی
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={() => onOpenConfirm({ active: false })}
        className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        غیرفعال‌سازی
      </Button>
    </>
  );
}
