import mongoose, { type ClientSession } from 'mongoose';
import { OfferModel, type OfferDocument } from '@/models/orders/Offer';
import { InvoiceModel } from '@/models/orders/Invoice';
import {
  OfferRedemptionModel,
  type OfferRedemptionDocument,
} from '@/models/orders/OfferRedemption';
import { clampNonNegative, floorInt } from '@/lib/calc';
import { supportsMongoTransactions } from '@/lib/mongo';
import { currentSiteKey, scopedSiteRecord } from '@/services/settings/siteScope';

export type OfferType = 'percentage' | 'absolute' | 'transport';

export interface OfferValidationLine {
  lineSubtotal?: number;
  productTypeId?: string;
  categoryIds?: string[];
}

export interface ValidateForCartInput {
  code: string;
  userId?: string;
  subtotal: number;
  lineItems?: OfferValidationLine[];
  hasSavedCartRecovery?: boolean;
  now?: Date;
}

/**
 * The conditions attached to a code, in a shape that is safe to hand to the
 * storefront. Customers only ever saw "کد تخفیف معتبر نیست"; carrying the rules
 * out of the validator is what lets the cart explain *why* a code did not apply
 * (and what the rules are while it still does).
 */
export interface OfferRestrictionSummary {
  type?: OfferType;
  amount?: number;
  minOrderSubtotal?: number;
  startsAt?: string;
  endsAt?: string;
  firstOrderOnly?: boolean;
  cartRecoveryOnly?: boolean;
  usageLimitPerUser?: number;
  /** True when the code only covers some product types/categories in the cart. */
  limitedToSelection?: boolean;
  /** True when the code is reserved for a hand-picked list of customers. */
  limitedToUsers?: boolean;
}

