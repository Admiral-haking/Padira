import { NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  try {
    const mongoose = await connectMongoose();
    if (!mongoose.connection.db) throw new Error('MongoDB database handle unavailable');
    await mongoose.connection.db.admin().ping();
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        service: 'ecommerce',
        dependency: 'mongodb',
        error: error instanceof Error ? error.name : 'MongoDBUnavailable',
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      service: 'ecommerce',
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    },
  );
}
