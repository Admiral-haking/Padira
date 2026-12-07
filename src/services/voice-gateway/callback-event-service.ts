import { connectMongoose } from '@/lib/mongoose';
import VoiceGatewayEventModel from '@/models/voice/VoiceGatewayEvent';

export async function persistVoiceGatewayEvent(input: {
  eventId: string;
  siteKey: string;
  callId: string;
  state: string;
  recording?: string;
  operationId?: string;
  provider?: 'faratamas' | 'asterisk';
}) {
  await connectMongoose();
  try {
    await VoiceGatewayEventModel.create({ ...input, receivedAt: new Date() });
    return { duplicate: false } as const;
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return { duplicate: true } as const;
    throw error;
  }
}