export interface ValidateForCartResult {
  ok: boolean;
  type?: OfferType;
  discountToman: number;
  transportFree: boolean;
  reason?: string;
  offer?: OfferDocument;
  /** Present whenever the code exists, on both the accepted and rejected paths. */
  restrictions?: OfferRestrictionSummary;
  /** Cart subtotal the code was judged against. */
  subtotal?: number;
  /** Portion of the subtotal the code may actually discount. */
  eligibleSubtotal?: number;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function computeEligibleSubtotal(
  subtotal: number,
  lineItems: OfferValidationLine[] | undefined,
  allowedProductTypeIds: mongoose.Types.ObjectId[] | undefined,
  allowedCategoryIds: mongoose.Types.ObjectId[] | undefined,
) {
  const hasProductTypeRestriction = !!(allowedProductTypeIds && allowedProductTypeIds.length);
  const hasCategoryRestriction = !!(allowedCategoryIds && allowedCategoryIds.length);

  if (!hasProductTypeRestriction && !hasCategoryRestriction) {
    return subtotal;
  }

  if (!lineItems || lineItems.length === 0) {
    return 0;
  }

  const productTypeSet = new Set<string>((allowedProductTypeIds ?? []).map(String));
  const categorySet = new Set<string>((allowedCategoryIds ?? []).map(String));

  let eligible = 0;

  for (const line of lineItems) {
    const matchesProductType =
      !hasProductTypeRestriction ||
      (line.productTypeId && productTypeSet.has(String(line.productTypeId)));

    const matchesCategory =
      !hasCategoryRestriction ||
      (line.categoryIds &&
        line.categoryIds.some((categoryId) => categorySet.has(String(categoryId))));

    if (matchesProductType && matchesCategory) {
      eligible += line.lineSubtotal ?? 0;
    }
  }

  return eligible;
}

function summarizeRestrictions(offer: OfferDocument): OfferRestrictionSummary {
  return {
    type: offer.type as OfferType,
    amount: offer.amount ?? undefined,
    minOrderSubtotal: offer.minOrderSubtotal ?? undefined,
    startsAt: offer.startsAt ? offer.startsAt.toISOString() : undefined,
    endsAt: offer.endsAt ? offer.endsAt.toISOString() : undefined,
    firstOrderOnly: offer.firstOrderOnly ?? undefined,
    cartRecoveryOnly: offer.cartRecoveryOnly ?? undefined,
    usageLimitPerUser: offer.usageLimitPerUser ?? undefined,
    limitedToSelection: Boolean(
      offer.allowedProductTypeIds?.length || offer.allowedCategoryIds?.length,
    ),
    limitedToUsers: Boolean(offer.allowedUserIds?.length),
  };
}

export async function validateForCart(input: ValidateForCartInput): Promise<ValidateForCartResult> {
  const { subtotal, userId, now = new Date(), lineItems, hasSavedCartRecovery = false } = input;
  const code = normalizeCode(input.code);

  if (!code) {
    return { ok: false, discountToman: 0, transportFree: false, reason: 'code_required', subtotal };
  }

  const offer = await OfferModel.findOne(scopedSiteRecord({ code })).exec();
  if (!offer) {
    return { ok: false, discountToman: 0, transportFree: false, reason: 'not_found', subtotal };
  }

  const restrictions = summarizeRestrictions(offer);
  const reject = (reason: string, eligibleSubtotal?: number): ValidateForCartResult => ({
    ok: false,
    discountToman: 0,
    transportFree: false,
    reason,
    offer,
    restrictions,
    subtotal,
    eligibleSubtotal,
  });

  if (!offer.isActive) {
    return reject('inactive');
  }

  if (offer.startsAt && now < offer.startsAt) {
    return reject('not_started');
  }

  if (offer.endsAt && now > offer.endsAt) {
    return reject('expired');
  }

  if (offer.usageLimitTotal != null && offer.timesRedeemed >= offer.usageLimitTotal) {
    return reject('usage_limit_reached');
  }

  if (offer.allowedUserIds && offer.allowedUserIds.length) {
    if (!userId) {
      return reject('user_required');
    }
    const allowedUsers = new Set(offer.allowedUserIds.map(String));
    if (!allowedUsers.has(userId)) {
      return reject('user_not_allowed');
    }
  }

  if (offer.firstOrderOnly) {
    if (!userId) {
      return reject('user_required');
    }
    const previousOrderCount = await InvoiceModel.countDocuments({
      site: currentSiteKey(),
      userId: new mongoose.Types.ObjectId(userId),
      status: { $nin: ['draft', 'canceled', 'refunded'] },
    }).exec();
    if (previousOrderCount > 0) {
      return reject('first_order_only');
    }
  }

  if (offer.cartRecoveryOnly && !hasSavedCartRecovery) {
    return reject('cart_recovery_only');
  }

  if (offer.usageLimitPerUser && offer.usageLimitPerUser > 0 && userId) {
    const redemption = await OfferRedemptionModel.findOne({ offerId: offer._id, userId }).lean();
    if (redemption && redemption.count >= offer.usageLimitPerUser) {
      return reject('per_user_limit_reached');
    }
  }

  const eligibleSubtotal = computeEligibleSubtotal(
    subtotal,
    lineItems,
    offer.allowedProductTypeIds,
    offer.allowedCategoryIds,
  );

  if (restrictions.limitedToSelection && eligibleSubtotal <= 0) {
    return reject('no_eligible_lines', eligibleSubtotal);
  }

  if (offer.minOrderSubtotal && eligibleSubtotal < offer.minOrderSubtotal) {
    return reject('min_subtotal', eligibleSubtotal);
  }

  let discount = 0;
  let transportFree = false;

  switch (offer.type) {
    case 'percentage': {
      if (offer.amount == null) {
        return reject('invalid_percentage_amount', eligibleSubtotal);
      }
      discount = floorInt((eligibleSubtotal * offer.amount) / 100);
      break;
    }
    case 'absolute': {
      if (offer.amount == null) {
        return reject('invalid_absolute_amount', eligibleSubtotal);
      }
      discount = Math.min(eligibleSubtotal, offer.amount);
      break;
    }
    case 'transport': {
      transportFree = true;
      discount = 0;
      break;
    }
    default:
      return reject('unsupported_type', eligibleSubtotal);
  }

  discount = clampNonNegative(discount);

  return {
    ok: true,
    type: offer.type,
    discountToman: discount,
    transportFree,
    offer,
    restrictions,
    subtotal,
    eligibleSubtotal,
  };
}

interface RedeemAtomicInput {
  code: string;
  userId?: string;
  session?: ClientSession;
  validation?: Omit<ValidateForCartInput, 'code' | 'userId'>;
}

interface RedeemAtomicResult {
  ok: boolean;
  reason?: string;
}

interface ReleaseRedemptionInput {
  code?: string | null;
  userId?: unknown;
  session?: ClientSession;
}

async function redeemWithSession(
  session: ClientSession,
  code: string,
  userId?: string,
  validation?: RedeemAtomicInput['validation'],
): Promise<RedeemAtomicResult> {
  const offer = await OfferModel.findOne(scopedSiteRecord({ code }), null, { session });
  if (!offer) {
    return { ok: false, reason: 'not_found' };
  }

  const now = validation?.now ?? new Date();

  if (!offer.isActive) {
    return { ok: false, reason: 'inactive' };
  }

  if (offer.startsAt && now < offer.startsAt) {
    return { ok: false, reason: 'not_started' };
  }

  if (offer.endsAt && now > offer.endsAt) {
    return { ok: false, reason: 'expired' };
  }

  if (offer.usageLimitTotal != null && offer.timesRedeemed >= offer.usageLimitTotal) {
    return { ok: false, reason: 'usage_limit_reached' };
  }

  if (offer.allowedUserIds && offer.allowedUserIds.length) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }
    const allowedUsers = new Set(offer.allowedUserIds.map(String));
    if (!allowedUsers.has(userId)) {
      return { ok: false, reason: 'user_not_allowed' };
    }
  }

  if (offer.firstOrderOnly) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }
    const previousOrderCount = await InvoiceModel.countDocuments({
      site: currentSiteKey(),
      userId: new mongoose.Types.ObjectId(userId),
      status: { $nin: ['draft', 'canceled', 'refunded'] },
    })
      .session(session)
      .exec();
    if (previousOrderCount > 0) {
      return { ok: false, reason: 'first_order_only' };
    }
  }

  if (offer.cartRecoveryOnly && !validation?.hasSavedCartRecovery) {
    return { ok: false, reason: 'cart_recovery_only' };
  }

  if (validation) {
    const eligibleSubtotal = computeEligibleSubtotal(
      validation.subtotal,
      validation.lineItems,
      offer.allowedProductTypeIds,
      offer.allowedCategoryIds,
    );
    const hasSelectionLimit = Boolean(
      offer.allowedProductTypeIds?.length || offer.allowedCategoryIds?.length,
    );
    if (hasSelectionLimit && eligibleSubtotal <= 0) {
      return { ok: false, reason: 'no_eligible_lines' };
    }
    if (offer.minOrderSubtotal && eligibleSubtotal < offer.minOrderSubtotal) {
      return { ok: false, reason: 'min_subtotal' };
    }
  }

  if (offer.usageLimitPerUser && offer.usageLimitPerUser > 0) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }

    const redemption = await OfferRedemptionModel.findOneAndUpdate(
      { offerId: offer._id, userId },
      { $inc: { count: 1 }, $setOnInsert: { offerId: offer._id, userId } },
      { session, new: true, upsert: true, setDefaultsOnInsert: true },
    );

    if (redemption.count > offer.usageLimitPerUser) {
      return { ok: false, reason: 'per_user_limit_reached' };
    }
  }

  const filter: Record<string, unknown> = { _id: offer._id };
  if (offer.usageLimitTotal != null) {
    filter.timesRedeemed = { $lt: offer.usageLimitTotal };
  }

  const updateResult = await OfferModel.updateOne(
    filter,
    { $inc: { timesRedeemed: 1 } },
    { session },
  );
  if (updateResult.modifiedCount !== 1) {
    return { ok: false, reason: 'usage_limit_reached' };
  }

  return { ok: true };
}

