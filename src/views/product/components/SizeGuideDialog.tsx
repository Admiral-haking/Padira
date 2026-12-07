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

// جدول تبدیل سایز کفش بر اساس طول کف پا (استاندارد Mondopoint / ISO 9407).
// ستون‌ها: طول کف پا (سانتی‌متر) | EU | US مردانه | UK
const SIZE_ROWS: [string, string, string, string][] = [
  ['۲۲٫۰', '۳۵', '۴', '۳'],
  ['۲۲٫۷', '۳۶', '۴٫۵', '۳٫۵'],
  ['۲۳٫۳', '۳۷', '۵', '۴٫۵'],
  ['۲۴٫۰', '۳۸', '۶', '۵'],
  ['۲۴٫۷', '۳۹', '۶٫۵', '۶'],
  ['۲۵٫۳', '۴۰', '۷', '۶٫۵'],
  ['۲۶٫۰', '۴۱', '۸', '۷٫۵'],
  ['۲۶٫۷', '۴۲', '۸٫۵', '۸'],
  ['۲۷٫۳', '۴۳', '۹٫۵', '۹'],
  ['۲۸٫۰', '۴۴', '۱۰', '۹٫۵'],
  ['۲۸٫۷', '۴۵', '۱۱', '۱۰٫۵'],
];

const MEASURE_STEPS = [
  'یک برگه کاغذ را کنار دیوار روی زمین بگذارید و پاشنه پا را به دیوار بچسبانید.',
  'انتهای بلندترین انگشت پا را با مداد روی کاغذ علامت بزنید.',
  'فاصله لبه کاغذ تا علامت را با خط‌کش به سانتی‌متر اندازه بگیرید.',
  'عدد به‌دست‌آمده را با جدول زیر مقایسه کنید؛ اگر بین دو سایز بودید، سایز بزرگ‌تر را انتخاب کنید.',
];

type SizeGuideDialogProps = {
  open: boolean;
  onClose: () => void;
  sizeLabel?: string;
};

/**
 * مودال راهنمای سایز در PDP: کاربر بدون خروج از صفحه، روش اندازه‌گیری کف پا و
 * جدول تبدیل سایز را می‌بیند. حذف تردید سایز، اصلی‌ترین اهرم کاهش رها شدن سبد است.
 */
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
        backdrop: {
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
          },
        },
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
            راهنمای {sizeLabel ?? 'سایز'} و اندازه‌گیری پا
          </Typography>
        </Stack>
        <IconButton aria-label="بستن راهنمای سایز" onClick={onClose} sx={{ width: 44, height: 44 }}>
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
            چطور کف پا را اندازه بگیرم؟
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
            aria-label="جدول تبدیل سایز بر اساس طول کف پا"
            sx={{ '& th, & td': { py: 0.6, px: 1 } }}
          >
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700, bgcolor: 'action.hover' } }}>
                <TableCell align="center">طول کف پا (سانتی‌متر)</TableCell>
                <TableCell align="center">EU</TableCell>
                <TableCell align="center">US</TableCell>
                <TableCell align="center">UK</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {SIZE_ROWS.map(([cm, eu, us, uk]) => (
                <TableRow key={eu} hover>
                  <TableCell align="center">{cm}</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>
                    {eu}
                  </TableCell>
                  <TableCell align="center">{us}</TableCell>
                  <TableCell align="center">{uk}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
          بهترین زمان اندازه‌گیری، عصر است؛ پاها در پایان روز کمی بزرگ‌تر می‌شوند. سایز US برای
          مدل‌های زنانه معمولاً حدود ۱٫۵ واحد بزرگ‌تر از مقدار جدول است.
        </Typography>
      </DialogContent>
    </Dialog>
  );
}
