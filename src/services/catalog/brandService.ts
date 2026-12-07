import { Types } from 'mongoose';

import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import BrandModel, { type BrandDocument } from '@/models/catalog/Brand';

export type BrandDTO = {
  id: string;
  name: string;
  slug: string;
  mediaId: string | null;
  position: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

type BrandSource = {
  _id: Types.ObjectId | string;
  name: string;
  slug: string;
  mediaId?: Types.ObjectId | string | null;
  position?: number | null;
  active?: boolean | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapBrand(doc: BrandSource): BrandDTO {
  const mediaId = doc.mediaId
    ? typeof doc.mediaId === 'string'
      ? doc.mediaId
      : doc.mediaId.toString()
    : null;

  return {
    id: typeof doc._id === 'string' ? doc._id : doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    mediaId,
    position: typeof doc.position === 'number' ? doc.position : 0,
    // Documents written before the flag existed have no value; treat them as on.
    active: doc.active !== false,
    createdAt: toIso(doc.createdAt),
    updatedAt: toIso(doc.updatedAt),
  };
}

/** Case- and whitespace-insensitive key, so "Nike" and "nike " are one brand. */
export function brandSlug(name: string): string {
  return name.trim().toLowerCase();
}

export async function listBrands(): Promise<BrandDTO[]> {
  const docs = await BrandModel.find({}).sort({ position: 1, name: 1 }).lean<BrandDocument[]>();
  return docs.map((doc) => mapBrand(doc as unknown as BrandSource));
}

export async function createBrand(input: {
  name: string;
  mediaId?: string;
  position?: number;
}): Promise<BrandDTO> {
  const name = input.name.trim();
  const doc = await BrandModel.create({
    name,
    slug: brandSlug(name),
    mediaId: input.mediaId ? new Types.ObjectId(input.mediaId) : undefined,
    position: input.position ?? 0,
    active: true,
  });

  await revalidateTag(TAGS.BRANDS);
  await revalidatePath('/');

  return mapBrand(doc.toObject() as unknown as BrandSource);
}

/**
 * Partial update. Only the keys present are written, so sending just a position
 * cannot blank a brand's logo.
 *
 * `mediaId: null` is the explicit "remove the logo" signal — distinct from
 * omitting the key, which leaves it untouched.
 */
export async function updateBrand(
  id: string,
  input: { name?: string; mediaId?: string | null; position?: number; active?: boolean },
): Promise<BrandDTO | null> {
  const update: Record<string, unknown> = {};

  if (typeof input.name === 'string') {
    const name = input.name.trim();
    update.name = name;
    // Slug is derived, never supplied — otherwise the unique index stops
    // matching the name it is meant to protect.
    update.slug = brandSlug(name);
  }
  if (input.mediaId !== undefined) {
    update.mediaId = input.mediaId ? new Types.ObjectId(input.mediaId) : null;
  }
  if (typeof input.position === 'number') update.position = input.position;
  if (typeof input.active === 'boolean') update.active = input.active;

  if (Object.keys(update).length === 0) return null;

  const doc = await BrandModel.findByIdAndUpdate(id, { $set: update }, { new: true }).lean();
  if (!doc) return null;

  await revalidateTag(TAGS.BRANDS);
  await revalidatePath('/');

  return mapBrand(doc as unknown as BrandSource);
}

export async function deleteBrand(id: string): Promise<boolean> {
  const result = await BrandModel.deleteOne({ _id: new Types.ObjectId(id) });
  if (result.deletedCount > 0) {
    await revalidateTag(TAGS.BRANDS);
    await revalidatePath('/');
    return true;
  }
  return false;
}
