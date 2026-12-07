'use client';

import { useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  Grid,
  Paper,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import {
  DeleteOutlineRounded,
  ThreeDRotationRounded,
  UploadFileRounded,
} from '@mui/icons-material';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import type { ProductFormValues } from '../save-types';

const MAX_MODEL_BYTES = 50 * 1024 * 1024;

export default function Product3DModelField() {
  const { control, setValue } = useFormContext<ProductFormValues>();
  const model = useWatch({ control, name: 'model3d' });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.glb')) {
      toast.error('فقط فایل GLB قابل استفاده است.');
      return;
    }
    if (file.size > MAX_MODEL_BYTES) {
      toast.error('حجم مدل سه‌بعدی باید کمتر از ۵۰ مگابایت باشد.');
      return;
    }

    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file, file.name);
      body.append('scope', 'attachment');
      const response = await axiosRequest('/api/media/upload', {
        method: 'POST',
        credentials: 'include',
        body,
      });
      const payload = (await response.json()) as {
        media?: { id?: string; _id?: string };
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || 'آپلود مدل انجام نشد.');
      const mediaId = payload.media?.id ?? payload.media?._id;
      if (!mediaId) throw new Error('شناسه فایل آپلودشده دریافت نشد.');
      setValue(
        'model3d',
        {
          mediaId,
          filename: file.name,
          autoRotate: true,
          initialRotation: 20,
          backgroundColor: '#F7F8FA',
          lightIntensity: 1.2,
        },
        { shouldDirty: true, shouldValidate: true },
      );
      toast.success('مدل سه‌بعدی آماده اتصال به محصول است.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'آپلود مدل انجام نشد.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <ThreeDRotationRounded color="primary" />
          <Box>
            <Typography fontWeight={900}>نمایش سه‌بعدی کالا</Typography>
            <Typography variant="body2" color="text.secondary">
              فایل فشرده GLB شامل مدل، متریال و بافت‌ها؛ حداکثر ۵۰ مگابایت
            </Typography>
          </Box>
        </Stack>

        <input
          ref={inputRef}
          hidden
          type="file"
          accept=".glb,model/gltf-binary"
          onChange={(event) => void upload(event.target.files?.[0])}
        />

        {model?.mediaId ? (
          <>
            <Alert severity="success" icon={<ThreeDRotationRounded />}>
              {model.filename || 'مدل سه‌بعدی محصول'}
            </Alert>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button
                variant="outlined"
                startIcon={<UploadFileRounded />}
                onClick={() => inputRef.current?.click()}
                disabled={uploading}
              >
                جایگزینی فایل
              </Button>
              <Button
                color="error"
                startIcon={<DeleteOutlineRounded />}
                onClick={() => setValue('model3d', undefined, { shouldDirty: true })}
              >
                حذف از محصول
              </Button>
            </Stack>
            <Grid container spacing={2} alignItems="center">
              <Grid size={{ xs: 12, sm: 6 }}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={model.autoRotate}
                      onChange={(_, checked) =>
                        setValue('model3d.autoRotate', checked, { shouldDirty: true })
                      }
                    />
                  }
                  label="چرخش خودکار پیش از تعامل کاربر"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  type="color"
                  label="رنگ پس‌زمینه"
                  value={model.backgroundColor}
                  onChange={(event) =>
                    setValue('model3d.backgroundColor', event.target.value, { shouldDirty: true })
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="body2" gutterBottom>
                  زاویه شروع: {model.initialRotation} درجه
                </Typography>
                <Slider
                  value={model.initialRotation}
                  min={-180}
                  max={180}
                  step={5}
                  onChange={(_, value) =>
                    setValue('model3d.initialRotation', value as number, { shouldDirty: true })
                  }
                  valueLabelDisplay="auto"
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="body2" gutterBottom>
                  شدت نور: {model.lightIntensity.toFixed(1)}
                </Typography>
                <Slider
                  value={model.lightIntensity}
                  min={0.2}
                  max={3}
                  step={0.1}
                  onChange={(_, value) =>
                    setValue('model3d.lightIntensity', value as number, { shouldDirty: true })
                  }
                  valueLabelDisplay="auto"
                />
              </Grid>
            </Grid>
          </>
        ) : (
          <Button
            variant="outlined"
            size="large"
            startIcon={uploading ? <CircularProgress size={20} /> : <UploadFileRounded />}
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            sx={{ alignSelf: 'flex-start', minHeight: 48 }}
          >
            {uploading ? 'در حال آپلود مدل...' : 'انتخاب فایل GLB'}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
