import { BslOrderDetailsResponse } from '@/services/basalaam/order-details';
import { BSL_TRANSPORT_LABELS, BSL_TRANSPORTS } from '@/basalaam/constants/route';
import { Get, PATCH, POST } from '@/services/http/client';
import {
  Box,
  Button,
  Divider,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { copyShippingText } from '@/orders/utils/shippingText';

export function useBslOrderDetailsController({
  order_id,
  vendorId,
  items,
  refresh,
}: {
  order_id: number;
  vendorId: string;
  items: any[];
  refresh: VoidFunction;
}) {
  const [loading, setLoading] = useState(false);

  const [postMethod, setPostMethod] = useState<BSL_TRANSPORTS | ''>('');
  const [trackingCode, setTrackingCode] = useState('');

  const [response, setResponse] = useState<BslOrderDetailsResponse>();

  function handleLoadInventory() {
    setLoading(true);
    Get(`/api/basalaam/orders/${order_id}?vendorId=${vendorId}`)
      .then((res) => {
        setResponse(res);
        setPostMethod((res?.shipping_method?.current?.id as BSL_TRANSPORTS) ?? '');
        setTrackingCode(res?.post_receipt?.tracking_code ?? '');
      })
      .catch(() => toast.error('خطا در بارگیری جزئیات سفارش باسلام'))
      .finally(() => setLoading(false));
  }

  function handleAccept() {
    setLoading(true);
    PATCH(`/api/basalaam/orders/${order_id}?vendorId=${vendorId}`, {})
      .then(() => {
        toast.success('ثبت سفارش تایید شد. تا دقایقی دیگر وضعیت تغییر خواهد کرد');
        refresh();
      })
      .catch(() => toast.error('خطا در تغییر جزئیات سفارش باسلام'))
      .finally(() => setLoading(false));
  }
  function handleSend() {
    setLoading(true);
    POST(`/api/basalaam/orders/${order_id}?vendorId=${vendorId}`, {
      tracking_code: trackingCode,
      shipping_method: postMethod,
    })
      .then(() => {
        toast.success('ارسال سفارش تایید شد. تا دقایقی دیگر وضعیت تغییر خواهد کرد');
        refresh();
      })
      .catch(() => toast.error('خطا در تغییر جزئیات سفارش باسلام'))
      .finally(() => setLoading(false));
  }

  function handleCopyShippingText() {
    const recipient = response?.order?.customer?.recipient;
    copyShippingText({
      customerName: recipient?.name,
      customerPhone: recipient?.mobile,
      postalCode: recipient?.postal_code,
      city: response?.order?.customer?.city?.title,
      address: recipient?.postal_address,
      houseNumber: recipient?.house_number,
      houseUnit: recipient?.house_unit,
      items: orderItems.map((item) => ({
        title: item.title,
        quantity: item.quantity,
      })),
    })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  }

  useEffect(handleLoadInventory, []);
  const orderItems = response?.items?.length ? response.items : items;
  const currentStatus = response?.status;
  const canAcceptOrder = currentStatus?.id === 3739;
  const canSubmitPostDetails = currentStatus?.id === 3237;
  const transportOptions = Object.values(BSL_TRANSPORTS).filter(
    (value): value is BSL_TRANSPORTS => typeof value === 'number',
  );

  const formatPrice = (value?: number) =>
    typeof value === 'number' ? `${(value / 10).toLocaleString()} تومان` : '-';
  const formatDate = (value?: string) => (value ? new Date(value).toLocaleString('fa-IR') : '-');

  return {
    order_id,
    vendorId,
    items,
    refresh,
    loading,
    setLoading,
    postMethod,
    setPostMethod,
    trackingCode,
    setTrackingCode,
    response,
    setResponse,
    handleLoadInventory,
    handleAccept,
    handleSend,
    handleCopyShippingText,
    orderItems,
    currentStatus,
    canAcceptOrder,
    canSubmitPostDetails,
    transportOptions,
    formatPrice,
    formatDate,
  };
}
