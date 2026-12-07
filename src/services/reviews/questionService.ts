import { Types } from 'mongoose';
import { ProductQuestionModel } from '@/models/reviews/ProductQuestion';

export type PublicQuestion = {
  id: string;
  question: string;
  askerName?: string;
  answer: string;
  answeredAt?: string;
  createdAt: string;
};

/** Answered, moderated questions for public display on a product page. */
export async function getAnsweredQuestions(
  productId: Types.ObjectId | string,
  limit = 20,
): Promise<PublicQuestion[]> {
  if (!Types.ObjectId.isValid(String(productId))) return [];
  const rows = await ProductQuestionModel.find({
    productId: new Types.ObjectId(String(productId)),
    status: 'answered',
  })
    .sort({ answeredAt: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  return rows.map((row) => ({
    id: row._id.toString(),
    question: row.question,
    askerName: row.askerName?.trim() || undefined,
    answer: row.answer ?? '',
    answeredAt: row.answeredAt instanceof Date ? row.answeredAt.toISOString() : undefined,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : new Date().toISOString(),
  }));
}

export type AdminQuestion = {
  id: string;
  productSlug: string;
  productTitle?: string;
  question: string;
  askerName?: string;
  answer?: string;
  status: 'pending' | 'answered' | 'rejected';
  createdAt: string | null;
};

const ALLOWED_STATUS = new Set(['pending', 'answered', 'rejected']);

/** Admin: paginated list of questions for moderation. */
export async function listQuestions(input: {
  status?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<{ items: AdminQuestion[]; total: number; page: number; pageSize: number }> {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 30));
  const query: Record<string, unknown> = {};
  if (input.status && ALLOWED_STATUS.has(input.status)) query.status = input.status;

  const [rows, total] = await Promise.all([
    ProductQuestionModel.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ProductQuestionModel.countDocuments(query),
  ]);

  return {
    items: rows.map((row) => ({
      id: row._id.toString(),
      productSlug: row.productSlug,
      productTitle: row.productTitle ?? undefined,
      question: row.question,
      askerName: row.askerName ?? undefined,
      answer: row.answer ?? undefined,
      status: row.status as AdminQuestion['status'],
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : null,
    })),
    total,
    page,
    pageSize,
  };
}

/** Admin: answer / reject / reopen a question. Returns the productSlug and new status. */
export async function moderateQuestion(input: {
  id: string;
  action: 'answer' | 'reject' | 'pending';
  answer?: string;
  answeredBy?: Types.ObjectId | string;
}): Promise<{ ok: true; productSlug: string; status: string } | { ok: false; reason: string }> {
  if (!Types.ObjectId.isValid(input.id)) return { ok: false, reason: 'invalid_id' };

  const update: Record<string, unknown> = {};
  const unset: Record<string, unknown> = {};
  if (input.action === 'answer') {
    if (!input.answer?.trim()) return { ok: false, reason: 'answer_required' };
    update.status = 'answered';
    update.answer = input.answer.trim();
    update.answeredAt = new Date();
    if (input.answeredBy) update.answeredBy = new Types.ObjectId(String(input.answeredBy));
  } else if (input.action === 'reject') {
    update.status = 'rejected';
  } else {
    update.status = 'pending';
    unset.answer = 1;
    unset.answeredAt = 1;
    unset.answeredBy = 1;
  }

  const doc = await ProductQuestionModel.findByIdAndUpdate(
    input.id,
    { $set: update, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { new: true, projection: { productSlug: 1, status: 1 } },
  ).lean();

  if (!doc) return { ok: false, reason: 'not_found' };
  return { ok: true, productSlug: doc.productSlug, status: String(doc.status) };
}

export async function submitQuestion(input: {
  productId: string;
  productSlug: string;
  productTitle?: string;
  question: string;
  askerName?: string;
  phone?: string;
}): Promise<{ ok: true; id: string } | { ok: false; reason: string }> {
  if (!Types.ObjectId.isValid(input.productId)) {
    return { ok: false, reason: 'invalid_product' };
  }
  const question = input.question.trim();
  if (question.length < 5) {
    return { ok: false, reason: 'question_too_short' };
  }
  const doc = await ProductQuestionModel.create({
    productId: new Types.ObjectId(input.productId),
    productSlug: input.productSlug,
    productTitle: input.productTitle,
    question,
    askerName: input.askerName?.trim() || undefined,
    phone: input.phone?.trim() || undefined,
    status: 'pending',
  });
  return { ok: true, id: doc._id.toString() };
}
