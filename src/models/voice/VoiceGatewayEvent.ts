import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const voiceGatewayEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true, trim: true },
    siteKey: { type: String, required: true, index: true, trim: true },
    callId: { type: String, required: true, index: true, trim: true },
    state: { type: String, required: true, trim: true },
    recording: { type: String, trim: true },
    operationId: { type: String, trim: true, index: true },
    provider: { type: String, enum: ['faratamas', 'asterisk'], index: true },
    receivedAt: { type: Date, required: true, index: true },
  },
  { collection: 'voice_call_events', timestamps: true },
);

export type VoiceGatewayEvent = InferSchemaType<typeof voiceGatewayEventSchema>;
export type VoiceGatewayEventDocument = mongoose.HydratedDocument<VoiceGatewayEvent>;

const VoiceGatewayEventModel: mongoose.Model<VoiceGatewayEventDocument> =
  (mongoose.models.VoiceGatewayEvent as mongoose.Model<VoiceGatewayEventDocument>) ||
  mongoose.model<VoiceGatewayEventDocument>('VoiceGatewayEvent', voiceGatewayEventSchema);

export default VoiceGatewayEventModel;
