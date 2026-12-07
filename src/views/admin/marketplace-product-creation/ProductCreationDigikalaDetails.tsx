'use client';

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import type {
  ProductCreationIdentityType,
  ProductCreationSaleType,
} from './use-product-creation-form-state';
import type { PackageDimensions } from './ProductCreationBasicDetails.types';

export function ProductCreationDigikalaDetails({
  saleType,
  onSaleTypeChange,
  identityType,
  onIdentityTypeChange,
  isIranian,
  onIranianChange,
  fake,
  onFakeChange,
  packageDimensions,
  onPackageDimensionsChange,
  advantages,
  onAdvantagesChange,
  disadvantages,
  onDisadvantagesChange,
  loading,
}: {
  saleType: ProductCreationSaleType;
  onSaleTypeChange: (value: ProductCreationSaleType) => void;
  identityType: ProductCreationIdentityType;
  onIdentityTypeChange: (value: ProductCreationIdentityType) => void;
  isIranian: boolean;
  onIranianChange: (value: boolean) => void;
  fake: boolean;
  onFakeChange: (value: boolean) => void;
  packageDimensions: PackageDimensions;
  onPackageDimensionsChange: (value: PackageDimensions) => void;
  advantages: string;
  onAdvantagesChange: (value: string) => void;
  disadvantages: string;
  onDisadvantagesChange: (value: string) => void;
  loading: boolean;
}) {
  return (
    <Accordion
      variant="outlined"
      disableGutters
      sx={{ borderRadius: 2, '&:before': { display: 'none' } }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Stack spacing={0.25} sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={800}>
            جزئیات مقصد دیجی‌کالا (اختیاری)
          </Typography>
          <Typography variant="caption" color="text.secondary">
            نوع فروش، شناسه، ابعاد بسته و متن‌های تکمیلی فقط در صورت نیاز تغییر کنند.
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              select
              label="نوع فروش"
              value={saleType}
              onChange={(event) => onSaleTypeChange(event.target.value as ProductCreationSaleType)}
              fullWidth
              disabled={loading}
            >
              <MenuItem value="original">کالای اصل</MenuItem>
              <MenuItem value="non_original">کالای غیر اصل</MenuItem>
            </TextField>
            <TextField
              select
              label="نوع شناسه"
              value={identityType}
              onChange={(event) =>
                onIdentityTypeChange(event.target.value as ProductCreationIdentityType)
              }
              fullWidth
              disabled={loading}
            >
              <MenuItem value="common">شناسه عمومی</MenuItem>
              <MenuItem value="exclusive">شناسه اختصاصی</MenuItem>
            </TextField>
          </Stack>

          <Box>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              ابعاد بسته
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2, minmax(0, 1fr))',
                  sm: 'repeat(4, minmax(0, 1fr))',
                },
                gap: 1.25,
              }}
            >
              {(['length', 'width', 'height', 'weight'] as const).map((key) => (
                <TextField
                  key={key}
                  label={
                    key === 'weight'
                      ? 'وزن (گرم)'
                      : `${key === 'length' ? 'طول' : key === 'width' ? 'عرض' : 'ارتفاع'} (سانتی‌متر)`
                  }
                  type="number"
                  value={packageDimensions[key]}
                  onChange={(event) =>
                    onPackageDimensionsChange({
                      ...packageDimensions,
                      [key]: event.target.value,
                    })
                  }
                  fullWidth
                  disabled={loading}
                  inputProps={{ min: 0, step: 1, dir: 'ltr' }}
                />
              ))}
            </Box>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              variant={isIranian ? 'contained' : 'outlined'}
              onClick={() => onIranianChange(!isIranian)}
              disabled={loading}
              sx={{ minHeight: 44 }}
            >
              کالای ایرانی
            </Button>
            <Button
              variant={fake ? 'contained' : 'outlined'}
              color={fake ? 'warning' : 'inherit'}
              onClick={() => onFakeChange(!fake)}
              disabled={loading}
              sx={{ minHeight: 44 }}
            >
              کالای غیر اصل
            </Button>
          </Stack>

          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label="مزیت‌ها"
              value={advantages}
              onChange={(event) => onAdvantagesChange(event.target.value)}
              multiline
              minRows={3}
              fullWidth
              disabled={loading}
              helperText="هر مزیت را در یک خط بنویسید."
            />
            <TextField
              label="محدودیت‌ها / نکات مهم"
              value={disadvantages}
              onChange={(event) => onDisadvantagesChange(event.target.value)}
              multiline
              minRows={3}
              fullWidth
              disabled={loading}
              helperText="هر مورد را در یک خط بنویسید."
            />
          </Stack>
          <Alert severity="info">
            اگر مقدار خاصی برای دیجی‌کالا ندارید، این بخش را خالی بگذارید؛ validation مقصد فیلدهای
            واقعاً اجباری را در مرحلهٔ بازبینی اعلام می‌کند.
          </Alert>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
