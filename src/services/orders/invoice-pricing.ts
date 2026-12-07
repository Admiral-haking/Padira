import { Types, type ClientSession } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import ProductTypeModel from '@/models/catalog/ProductType';
import {
  validateForCart,
  type OfferValidationLine,
  type OfferType,
  type ValidateForCartResult,
} from '@/services/orders/offerService';
import { quoteShipping } from '@/services/orders/transportService';
import { clampNonNegative } from '@/lib/calc';
import type {
  BuiltLine,
  InvoiceLineInput,
  InvoiceLineSnapshot,
  InvoicePricingInput,
  OfferSnapshot,
  PricingComputation,
  PricingOptions,
  ProductLean,
  ProductTypeLean,
  ShippingPaymentMethod,
  VariantLean,
} from '@/services/orders/invoiceTypes';
import {
  assert,
  attributesSnapshot,
  buildOfferSnapshot,
  computeVariantPricing,
  convertQuantity,
  ensureQuantityForModel,
  extractWeightPerUnit,
  resolvePrimaryMediaId,
  toObjectId,
  variantSummary,
} from '@/services/orders/invoice-helpers';

async function buildLines(
  inputs: InvoiceLineInput[],
  now: Date,
  session?: ClientSession,
): Promise<{
  builtLines: BuiltLine[];
  subtotal: number;
  totalWeightGrams: number;
  productTypeVersions: Record<string, number>;
}> {
  assert(inputs.length > 0, 'At least one line required');

  const productIds = Array.from(new Set(inputs.map((line) => line.productId)));
  const products = (await ProductModel.find({ _id: { $in: productIds.map(toObjectId) } })
    .session(session ?? null)
    .lean()) as unknown as ProductLean[];

  const productMap = new Map<string, ProductLean>(
    products.map((product) => [product._id.toString(), product]),
  );

  const productTypeIds = Array.from(
    new Set(
      products.map((product) => product.productTypeId?.toString()).filter(Boolean) as string[],
    ),
  );

  const productTypes: ProductTypeLean[] = productTypeIds.length
    ? ((await ProductTypeModel.find(
        { _id: { $in: productTypeIds } },
        { _id: 1, attributes: 1 },
      ).lean()) as ProductTypeLean[])
    : [];

  const variantAttributeLabelsByType = new Map<string, Map<string, string>>();
  productTypes.forEach((type) => {
    const labels = new Map<string, string>();
    const attributes = Array.isArray(type.attributes) ? type.attributes : [];
    attributes.forEach((attr) => {
      if (!attr?.variant) {
        return;
      }
      if (!attr.key) {
        return;
      }
      const label =
        typeof attr.label === 'string' && attr.label.trim().length > 0
          ? attr.label.trim()
          : attr.key;
      labels.set(attr.key, label);
    });
    variantAttributeLabelsByType.set(type._id.toString(), labels);
  });

  const builtLines: BuiltLine[] = [];
  const productTypeVersions: Record<string, number> = {};

  let subtotal = 0;
  let totalWeightGrams = 0;

  for (const input of inputs) {
    const product = productMap.get(input.productId);
    if (!product) {
      throw new Error(`Product ${input.productId} not found`);
    }

    const variantsList = product.variants as VariantLean[];
    const variant = variantsList.find((candidate) => {
      const candidateId =
        candidate._id instanceof Types.ObjectId
          ? candidate._id.toString()
          : candidate._id
            ? String(candidate._id)
            : undefined;
      return candidateId === input.variantId;
    });

    if (!variant) {
      throw new Error(`Variant ${input.variantId} not found for product ${input.productId}`);
    }

    if (!variant.active) {
      throw new Error(`Variant ${input.variantId} is not active`);
    }

    ensureQuantityForModel(input, variant);

    const { unitPriceBase, variantOfferAmount, unitPriceEffective, unitCostSnapshot } =
      computeVariantPricing(variant, now);

    let qty: number | undefined;
    let requestedQty: number | undefined;
    let requestedUnit: string | undefined;
    let baseUnits = 0;

    if (variant.price.model === 'fixed') {
      if (input.qty === undefined) {
        throw new Error('Quantity required for fixed price variant');
      }
      qty = input.qty;
      baseUnits = qty;
    } else {
      if (input.requestedQty === undefined) {
        throw new Error('requestedQty required for per-unit variants');
      }
      requestedQty = input.requestedQty;
      requestedUnit = input.requestedUnit ?? variant.price.unitOfMeasure;
      if (!variant.price.unitOfMeasure) {
        throw new Error('Per-unit pricing requires unitOfMeasure on variant');
      }
      baseUnits = convertQuantity(requestedQty, requestedUnit, variant.price.unitOfMeasure);
    }

    const rawTotal = unitPriceEffective * baseUnits;
    const lineTotal = Math.round(rawTotal);

    const weightPerUnit = extractWeightPerUnit(product, variant);
    const weightGrams = Math.round(weightPerUnit * baseUnits);

    subtotal += lineTotal;
    totalWeightGrams += weightGrams;

    const attributeLabels = variantAttributeLabelsByType.get(product.productTypeId.toString());

    const invoiceLine: InvoiceLineSnapshot = {
      productId: toObjectId(input.productId),
      productSlug: product.slug,
      variantId: toObjectId(input.variantId),
      sku: variant.sku,
      title: product.title,
      variantSummary: variantSummary(variant, attributeLabels),
      priceModel: variant.price.model,
      unitOfMeasure: variant.price.unitOfMeasure,
      qty,
      requestedQty,
      requestedUnit,
      unitPriceBase,
      variantOfferAmount,
      unitPriceEffective,
      unitCostSnapshot,
      lineTotal,
      weightGrams: weightGrams > 0 ? weightGrams : undefined,
      attributesSnapshot: attributesSnapshot(variant),
      mediaId: resolvePrimaryMediaId(variant),
    };

    const categoryIds = (product.categories ?? []).map((cat) =>
      cat instanceof Types.ObjectId ? cat.toString() : String(cat),
    );
    const offerLine: OfferValidationLine = {
      lineSubtotal: lineTotal,
      productTypeId: product.productTypeId.toString(),
      categoryIds,
    };

    productTypeVersions[product.productTypeId.toString()] = product.typeVersion;

    builtLines.push({ invoiceLine, offerLine, product, variant });
  }

  return { builtLines, subtotal, totalWeightGrams, productTypeVersions };
}

