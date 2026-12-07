'use client';

import { useEffect, useState } from 'react';
import { Add } from '@mui/icons-material';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import { axiosRequest } from '@/utils/axios-request';
import { getMarketplaceCapabilities } from '@/domain/product-creation';
import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
import type {
  ProductCreationCategory,
  ProductCreationVendor,
} from './use-product-creation-dependencies';
import { normalizeOperationDestinations } from './use-product-creation-operation';

type DestinationPlatform = ProductCreationDestination['platform'];

const platformOptions: Array<{ value: DestinationPlatform; label: string }> = [
  { value: 'digikala', label: 'دیجی‌کالا' },
  { value: 'basalaam', label: 'باسلام' },
  { value: 'snapp', label: 'اسنپ‌شاپ' },
];

async function readDestinationContext(platform: DestinationPlatform, vendorId?: string) {
  const query = new URLSearchParams({ platform });
  if (vendorId) query.set('vendorId', vendorId);
  const response = await axiosRequest(
    `/api/marketplace/product-creation-context?${query.toString()}`,
    { cache: 'no-store' },
  );
  const data = (await response.json().catch(() => ({}))) as {
    vendors?: ProductCreationVendor[];
    categories?: ProductCreationCategory[];
    warnings?: unknown[];
  };
  if (!response.ok) throw new Error('دریافت اتصال مقصد ناموفق بود');
  return {
    vendors: Array.isArray(data.vendors) ? data.vendors : [],
    categories: Array.isArray(data.categories) ? data.categories : [],
    warnings: Array.isArray(data.warnings)
      ? data.warnings.filter((warning): warning is string => typeof warning === 'string')
      : [],
  };
}

export function ProductCreationAdditionalDestinationPicker({
  destinations,
  availableVendors,
  availableCategories,
  currentDestination,
  onChange,
}: {
  destinations: ProductCreationDestination[];
  availableVendors: ProductCreationVendor[];
  availableCategories: ProductCreationCategory[];
  currentDestination?: ProductCreationDestination;
  onChange: (destinations: ProductCreationDestination[]) => void;
}) {
  const currentPlatform = currentDestination?.platform;
  const [platform, setPlatform] = useState<DestinationPlatform>(
    currentPlatform && platformOptions.some((item) => item.value === currentPlatform)
      ? currentPlatform
      : 'digikala',
  );
  const [vendorId, setVendorId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [vendors, setVendors] = useState<ProductCreationVendor[]>(availableVendors);
  const [categories, setCategories] = useState<ProductCreationCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (platform !== currentPlatform) return;
    setVendors(availableVendors);
    setCategories(vendorId === currentDestination?.vendorId ? availableCategories : []);
  }, [
    availableCategories,
    availableVendors,
    currentDestination?.vendorId,
    currentPlatform,
    platform,
    vendorId,
  ]);

  async function changePlatform(nextPlatform: DestinationPlatform) {
    setPlatform(nextPlatform);
    setVendorId('');
    setCategoryId('');
    setMessage('');
    if (nextPlatform === currentPlatform) {
      setVendors(availableVendors);
      setCategories(availableCategories);
      return;
    }
    setLoading(true);
    try {
      const result = await readDestinationContext(nextPlatform);
      setVendors(result.vendors);
      setCategories(result.categories);
      setMessage(result.warnings.join(' '));
    } catch (error) {
      setVendors([]);
      setCategories([]);
      setMessage(error instanceof Error ? error.message : 'دریافت مقصد ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  async function changeVendor(nextVendorId: string) {
    setVendorId(nextVendorId);
    setCategoryId('');
    setMessage('');
    if (!nextVendorId) {
      setCategories([]);
      return;
    }
    if (platform === currentPlatform && nextVendorId === currentDestination?.vendorId) {
      setCategories(availableCategories);
      return;
    }
    setLoading(true);
    try {
      const result = await readDestinationContext(platform, nextVendorId);
      setCategories(result.categories);
      setMessage(result.warnings.join(' '));
    } catch (error) {
      setCategories([]);
      setMessage(error instanceof Error ? error.message : 'دریافت دسته‌های مقصد ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  function addDestination() {
    if (platform === 'snapp') {
      setMessage(
        'ساخت محصول در اسنپ‌شاپ هنوز پشتیبانی نمی‌شود؛ ابتدا SKU موجود را از ابزار اتصال اسنپ‌شاپ متصل کنید.',
      );
      return;
    }
    if (!vendorId || !categoryId) {
      setMessage('پلتفرم، غرفه و دستهٔ واقعی مقصد را تکمیل کنید.');
      return;
    }
    const candidate = { platform, vendorId: vendorId.trim(), categoryId: categoryId.trim() };
    const next = normalizeOperationDestinations([...destinations, candidate]);
    if (next.length === destinations.length) {
      setMessage('این مقصد قبلاً انتخاب شده است.');
      return;
    }
    onChange(next);
    setCategoryId('');
    setMessage('');
  }

  return (
    <Stack spacing={1.25}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25}>
        <TextField
          select
          label="پلتفرم مقصد دیگر"
          value={platform}
          onChange={(event) => void changePlatform(event.target.value as DestinationPlatform)}
          disabled={loading}
          fullWidth
        >
          {platformOptions.map((option) => (
            <MenuItem
              key={option.value}
              value={option.value}
              disabled={!getMarketplaceCapabilities(option.value).canCreateProduct}
            >
              {option.value === 'snapp' ? 'اسنپ‌شاپ (فقط اتصال SKU موجود)' : option.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="غرفه / فروشنده مقصد"
          value={vendorId}
          onChange={(event) => void changeVendor(event.target.value)}
          disabled={loading || platform === 'snapp' || !vendors.length}
          fullWidth
        >
          {vendors.map((vendor) => (
            <MenuItem key={vendor.value} value={vendor.value}>
              {vendor.labelFa}
            </MenuItem>
          ))}
          {!vendors.length ? <MenuItem value="">اتصالی ثبت نشده</MenuItem> : null}
        </TextField>
        <TextField
          select
          label="دستهٔ مقصد"
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
          disabled={loading || platform === 'snapp' || !categories.length}
          fullWidth
        >
          {categories.map((category) => (
            <MenuItem key={String(category.id)} value={String(category.id)}>
              {category.path || category.titleFa || category.id}
            </MenuItem>
          ))}
          {!categories.length ? <MenuItem value="">دسته‌ای دریافت نشده</MenuItem> : null}
        </TextField>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={addDestination}
          disabled={loading || platform === 'snapp'}
          sx={{ minHeight: 56, minWidth: { md: 160 }, whiteSpace: 'nowrap' }}
        >
          افزودن مقصد
        </Button>
      </Stack>
      {platform === 'snapp' ? (
        <Alert severity="info">
          اسنپ‌شاپ در ساخت محصول مقصد مجاز نیست؛ قابلیت فعلی فقط اتصال SKU و به‌روزرسانی کالای موجود
          است.
        </Alert>
      ) : null}
      {message ? <Alert severity="warning">{message}</Alert> : null}
    </Stack>
  );
}
