'use client';

import { useEffect, useState } from 'react';
import { Autocomplete, Box, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { axiosRequest } from '@/utils/axios-request';
import {
  buildDraftFromLocalProduct,
  normalizeLocalProduct,
  type LocalProductSnapshot,
} from './product-creation-source';
import type { MarketplaceVariantDraft } from './product-creation-contract';

type ProductSearchItem = {
  id: string;
  title: string;
  slug: string;
  variantCount: number;
  inventoryTotal: number;
};

type Props = {
  product: LocalProductSnapshot | null;
  onSelect: (product: LocalProductSnapshot | null, variants: MarketplaceVariantDraft[]) => void;
  disabled?: boolean;
};

export function ProductCreationLocalSource({ product, onSelect, disabled = false }: Props) {
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<ProductSearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) {
      setOptions([]);
      setError('');
      return;
    }
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await axiosRequest(
          `/api/catalog/products?q=${encodeURIComponent(normalized)}&limit=20&skip=0`,
          { credentials: 'include', signal: controller.signal },
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error || 'جست‌وجوی محصول ناموفق بود');
        setOptions(Array.isArray(data?.products) ? data.products : []);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setOptions([]);
          setError(reason instanceof Error ? reason.message : 'جست‌وجوی محصول ناموفق بود');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  async function selectProduct(item: ProductSearchItem | null) {
    if (!item) {
      onSelect(null, []);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await axiosRequest(`/api/catalog/products/${encodeURIComponent(item.id)}`, {
        credentials: 'include',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'بارگذاری محصول ناموفق بود');
      const normalized = normalizeLocalProduct(data?.product ?? data);
      onSelect(normalized, buildDraftFromLocalProduct(normalized));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'بارگذاری محصول ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  const selectedOption = product
    ? {
        id: product.id,
        title: product.title,
        slug: product.slug,
        variantCount: product.variants.length,
        inventoryTotal: product.variants.reduce((total, variant) => total + variant.stock, 0),
      }
    : null;

  return (
    <Stack spacing={1}>
      <Autocomplete
        options={options}
        value={selectedOption}
        loading={loading}
        disabled={disabled}
        onInputChange={(_, value) => setQuery(value)}
        onChange={(_, value) => void selectProduct(value)}
        getOptionLabel={(option) => `${option.title} · ${option.slug || option.id}`}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        noOptionsText={query.trim().length < 2 ? 'حداقل دو حرف جست‌وجو کنید' : 'محصولی پیدا نشد'}
        renderOption={(props, option) => (
          <Box component="li" {...props} key={option.id}>
            <Stack>
              <Typography variant="body2" fontWeight={700}>
                {option.title}
              </Typography>
              <Typography variant="caption" color="text.secondary" dir="ltr">
                {option.slug || option.id} · {option.variantCount} واریانت · موجودی قابل‌فروش{' '}
                {option.inventoryTotal.toLocaleString('fa-IR')}
              </Typography>
            </Stack>
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            id="sourceProductId"
            label="محصول منبع سایت"
            placeholder="عنوان، slug یا شناسه محصول"
            helperText={error || 'محصول سایت منبع قیمت، موجودی، رنگ/سایز و اتصال نهایی است.'}
            error={Boolean(error)}
            InputProps={{
              ...params.InputProps,
              endAdornment: (
                <>
                  {loading ? <CircularProgress color="inherit" size={18} /> : null}
                  {params.InputProps.endAdornment}
                </>
              ),
            }}
          />
        )}
      />
    </Stack>
  );
}