async function redeemWithoutTransaction(
  code: string,
  userId?: string,
  validation?: RedeemAtomicInput['validation'],
): Promise<RedeemAtomicResult> {
  const offer = await OfferModel.findOne(scopedSiteRecord({ code }));
  if (!offer) {
    return { ok: false, reason: 'not_found' };
  }

  const now = validation?.now ?? new Date();

  if (!offer.isActive) {
    return { ok: false, reason: 'inactive' };
  }

  if (offer.startsAt && now < offer.startsAt) {
    return { ok: false, reason: 'not_started' };
  }

  if (offer.endsAt && now > offer.endsAt) {
    return { ok: false, reason: 'expired' };
  }

  if (offer.usageLimitTotal != null && offer.timesRedeemed >= offer.usageLimitTotal) {
    return { ok: false, reason: 'usage_limit_reached' };
  }

  if (offer.allowedUserIds && offer.allowedUserIds.length) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }
    const allowedUsers = new Set(offer.allowedUserIds.map(String));
    if (!allowedUsers.has(userId)) {
      return { ok: false, reason: 'user_not_allowed' };
    }
  }

  if (offer.firstOrderOnly) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }
    const previousOrderCount = await InvoiceModel.countDocuments({
      site: currentSiteKey(),
      userId: new mongoose.Types.ObjectId(userId),
      status: { $nin: ['draft', 'canceled', 'refunded'] },
    }).exec();
    if (previousOrderCount > 0) {
      return { ok: false, reason: 'first_order_only' };
    }
  }

  if (offer.cartRecoveryOnly && !validation?.hasSavedCartRecovery) {
    return { ok: false, reason: 'cart_recovery_only' };
  }

  if (validation) {
    const eligibleSubtotal = computeEligibleSubtotal(
      validation.subtotal,
      validation.lineItems,
      offer.allowedProductTypeIds,
      offer.allowedCategoryIds,
    );
    const hasSelectionLimit = Boolean(
      offer.allowedProductTypeIds?.length || offer.allowedCategoryIds?.length,
    );
    if (hasSelectionLimit && eligibleSubtotal <= 0) {
      return { ok: false, reason: 'no_eligible_lines' };
    }
    if (offer.minOrderSubtotal && eligibleSubtotal < offer.minOrderSubtotal) {
      return { ok: false, reason: 'min_subtotal' };
    }
  }

  let redemptionDoc: OfferRedemptionDocument | null = null;
  if (offer.usageLimitPerUser && offer.usageLimitPerUser > 0) {
    if (!userId) {
      return { ok: false, reason: 'user_required' };
    }

    redemptionDoc = await OfferRedemptionModel.findOneAndUpdate(
      { offerId: offer._id, userId },
      { $inc: { count: 1 }, $setOnInsert: { offerId: offer._id, userId } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );

    if ((redemptionDoc?.count ?? 0) > offer.usageLimitPerUser) {
      if (redemptionDoc) {
        await OfferRedemptionModel.updateOne({ _id: redemptionDoc._id }, { $inc: { count: -1 } });
      }
      return { ok: false, reason: 'per_user_limit_reached' };
    }
  }

  const filter: Record<string, unknown> = { _id: offer._id };
  if (offer.usageLimitTotal != null) {
    filter.timesRedeemed = { $lt: offer.usageLimitTotal };
  }

  const updateResult = await OfferModel.updateOne(filter, { $inc: { timesRedeemed: 1 } });
  if (updateResult.modifiedCount !== 1) {
    if (redemptionDoc) {
      await OfferRedemptionModel.updateOne({ _id: redemptionDoc._id }, { $inc: { count: -1 } });
    }
    return { ok: false, reason: 'usage_limit_reached' };
  }

  return { ok: true };
}

