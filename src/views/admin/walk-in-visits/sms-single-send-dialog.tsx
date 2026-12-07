'use client';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';

type Props = {
  open: boolean;
  sending: boolean;
  orderNumber: string;
  setOrderNumber: (value: string) => void;
  phone: string;
  setPhone: (value: string) => void;
  message: string;
  setMessage: (value: string) => void;
  onClose: () => void;
  onSend: () => void;
};

/** One-off SMS to a phone number or the number on a specific order. */
export default function SmsSingleSendDialog({
  open,
  sending,
  orderNumber,
  setOrderNumber,
  phone,
  setPhone,
  message,
  setMessage,
  onClose,
  onSend,
}: Props) {
  return (
    <Dialog open={open} onClose={() => !sending && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>ارسال پیامک تکی</DialogTitle>
      <DialogContent>
        <Stack gap={2} sx={{ pt: 1 }}>
          <TextField
            label="شماره سفارش (اختیاری)"
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
            helperText="شماره، موبایل ثبت‌شده در همان سفارش را انتخاب می‌کند."
          />
          <TextField
            label="شماره موبایل (در صورت نداشتن شماره سفارش)"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            inputProps={{ dir: 'ltr' }}
          />
          <TextField
            label="متن پیامک"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            multiline
            minRows={4}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>انصراف</Button>
        <Button
          variant="contained"
          disabled={sending || !message.trim() || (!phone.trim() && !orderNumber.trim())}
          onClick={onSend}
        >
          ارسال
        </Button>
      </DialogActions>
    </Dialog>
  );
}