/**
 * Judge an offer code against a cart without quoting shipping. The storefront
 * needs a verdict on the code while the customer is still typing it — long
 * before an address or a carrier exists — so this deliberately stops at the
 * subtotal instead of going through `computePricing`.
 */
export async function evaluateOfferForCartLines(input: {
  code: string;
  lines: InvoiceLineInput[];
  userId?: string;
  hasSavedCartRecovery?: boolean;
  now?: Date;
}): Promise<ValidateForCartResult> {
  const now = input.now ?? new Date();
  const { builtLines, subtotal } = await buildLines(input.lines, now);

  return validateForCart({
    code: input.code,
    userId: input.userId,
    subtotal,
    lineItems: builtLines.map((line) => line.offerLine),
    hasSavedCartRecovery: input.hasSavedCartRecovery,
    now,
  });
}

export async function computePricing(
  input: InvoicePricingInput,
  options: PricingOptions = {},
): Promise<PricingComputation> {
  const now = input.now ?? new Date();
  const { builtLines, subtotal, totalWeightGrams, productTypeVersions } = await buildLines(
    input.lines,
    now,
    options.session,
  );

  const offerLines = builtLines.map((line) => line.offerLine);
  let discountTotal = 0;
  let transportFree = false;
  let offerType: OfferType | undefined;
  let offerSnapshot: OfferSnapshot | undefined;

  if (input.offerCode) {
    const offerResult = await validateForCart({
      code: input.offerCode,
      userId: input.userId,
      subtotal,
      lineItems: offerLines,
      hasSavedCartRecovery: input.hasSavedCartRecovery,
      now,
    });

    if (!offerResult.ok) {
      throw new Error(`Offer invalid: ${offerResult.reason}`);
    }

    discountTotal = offerResult.discountToman;
    transportFree = offerResult.transportFree;
    offerType = offerResult.type;
    offerSnapshot = buildOfferSnapshot(offerResult.offer);
  }

  const transportQuote = await quoteShipping({
    carrierId: input.transportId,
    totalWeightGrams,
    destinationState: input.address?.state,
    destinationCity: input.address?.city,
    destinationRegion: input.address?.city ?? input.address?.state,
  });
  if (!transportQuote.ok) {
    throw new Error(`Transport quote failed: ${transportQuote.reason}`);
  }

  const paymentMethod: ShippingPaymentMethod =
    input.shippingPaymentMethod === 'on_delivery' ? 'on_delivery' : 'online';
  const baseShippingPrice = transportQuote.price;
  const effectiveShippingPrice = transportFree ? 0 : baseShippingPrice;
  const chargeNow = paymentMethod === 'online';
  const chargedPrice = chargeNow ? effectiveShippingPrice : 0;
  const deferredPrice = chargeNow ? 0 : effectiveShippingPrice;
  const shippingTotal = chargedPrice;
  const shippingDiscount = transportFree ? baseShippingPrice : 0;
  const itemDiscountClamped = clampNonNegative(discountTotal);
  const discountClamped = clampNonNegative(itemDiscountClamped + shippingDiscount);
  const grandTotal = Math.max(0, subtotal - itemDiscountClamped + shippingTotal);

  return {
    lines: builtLines.map((line) => line.invoiceLine),
    subtotal,
    totalWeightGrams,
    offer:
      offerType && input.offerCode
        ? {
            code: input.offerCode.trim().toUpperCase(),
            type: offerType,
            discount: discountClamped,
            transportFree,
            snapshot: offerSnapshot ?? {},
            validation: {
              subtotal,
              lineItems: offerLines,
              hasSavedCartRecovery: input.hasSavedCartRecovery,
              now,
            },
          }
        : undefined,
    shipping: {
      price: effectiveShippingPrice,
      breakdown: transportQuote.breakdown,
      transportId: toObjectId(input.transportId),
      transportName: transportQuote.carrier.name,
      chargedPrice,
      deferredPrice,
      paymentMethod,
      rowLabel: transportQuote.carrier.pricingRows?.[transportQuote.rowIndex]?.label ?? undefined,
      eta: transportQuote.eta,
    },
    discountTotal: discountClamped,
    shippingTotal,
    grandTotal,
    productTypeVersions,
  };
}
