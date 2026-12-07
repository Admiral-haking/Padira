import { Types } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import { InvoiceModel, type InvoiceDocument } from '@/models/orders/Invoice';
import { createReviewInvitationForInvoice } from '@/services/reviews/reviewService';
import { ReviewRequestModel } from '@/models/reviews/ReviewRequest';
import type { VariantLean } from '@/services/orders/invoiceTypes';
import { resolvePrimaryMediaId, toObjectId, toStringId } from '@/services/orders/invoice-helpers';

export async function getInvoiceById(id: string) {
  if (!Types.ObjectId.isValid(id)) return null;
  const invoice = (await InvoiceModel.findById(id).lean()) as Record<string, any> | null;
  if (!invoice) {
    return null;
  }

  const lines = Array.isArray(invoice.lines)
    ? (invoice.lines as Array<Record<string, unknown>>)
    : [];
  const needsEnrichment = lines.some(
    (line) =>
      !line ||
      typeof line !== 'object' ||
      typeof line.productSlug !== 'string' ||
      line.productSlug.trim().length === 0 ||
      !line.mediaId,
  );

  if (!needsEnrichment) {
    return invoice;
  }

  const productIds = Array.from(
    new Set(
      lines
        .map((line) => toStringId((line as { productId?: unknown })?.productId))
        .filter((value): value is string => Boolean(value)),
    ),
  );

  if (productIds.length === 0) {
    return invoice;
  }

  const products = await ProductModel.find({
    _id: { $in: productIds.map((pid) => new Types.ObjectId(pid)) },
  })
    .select({ slug: 1, variants: 1 })
    .lean();

  const productMap = new Map(products.map((product) => [toStringId(product._id) ?? '', product]));

  lines.forEach((rawLine) => {
    if (!rawLine || typeof rawLine !== 'object') return;
    const productId = toStringId((rawLine as { productId?: unknown }).productId);
    if (!productId) return;
    const product = productMap.get(productId);
    if (!product) return;

    const line = rawLine as Record<string, unknown>;

    if (typeof product.slug === 'string' && product.slug.trim().length > 0) {
      line.productSlug = product.slug;
    }

    const variantId = toStringId((line.variantId as unknown) ?? undefined);
    if (!variantId) return;

    const variants = Array.isArray(product.variants) ? product.variants : [];
    const variant = variants.find((candidate) => toStringId(candidate?._id) === variantId);
    if (!variant) return;

    if (!line.mediaId) {
      const media = resolvePrimaryMediaId(variant as VariantLean);
      if (media) {
        line.mediaId = media;
      }
    }
  });

  return invoice;
}

export async function listInvoicesForUser(userId: string, limit = 50) {
  const invoices = await InvoiceModel.find({ userId: toObjectId(userId) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  const invoiceIds = invoices
    .map((invoice) => toStringId(invoice._id))
    .filter((id): id is string => Boolean(id));

  const reviewRequests =
    invoiceIds.length > 0
      ? await ReviewRequestModel.find({
          invoiceId: { $in: invoiceIds.map((id) => new Types.ObjectId(id)) },
        })
          .sort({ updatedAt: -1 })
          .lean()
      : [];

  const reviewMap = new Map<string, (typeof reviewRequests)[number]>();
  reviewRequests.forEach((request) => {
    const key = toStringId(request.invoiceId);
    if (!key) return;
    if (reviewMap.has(key)) {
      return;
    }
    reviewMap.set(key, request);
  });

  const missingReviews = invoices.filter((invoice) => {
    const id = toStringId(invoice._id);
    const finished = invoice.progress?.current === 'order-finished';
    return id && finished && !reviewMap.has(id);
  });

  if (missingReviews.length > 0) {
    await Promise.allSettled(
      missingReviews.map((invoice) =>
        createReviewInvitationForInvoice(invoice as unknown as InvoiceDocument).catch((error) => {
          console.error('Failed to auto-create review invitation', error);
        }),
      ),
    );

    if (invoiceIds.length > 0) {
      const refreshed = await ReviewRequestModel.find({
        invoiceId: { $in: invoiceIds.map((id) => new Types.ObjectId(id)) },
      })
        .sort({ updatedAt: -1 })
        .lean();
      refreshed.forEach((request) => {
        const key = toStringId(request.invoiceId);
        if (!key) return;
        if (reviewMap.has(key)) {
          return;
        }
        reviewMap.set(key, request);
      });
    }
  }

  return invoices.map((invoice) => {
    const id = toStringId(invoice._id);
    const review = id ? reviewMap.get(id) : null;
    return {
      ...invoice,
      reviewToken: review?.token,
      reviewStatus: review?.status,
      reviewExpiresAt: review?.expiresAt,
    };
  });
}
