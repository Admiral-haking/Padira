import mongoose, { Schema } from 'mongoose';

const approvalSchema = new Schema(
  {
    approvalId: { type: String, required: true, unique: true, index: true },
    digest: { type: String, required: true },
    actorId: { type: String, required: true, index: true },
    draftId: { type: String, required: true, index: true },
    action: { type: String, required: true },
    targetHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    usedOperationId: { type: String, default: null },
  },
  { collection: 'ai_marketplace_agent_approvals', timestamps: true, strict: true },
);

approvalSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
approvalSchema.index({ approvalId: 1, usedAt: 1, expiresAt: 1 });

export type AiMarketplaceAgentApprovalDocument = mongoose.InferSchemaType<typeof approvalSchema> & {
  _id: mongoose.Types.ObjectId;
};

const AiMarketplaceAgentApprovalModel =
  (mongoose.models
    .AiMarketplaceAgentApproval as mongoose.Model<AiMarketplaceAgentApprovalDocument>) ||
  mongoose.model<AiMarketplaceAgentApprovalDocument>('AiMarketplaceAgentApproval', approvalSchema);

export default AiMarketplaceAgentApprovalModel;
