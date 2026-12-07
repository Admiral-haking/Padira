import { createHash } from 'node:crypto';

import {
  enqueueIntegrationEvent,
  type IntegrationEventOutboxInput,
} from '@/models/integrations/IntegrationEventOutbox';

const ECOSYSTEM_ID = 'commerce';
const COMPONENT_ID = 'marketplace-webhook-ingress';
const SITE_ID = process.env.SITE_KEY || process.env.NEXT_PUBLIC_SITE_KEY || 'padira';

function hashBody(rawBody: string): string {
  return createHash('sha256').update(rawBody).digest('hex');
}

export function stableMarketplaceWebhookId(input: {
  provider: string;
  eventName: string;
  eventId?: string | null;
  rawBody: string;
}): string {
  const provider = input.provider.trim().toLowerCase();
  const eventName = input.eventName.trim().toLowerCase() || 'unknown';
  const identity = input.eventId?.trim() || hashBody(input.rawBody);
  return `marketplace-webhook:${provider}:${eventName}:${identity}`;
}

export async function journalMarketplaceWebhook(input: {
  provider: string;
  eventName: string;
  eventId?: string | null;
  rawBody: string;
  payload: unknown;
  trusted: boolean;
}): Promise<{ inserted: boolean; eventId: string }> {
  const eventId = stableMarketplaceWebhookId(input);
  const occurredAt = new Date();
  const event: IntegrationEventOutboxInput = {
    eventId,
    eventType: `marketplace.${input.provider}.webhook.received`,
    eventVersion: '1',
    ecosystemId: ECOSYSTEM_ID,
    componentId: COMPONENT_ID,
    siteId: SITE_ID,
    aggregateType: 'MarketplaceWebhook',
    aggregateId: `${input.provider}:${input.eventName}`,
    correlationId: eventId,
    occurredAt,
    payload: {
      provider: input.provider,
      eventName: input.eventName,
      trusted: input.trusted,
      receivedAt: occurredAt.toISOString(),
      payload: input.payload,
    },
  };

  const result = await enqueueIntegrationEvent(event);
  return { inserted: result.inserted, eventId };
}
