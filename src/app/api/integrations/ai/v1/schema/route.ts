import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { requireAiIntegration } from '@/integrations/ai/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const denied = requireAiIntegration(req, 'integration:schema');
  if (denied) return denied;
  await connectMongoose();
  const models = mongoose
    .modelNames()
    .sort()
    .map((name) => {
      const schema = mongoose.model(name).schema;
      return {
        modelName: name,
        collectionName: schema.get('collection') ?? name,
        fields: Object.entries(schema.paths)
          .filter(([field]) => !field.startsWith('__'))
          .map(([field, path]) => ({
            field,
            type: path.instance,
            required: Boolean((path as { options?: { required?: unknown } }).options?.required),
          })),
        indexes: schema.indexes().map(([keys, options]) => ({
          keys,
          unique: options.unique === true,
          sparse: options.sparse === true,
        })),
        schemaVersion: '1.0.0',
      };
    });
  return NextResponse.json(
    {
      ecosystemId: 'unified-commerce-ecosystem',
      componentId: 'padira-site',
      schemaVersion: '1.0.0',
      models,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
