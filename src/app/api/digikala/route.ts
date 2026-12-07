import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import ServiceInfoModel from '@/business/model-access/settings/serviceInfo';
import { getVendors } from '@/services/settings/vendorService';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  try {
    const vendors = await getVendors('dgk');
    const response: Record<string, unknown> = {};

    for (const vendorId of vendors) {
      const data = await ServiceInfoModel.find({ service: 'dgk', vendorId }).lean();
      const token = data.find((x) => x.id === 'auth_token');
      const authStatus = data.find((x) => x.id === 'auth_status')?.data as
        | { status?: string; message?: string; updatedAt?: string }
        | undefined;
      const authBroken =
        authStatus?.status === 'reauth_required' || authStatus?.status === 'refresh_token_expired';
      response[vendorId] = {
        keys: data.some((x) => x.id === 'keys'),
        validated: !!token && !authBroken,
        expires: token?.data?.refresh_token_expires_at?.date ?? null,
        authStatus: authStatus ?? null,
      };
    }

    return NextResponse.json(response);
  } catch (err) {
    console.error('Failed to load Digikala vendors', err);
    return jsonError(500, 'Could not load vendor list');
  }
}
