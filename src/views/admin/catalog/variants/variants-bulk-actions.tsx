'use client';

import { Button } from '@mui/material';

type VariantsBulkActionsProps = {
  busy: boolean;
  selectedCount: number;
  onSelectAllFiltered: () => void | Promise<void>;
  onExport: () => void;
  onExportXlsx: () => void;
  onOpenEdit: () => void;
  onResync: () => void | Promise<unknown>;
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
  onResync,
  onApplyActive,
  onOpenConfirm,
}: VariantsBulkActionsProps) {
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        color="info"
        disabled={busy}
        onClick={() => void onSelectAllFiltered()}
      >
        انتخاب همه نتایج فیلتر
      </Button>
      <Button
        size="small"
        variant="outlined"
        disabled={busy || selectedCount === 0}
        onClick={onExport}
      >
        خروجی CSV
      </Button>
      <Button
        size="small"
        variant="outlined"
        disabled={busy || selectedCount === 0}
        onClick={onExportXlsx}
      >
        خروجی Excel
      </Button>
      <Button
        size="small"
        variant="contained"
        color="secondary"
        disabled={busy}
        onClick={onOpenEdit}
      >
        ویرایش گروهی
      </Button>
      <Button
        size="small"
        variant="outlined"
        color="info"
        disabled={busy || selectedCount === 0}
        onClick={() => void onResync()}
      >
        رفع مغایرت و ارسال مجدد
      </Button>
      <Button
        size="small"
        variant="outlined"
        color="inherit"
        disabled={busy}
        onClick={() => onApplyActive(true)}
      >
        فعال‌سازی
      </Button>
      <Button
        size="small"
        variant="outlined"
        color="error"
        disabled={busy}
        onClick={() => onOpenConfirm({ active: false })}
      >
        غیرفعال‌سازی
      </Button>
    </>
  );
}
