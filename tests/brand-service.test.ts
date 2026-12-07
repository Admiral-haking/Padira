import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';

const { find, create, findByIdAndUpdate, deleteOne, revalidatePath, revalidateTag } = vi.hoisted(
  () => ({
    find: vi.fn(),
    create: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    deleteOne: vi.fn(),
    revalidatePath: vi.fn(),
    revalidateTag: vi.fn(),
  }),
);

vi.mock('@/models/catalog/Brand', () => ({
  default: { find, create, findByIdAndUpdate, deleteOne },
}));
vi.mock('@/lib/cache', () => ({
  revalidatePath,
  revalidateTag,
  TAGS: { BRANDS: 'brands' },
}));

import { brandSlug, createBrand, deleteBrand, updateBrand } from '@/services/catalog/brandService';

const id = new Types.ObjectId();
const mediaId = new Types.ObjectId();
const dates = {
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z'),
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('brand service', () => {
  it('normalizes only surrounding whitespace and case for the stable slug', () => {
    expect(brandSlug('  Nike  ')).toBe('nike');
    expect(brandSlug('برند تست')).toBe('برند تست');
  });

  it('creates a trimmed brand with a derived slug and safe defaults', async () => {
    create.mockResolvedValueOnce({
      toObject: () => ({ _id: id, name: 'Nike', slug: 'nike', ...dates }),
    });

    await expect(createBrand({ name: '  Nike  ' })).resolves.toMatchObject({
      id: id.toString(),
      name: 'Nike',
      slug: 'nike',
      mediaId: null,
      position: 0,
      active: true,
    });
    expect(create).toHaveBeenCalledWith({
      name: 'Nike',
      slug: 'nike',
      mediaId: undefined,
      position: 0,
      active: true,
    });
    expect(revalidateTag).toHaveBeenCalledWith('brands');
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('updates only supplied fields and derives the slug when the name changes', async () => {
    findByIdAndUpdate.mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({ _id: id, name: 'New Nike', slug: 'new nike', ...dates }),
    });

    await expect(updateBrand(id.toString(), { name: ' New Nike ' })).resolves.toMatchObject({
      name: 'New Nike',
      slug: 'new nike',
    });
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      id.toString(),
      { $set: { name: 'New Nike', slug: 'new nike' } },
      { new: true },
    );
  });

  it('returns null without writing when a partial update has no supplied fields', async () => {
    await expect(updateBrand(id.toString(), {})).resolves.toBeNull();
    expect(findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('distinguishes explicit logo removal from an omitted logo field', async () => {
    findByIdAndUpdate.mockReturnValue({
      lean: vi
        .fn()
        .mockResolvedValue({ _id: id, name: 'Nike', slug: 'nike', mediaId: null, ...dates }),
    });
    await updateBrand(id.toString(), { mediaId: null });
    expect(findByIdAndUpdate.mock.calls[0][1]).toEqual({ $set: { mediaId: null } });

    findByIdAndUpdate.mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({ _id: id, name: 'Nike', slug: 'nike', mediaId, ...dates }),
    });
    await updateBrand(id.toString(), { position: 2 });
    expect(findByIdAndUpdate.mock.calls[1][1]).toEqual({ $set: { position: 2 } });
  });

  it('reports deletion only when the database deleted a document', async () => {
    deleteOne.mockResolvedValueOnce({ deletedCount: 0 });
    await expect(deleteBrand(id.toString())).resolves.toBe(false);
    expect(revalidateTag).not.toHaveBeenCalled();

    deleteOne.mockResolvedValueOnce({ deletedCount: 1 });
    await expect(deleteBrand(id.toString())).resolves.toBe(true);
    expect(revalidateTag).toHaveBeenCalledWith('brands');
  });
});
