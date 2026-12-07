'use client';

import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { AddRounded, DeleteOutlineRounded, EditRounded, SaveRounded } from '@mui/icons-material';
import { toast } from 'sonner';

import type { VariantResponse } from './type';
import { attributeLabel, attributePriority, attributeText } from './variant-attributes';

type VariantPatch = (id: string, patch: Record<string, unknown>) => Promise<boolean>;

type VariantAttributesEditorProps = {
  item: VariantResponse;
  handlePatch: VariantPatch;
};

type EditableAttribute = { key: string; value: string; multiple: boolean };

export function VariantAttributesEditor({ item, handlePatch }: VariantAttributesEditorProps) {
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
      <Button
        size="small"
        variant="text"
        startIcon={<EditRounded fontSize="small" />}
        onClick={openEditor}
      >
        ویرایش مشخصات
      </Button>
      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>ویرایش مشخصات واریانت</DialogTitle>
        <DialogContent dividers>
          <Stack gap={1.25} sx={{ pt: 0.5 }}>
            {values.map((entry, index) => (
              <Stack key={`${entry.key}-${index}`} direction={{ xs: 'column', sm: 'row' }} gap={1}>
                <TextField
                  size="small"
                  label="کلید مشخصه"
                  value={entry.key}
                  disabled={saving}
                  onChange={(event) =>
                    setValues((prev) =>
                      prev.map((v, i) => (i === index ? { ...v, key: event.target.value } : v)),
                    )
                  }
                  sx={{ minWidth: { sm: 150 } }}
                />
                <TextField
                  size="small"
                  fullWidth
                  label={attributeLabel(entry.key) || 'مقدار'}
                  value={entry.value}
                  disabled={saving}
                  helperText={entry.multiple ? 'برای چند مقدار، با ویرگول جدا کنید.' : undefined}
                  onChange={(event) =>
                    setValues((prev) =>
                      prev.map((v, i) => (i === index ? { ...v, value: event.target.value } : v)),
                    )
                  }
                />
                <IconButton
                  color="error"
                  aria-label={`حذف مشخصه ${attributeLabel(entry.key) || index + 1}`}
                  disabled={saving}
                  onClick={() => setValues((prev) => prev.filter((_, i) => i !== index))}
                >
                  <DeleteOutlineRounded />
                </IconButton>
              </Stack>
            ))}
            {!values.length && (
              <Typography color="text.secondary">
                برای این واریانت مشخصه‌ای ثبت نشده است.
              </Typography>
            )}
            <Button
              variant="outlined"
              startIcon={<AddRounded />}
              onClick={addAttribute}
              disabled={saving}
            >
              افزودن مشخصه
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} disabled={saving}>
            انصراف
          </Button>
          <Button
            variant="contained"
            onClick={() => void save()}
            disabled={saving}
            startIcon={<SaveRounded />}
          >
            ذخیره
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
