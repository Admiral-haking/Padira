'use client';

import { useEffect, useRef, useState } from 'react';
import { CircularProgress, IconButton, InputAdornment, TextField, Tooltip } from '@mui/material';
import { CheckRounded, CloseRounded, ContentCopyRounded } from '@mui/icons-material';
import { toast } from 'sonner';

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
    <TextField
      variant="standard"
      value={value}
      placeholder="بارکد"
      disabled={saving}
      sx={{ width: '100%', minWidth: { md: 146 }, maxWidth: { xs: '100%', md: 208 } }}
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
      slotProps={{
        input: {
          inputProps: {
            dir: 'ltr',
            'aria-label': `ویرایش بارکد ${item.displayName}`,
            style: { direction: 'ltr', textAlign: 'left' },
          },
          endAdornment: (
            <InputAdornment position="end">
              {saving ? (
                <CircularProgress size={15} />
              ) : (
                <>
                  {dirty && (
                    <Tooltip title="ثبت بارکد">
                      <IconButton
                        size="small"
                        aria-label={`ثبت بارکد ${item.displayName}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => void commit()}
                      >
                        <CheckRounded fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {value && (
                    <Tooltip title="پاک‌کردن بارکد">
                      <IconButton
                        size="small"
                        aria-label={`پاک‌کردن بارکد ${item.displayName}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setValue('')}
                      >
                        <CloseRounded fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  <Tooltip title={savedValue ? 'کپی کد محصول' : 'بارکدی برای کپی وجود ندارد'}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={!savedValue}
                        aria-label={`کپی کد محصول ${item.displayName}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() =>
                          copyTextToClipboard(savedValue)
                            .then(() => toast.success('کد محصول کپی شد'))
                            .catch(() => toast.error('کپی انجام نشد'))
                        }
                      >
                        <ContentCopyRounded fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </>
              )}
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