export async function redeemAtomic({
  code,
  userId,
  session,
  validation,
}: RedeemAtomicInput): Promise<RedeemAtomicResult> {
  const normalized = normalizeCode(code);

  if (session) {
    return redeemWithSession(session, normalized, userId, validation);
  }

  if (!supportsMongoTransactions()) {
    return redeemWithoutTransaction(normalized, userId, validation);
  }

  const localSession = await mongoose.startSession();
  let result: RedeemAtomicResult = { ok: false, reason: 'unknown' };

  try {
    await localSession.withTransaction(async () => {
      result = await redeemWithSession(localSession, normalized, userId, validation);
      if (!result.ok) {
        await localSession.abortTransaction();
      }
    });
  } catch (error) {
    if ((error as { code?: number }).code === 20) {
      return redeemWithoutTransaction(normalized, userId, validation);
    }
    throw error;
  } finally {
    await localSession.endSession();
  }

  return result;
}

export async function releaseRedemption({
  code,
  userId,
  session,
}: ReleaseRedemptionInput): Promise<void> {
  const normalized = typeof code === 'string' ? normalizeCode(code) : '';
  if (!normalized) return;

  const offer = await OfferModel.findOne(scopedSiteRecord({ code: normalized }), null, { session });
  if (!offer) return;

  await OfferModel.updateOne(
    { _id: offer._id, timesRedeemed: { $gt: 0 } },
    { $inc: { timesRedeemed: -1 } },
    { session },
  );

  if (!userId) return;

  await OfferRedemptionModel.updateOne(
    { offerId: offer._id, userId, count: { $gt: 0 } },
    { $inc: { count: -1 } },
    { session },
  );
}
