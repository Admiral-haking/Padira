'use client';

import { useState } from 'react';
import {
  Alert,
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Button,
  CircularProgress,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import { fetchDigikalaProductSource } from '@/views/admin/catalog/products/product-import-api';
import {
  buildDraftFromLocalProduct,
  normalizeDigikalaProductSource,
  normalizeLocalProduct,
  type ProductSourceSelectionMeta,
  type LocalProductSnapshot,
} from './product-creation-source';
import type { MarketplaceVariantDraft } from './product-creation-contract';
import { ProductCreationLocalSource } from './product-creation-local-source';

type ProductSourceSelectorProps = {
  product: LocalProductSnapshot | null;
  onSelect: (
    product: LocalProductSnapshot | null,
    variants: MarketplaceVariantDraft[],
    meta?: ProductSourceSelectionMeta,
  ) => void;
  onManual: () => void;
  disabled?: boolean;
};

export function ProductSourceSelector({
  product,
  onSelect,
  onManual,
  disabled = false,
}: ProductSourceSelectorProps) {
  const [mode, setMode] = useState<'local' | 'digikala' | 'json' | 'manual'>('local');
  const [json, setJson] = useState('');
  const [digikalaSource, setDigikalaSource] = useState('');
  const [digikalaLoading, setDigikalaLoading] = useState(false);
  const [error, setError] = useState('');
  const [alternativeOpen, setAlternativeOpen] = useState(false);

  function applyJson() {
    try {
      const normalized = normalizeLocalProduct(JSON.parse(json));
      if (!normalized.title || !normalized.variants.length)
        throw new Error('JSON باید عنوان و حداقل یک واریانت داشته باشد');
      onSelect(normalized, buildDraftFromLocalProduct(normalized), {
        kind: 'json',
        externalId: 'json',
      });
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'JSON معتبر نیست');
    }
  }

  async function applyDigikala() {
    const source = digikalaSource.trim();
    if (!source || digikalaLoading) return;
    setDigikalaLoading(true);
    setError('');
    try {
      const response = await fetchDigikalaProductSource(source);
      const normalized = normalizeDigikalaProductSource(response.product);
      if (!normalized.product.title || !normalized.variants.length) {
        throw new Error('پاسخ دیجی‌کالا عنوان یا حداقل یک واریانت معتبر ندارد.');
      }
      onSelect(normalized.product, normalized.variants, {
        kind: 'digikala',
        externalId: normalized.externalId,
        imageUrls: normalized.imageUrls,
        warnings: normalized.warnings,
      });
      if (normalized.warnings.length) setError(normalized.warnings.join(' '));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'خواندن محصول دیجی‌کالا ناموفق بود');
    } finally {
      setDigikalaLoading(false);
    }
  }

  return (
    <Stack spacing={1.5} id="sourceKind" sx={{ scrollMarginTop: 96 }}>
      {mode === 'local' ? (
        <ProductCreationLocalSource product={product} onSelect={onSelect} disabled={disabled} />
      ) : null}
      <Accordion
        expanded={alternativeOpen}
        onChange={(_, expanded) => setAlternativeOpen(expanded)}
        disableGutters
        variant="outlined"
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Stack spacing={0.25}>
            <Typography variant="subtitle2" fontWeight={800}>
              روش‌های دیگر ورود محصول
            </Typography>
            <Typography variant="caption" color="text.secondary">
              import دیجی‌کالا، JSON/API یا ورود دستی؛ داده پیش از ثبت قابل ویرایش است.
            </Typography>
          </Stack>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={1.5}>
            <ToggleButtonGroup
              value={mode}
              exclusive
              fullWidth
              size="small"
              disabled={disabled}
              onChange={(_, value) => {
                if (!value) return;
                setMode(value);
                setAlternativeOpen(value !== 'local');
                setError('');
                if (value === 'manual') onManual();
              }}
              aria-label="روش ورود محصول"
              sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' } }}
            >
              <ToggleButton value="local">محصول سایت</ToggleButton>
              <ToggleButton value="digikala">import دیجی‌کالا</ToggleButton>
              <ToggleButton value="json">JSON/API</ToggleButton>
              <ToggleButton value="manual">ورود دستی</ToggleButton>
            </ToggleButtonGroup>
            {mode === 'digikala' ? (
              <Stack spacing={1}>
                <TextField
                  label="لینک یا کد محصول دیجی‌کالا"
                  value={digikalaSource}
                  onChange={(event) => setDigikalaSource(event.target.value)}
                  placeholder="مثال: 18041103 یا https://www.digikala.com/product/dkp-18041103"
                  fullWidth
                  inputProps={{ dir: 'ltr' }}
                  helperText="اطلاعات، تصاویر، قیمت، موجودی، رنگ و سایز خوانده می‌شود و قبل از ثبت قابل ویرایش است."
                />
                <Button
                  variant="contained"
                  startIcon={
                    digikalaLoading ? (
                      <CircularProgress size={18} color="inherit" />
                    ) : (
                      <DownloadOutlinedIcon />
                    )
                  }
                  onClick={() => void applyDigikala()}
                  disabled={disabled || digikalaLoading || !digikalaSource.trim()}
                  sx={{ minHeight: 44, alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
                >
                  {digikalaLoading ? 'در حال خواندن محصول…' : 'خواندن و آماده‌سازی محصول'}
                </Button>
              </Stack>
            ) : null}
            {mode === 'json' ? (
              <>
                <TextField
                  label="JSON محصول یا پاسخ API"
                  value={json}
                  onChange={(event) => setJson(event.target.value)}
                  multiline
                  minRows={5}
                  fullWidth
                  sx={{ '& textarea': { direction: 'ltr', fontFamily: 'monospace' } }}
                />
                <Button
                  variant="outlined"
                  onClick={applyJson}
                  disabled={disabled || !json.trim()}
                  sx={{ minHeight: 44 }}
                >
                  بارگذاری JSON و نرمال‌سازی
                </Button>
              </>
            ) : null}
            {mode === 'manual' ? (
              <Alert severity="info">
                ورود دستی فعال است؛ اطلاعات را در مرحله‌های بعدی تکمیل کنید. هوش مصنوعی فقط پیشنهاد
                می‌دهد.
              </Alert>
            ) : null}
          </Stack>
        </AccordionDetails>
      </Accordion>
      {error ? <Alert severity={product ? 'warning' : 'error'}>{error}</Alert> : null}
      {product ? (
        <Alert severity="success">
          {product.title} با {product.variants.length.toLocaleString('fa-IR')} واریانت واقعی انتخاب
          شد. اطلاعات مقصد فقط پس از validation و read-back به آن متصل می‌شود.
        </Alert>
      ) : null}
    </Stack>
  );
}
