import { NextRequest, NextResponse } from 'next/server';
import { ZodError } from 'zod';

import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { invoicePricingSchema } from '@/orders/validation/invoiceSchemas';
import { computePricing } from '@/services/orders/invoice-pricing';
import { checkInvoiceInventoryAvailability } from '@/services/orders/invoice-inventory';
import type { InvoiceDocument } from '@/business/model-access/orders/Invoice';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await connectMongoose();
  const user = await requirePermission(request, 'orders:write');
  try {
    const json = await request.json();
    const parsed = invoicePricingSchema.parse(json);
    const privileged = new Set(['admin', 'manager']);
    const isPrivileged = (user.roles ?? []).some((role) => privileged.has(role));
    if (!isPrivileged && parsed.userId !== user._id.toString()) {
      return NextResponse.json({ error: 'forbidden_for_user' }, { status: 403 });
    }

    const pricing = await computePricing(parsed);
    const inventory = await checkInvoiceInventoryAvailability(
      pricing.lines as InvoiceDocument['lines'],
    );

    return NextResponse.json({
      ok: inventory.ok,
      inventory,
      pricing: {
        subtotal: pricing.subtotal,
        discountTotal: pricing.discountTotal,
        shippingTotal: pricing.shippingTotal,
        grandTotal: pricing.grandTotal,
      },
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: error.flatten() }, { status: 400 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
