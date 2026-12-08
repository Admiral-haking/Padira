'use client';

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

const PACK_ROWS: [string, string, string, string][] = [
  ['۱۰۰ گرم', 'تست دستور', 'پودرها', 'مصرف کم'],
  ['۲۵۰ گرم', 'مصرف خانگی', 'مواد اولیه', 'انتخاب روزمره'],
  ['۵۰۰ گرم', 'پخت مداوم', 'مواد اولیه', 'مناسب کارگاه کوچک'],
  ['۱ کیلوگرم', 'مصرف کارگاهی', 'مواد اولیه', 'صرفه‌جویی در خرید'],
];

const MEASURE_STEPS = [
  'اول مقدار موردنیاز دستور را از روی تعداد نفرات یا اندازه قالب مشخص کنید.',
  'برای مواد پودری، مقدار را با ترازو یا پیمانهٔ استاندارد اندازه بگیرید.',
  'اگر بین دو وزن مردد هستید، بستهٔ بزرگ‌تر را فقط در صورت مصرف نزدیک انتخاب کنید.',
  'پس از باز کردن، تاریخ و شرایط نگهداری درج‌شده روی بسته را رعایت کنید.',
];

type SizeGuideDialogProps = {
  open: boolean;
  onClose: () => void;
  sizeLabel?: string;
};

/** راهنمای انتخاب وزن، تعداد یا بسته‌بندی برای محصولات لوازم قنادی. */
export default function SizeGuideDialog({ open, onClose, sizeLabel }: SizeGuideDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      dir="rtl"
      maxWidth="sm"
      fullWidth
      aria-labelledby="size-guide-title"
      slotProps={{
        backdrop: { sx: { bgcolor: 'rgba(16,16,16,.34)' } },
        paper: {
          sx: {
            width: 'min(calc(100vw - 24px), 620px)',
            borderRadius: 2,
            maxHeight: '80dvh',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 12px 36px rgba(16,16,16,.16)',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <DialogTitle
        id="size-guide-title"
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          borderBottom: '1px solid',
          borderColor: 'divider',
          py: 0.75,
        }}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <StraightenRoundedIcon color="secondary" />
          <Typography component="span" sx={{ fontSize: 15, fontWeight: 700 }}>
            راهنمای {sizeLabel ?? 'وزن و بسته‌بندی'}
          </Typography>
        </Stack>
        <IconButton
          aria-label="بستن راهنمای انتخاب مقدار"
          onClick={onClose}
          sx={{ width: 44, height: 44 }}
        >
          <CloseRoundedIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ pt: 1.25 }}>
        <Box
          sx={{
            p: 1.25,
            mb: 1.25,
            borderRadius: 1,
            bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.06)',
            border: '1px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.18)',
          }}
        >
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
            چطور مقدار مناسب را انتخاب کنم؟
          </Typography>
          <Stack component="ol" spacing={0.35} sx={{ m: 0, pr: 2.5, pl: 0 }}>
            {MEASURE_STEPS.map((step) => (
              <Typography key={step} component="li" variant="body2" color="text.secondary">
                {step}
              </Typography>
            ))}
          </Stack>
        </Box>

        <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
          <Table
            size="small"
            aria-label="راهنمای انتخاب وزن و بسته‌بندی"
            sx={{ '& th, & td': { py: 0.6, px: 1 } }}
          >
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'action.hover' } }}>
                <TableCell align="center">مقدار بسته</TableCell>
                <TableCell align="center">مناسب برای</TableCell>
                <TableCell align="center">دسته</TableCell>
                <TableCell align="center">نکته</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {PACK_ROWS.map(([amount, use, category, note]) => (
                <TableRow key={amount} hover>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>
                    {amount}
                  </TableCell>
                  <TableCell align="center">{use}</TableCell>
                  <TableCell align="center">{category}</TableCell>
                  <TableCell align="center">{note}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          مقدار دقیق مصرف به دستور، تعداد و نوع محصول بستگی دارد؛ مشخصات درج‌شده در صفحهٔ همان کالا
          اولویت دارد.
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
