import {
  sendOrderCompletedSms,
  sendOrderConfirmationSms,
  sendOrderProcessingSms,
  sendCourierMotorSms,
  sendCourierSnappSms,
  sendPaymentReceiptSms,
  sendReviewRequestSms,
  sendShipmentTrackingSms,
} from '@/lib/sms';
import { NotificationFlowLogModel } from '@/models/notifications/NotificationFlowLog';

type NotificationEvent =
  | 'order_confirmation'
  | 'payment_receipt'
  | 'order_processing'
  | 'shipment_tracking'
  | 'courier_snapp'
  | 'courier_motor'
  | 'order_completed'
  | 'review_request';
type NotificationChannel = 'sms';
type NotificationStatus = 'sent' | 'skipped' | 'failed';

type DispatchOptions = {
  event: NotificationEvent;
  recipient?: string | null;
  entityType: 'invoice' | 'review-request';
  entityId: string;
  dedupeKey: string;
  payload: Record<string, unknown>;
};

function maskRecipient(value?: string | null): string | undefined {
  const normalized = value?.trim();
  if (!normalized) return undefined;
  return normalized.replace(/^(\+?\d{4})\d+(\d{2})$/, '$1*****$2');
}

async function createLog(input: {
  event: NotificationEvent;
  channel: NotificationChannel;
  status: NotificationStatus;
  recipient?: string;
  entityType: string;
  entityId: string;
  dedupeKey: string;
  reason?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await NotificationFlowLogModel.create({
    ...input,
    recipient: maskRecipient(input.recipient),
  }).catch((error: any) => {
    if (error?.code === 11000) {
      return null;
    }
    throw error;
  });
}

async function sendSms(
  event: NotificationEvent,
  recipient: string,
  payload: Record<string, unknown>,
): Promise<boolean> {
  if (event === 'order_confirmation') {
    return sendOrderConfirmationSms(recipient, payload);
  }
  if (event === 'payment_receipt') return sendPaymentReceiptSms(recipient, payload);
  if (event === 'order_processing') return sendOrderProcessingSms(recipient, payload);
  if (event === 'shipment_tracking') {
    return sendShipmentTrackingSms(recipient, payload);
  }
  if (event === 'courier_snapp') return sendCourierSnappSms(recipient, payload);
  if (event === 'courier_motor') return sendCourierMotorSms(recipient, payload);
  if (event === 'order_completed') return sendOrderCompletedSms(recipient, payload);
  return sendReviewRequestSms(recipient, payload);
}

export async function dispatchNotificationFlow(options: DispatchOptions): Promise<void> {
  const recipient = options.recipient?.trim();
  const baseMeta = {
    payloadKeys: Object.keys(options.payload),
  };

  if (!recipient) {
    await createLog({
      event: options.event,
      channel: 'sms',
      status: 'skipped',
      entityType: options.entityType,
      entityId: options.entityId,
      dedupeKey: `${options.dedupeKey}:sms`,
      reason: 'missing_recipient',
      metadata: baseMeta,
    });
    return;
  }

  try {
    const sent = await sendSms(options.event, recipient, options.payload);
    if (!sent) {
      await createLog({
        event: options.event,
        channel: 'sms',
        status: 'skipped',
        recipient,
        entityType: options.entityType,
        entityId: options.entityId,
        dedupeKey: `${options.dedupeKey}:sms`,
        reason: 'sms_not_configured_or_rejected',
        metadata: baseMeta,
      });
      return;
    }
    await createLog({
      event: options.event,
      channel: 'sms',
      status: 'sent',
      recipient,
      entityType: options.entityType,
      entityId: options.entityId,
      dedupeKey: `${options.dedupeKey}:sms`,
      metadata: baseMeta,
    });
  } catch (error) {
    await createLog({
      event: options.event,
      channel: 'sms',
      status: 'failed',
      recipient,
      entityType: options.entityType,
      entityId: options.entityId,
      dedupeKey: `${options.dedupeKey}:sms:failed:${Date.now()}`,
      reason: error instanceof Error ? error.message : 'unknown_error',
      metadata: baseMeta,
    });
    throw error;
  }
}
