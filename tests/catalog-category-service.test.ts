import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  exists: vi.fn(),
  findByIdAndUpdate: vi.fn(),
  findByIdAndDelete: vi.fn(),
  updateOne: vi.fn(),
  indexCategory: vi.fn(),
  removeCategoryFromIndex: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  buildFlexibleSearchRegex: vi.fn(),
}));

vi.mock('@/models/catalog/Category', () => ({
  default: {
    find: mocks.find,
    findOne: mocks.findOne,
    create: mocks.create,
    exists: mocks.exists,
    findByIdAndUpdate: mocks.findByIdAndUpdate,
    findByIdAndDelete: mocks.findByIdAndDelete,
    updateOne: mocks.updateOne,
  },
}));
vi.mock('@/models/catalog/ProductType', () => ({ default: { exists: mocks.exists } }));
vi.mock('@/services/search/searchIndex', () => ({
  indexCategory: mocks.indexCategory,
  removeCategoryFromIndex: mocks.removeCategoryFromIndex,
}));
vi.mock('@/lib/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  TAGS: { CATEGORY_TREE: 'category:tree', CATALOG: 'catalog' },
}));
vi.mock('@/utils/text', () => ({ buildFlexibleSearchRegex: mocks.buildFlexibleSearchRegex }));
vi.mock('@/services/settings/siteScope', () => ({
  defaultSitesForNewItem: () => ['ghalb', 'saraye'],
  scopedToSite: (query: Record<string, unknown>) => ({ siteKey: 'ghalb', ...query }),
}));

import {
  createCategory,
  deleteCategory,
  getWithBreadcrumb,
  listChildren,
  searchCategories,
  subtreeIds,
  updateCategory,
} from '@/services/catalog/categoryService';

const rootId = '507f1f77bcf86cd799439011';
const productTypeId = '507f1f77bcf86cd799439012';

function execQuery(value: unknown) {
  return { exec: vi.fn().mockResolvedValue(value) };
}

function chainQuery(value: unknown) {
  return {
    sort: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    exec: vi.fn().mockResolvedValue(value),
  };
}

describe('catalog category service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.indexCategory.mockResolvedValue(undefined);
    mocks.removeCategoryFromIndex.mockResolvedValue(undefined);
    mocks.revalidatePath.mockResolvedValue(undefined);
    mocks.revalidateTag.mockResolvedValue(undefined);
    mocks.buildFlexibleSearchRegex.mockReturnValue(undefined);
  });

  it('requires a product type for a root category', async () => {
    await expect(createCategory({ name: 'Shoes', slug: 'shoes' })).rejects.toThrow(
      'Root category requires a product type',
    );
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('creates a root with product type and default site visibility', async () => {
    const doc = { _id: rootId, path: 'shoes', slug: 'shoes' };
    mocks.exists.mockResolvedValueOnce(true);
    mocks.create.mockResolvedValueOnce(doc);

    await expect(createCategory({ name: 'Shoes', slug: 'shoes', productTypeId })).resolves.toBe(
      doc,
    );
    const payload = mocks.create.mock.calls[0][0];
    expect(payload.productTypeId.toString()).toBe(productTypeId);
    expect(payload.parentId).toBeNull();
    expect(payload.path).toBe('shoes');
    expect(payload.sites).toEqual(['ghalb', 'saraye']);
    expect(mocks.indexCategory).toHaveBeenCalledWith(doc);
  });

  it('inherits parent sites and hierarchy for a child category', async () => {
    const parent = {
      _id: rootId,
      path: 'shoes',
      ancestors: [],
      depth: 0,
      sites: ['ghalb'],
    };
    const doc = { _id: 'child', path: 'shoes/running', slug: 'running' };
    mocks.findOne.mockReturnValueOnce(execQuery(parent));
    mocks.create.mockResolvedValueOnce(doc);

    await createCategory({ name: 'Running', slug: 'running', parentId: rootId });
    const payload = mocks.create.mock.calls[0][0];
    expect(payload.path).toBe('shoes/running');
    expect(payload.depth).toBe(1);
    expect(payload.ancestors[0].toString()).toBe(rootId);
    expect(payload.sites).toEqual(['ghalb']);
  });

  it('returns the complete subtree and rejects an unknown root', async () => {
    mocks.findOne.mockReturnValueOnce(execQuery({ _id: rootId }));
    mocks.find
      .mockReturnValueOnce(execQuery([{ _id: productTypeId }]))
      .mockReturnValueOnce(execQuery([{ _id: 'leaf' }]));

    const ids = await subtreeIds(rootId);
    expect(ids).toHaveLength(2);
    expect(ids[0].toString()).toBe(rootId);

    mocks.findOne.mockReturnValueOnce(execQuery(null));
    await expect(subtreeIds(rootId)).rejects.toThrow('Category not found');
  });

  it('lists children and searches with escaped path prefixes', async () => {
    mocks.find.mockReturnValue(chainQuery([{ _id: 'child' }]));
    await expect(listChildren(null)).resolves.toEqual([{ _id: 'child' }]);
    expect(mocks.find).toHaveBeenCalledWith({ siteKey: 'ghalb', parentId: null });

    mocks.buildFlexibleSearchRegex.mockReturnValueOnce(/shoe/i);
    mocks.find.mockReturnValueOnce(chainQuery([]));
    await searchCategories({ q: 'shoe', pathPrefix: 'men.shoes' });
    expect(mocks.find).toHaveBeenLastCalledWith({
      siteKey: 'ghalb',
      name: /shoe/i,
      path: { $regex: '^men\\.shoes' },
    });
  });

  it('returns a breadcrumb scoped to the current site', async () => {
    const category = { _id: rootId, ancestors: [] };
    mocks.findOne.mockReturnValueOnce(execQuery(category));
    mocks.find.mockReturnValue(chainQuery([category]));
    await expect(getWithBreadcrumb(rootId)).resolves.toEqual({
      category,
      breadcrumb: [category],
    });
    expect(mocks.find).toHaveBeenCalledWith({
      siteKey: 'ghalb',
      _id: { $in: [rootId] },
    });
  });

  it('blocks a category from becoming its own ancestor', async () => {
    const category: any = {
      _id: { toString: () => rootId, equals: (value: unknown) => String(value) === rootId },
      parentId: null,
      ancestors: [],
      path: 'shoes',
      productTypeId,
    };
    const parent: any = {
      _id: { toString: () => 'parent', equals: () => false },
      ancestors: [category._id],
    };
    mocks.findOne.mockReturnValueOnce(execQuery(category)).mockReturnValueOnce(execQuery(parent));
    await expect(updateCategory(rootId, { parentId: productTypeId })).rejects.toThrow(
      'Cannot set category as its own ancestor',
    );
    expect(mocks.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it('deletes only leaf categories and removes their search index entry', async () => {
    const category = { path: 'shoes/running' };
    mocks.findOne.mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(category) });
    mocks.exists.mockResolvedValueOnce(false);
    mocks.findByIdAndDelete.mockReturnValueOnce(execQuery({ _id: rootId }));

    await expect(deleteCategory(rootId)).resolves.toBe(true);
    expect(mocks.removeCategoryFromIndex).toHaveBeenCalledWith(rootId);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/category/shoes/running');

    mocks.findOne.mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(category) });
    mocks.exists.mockResolvedValueOnce(true);
    await expect(deleteCategory(rootId)).resolves.toBe(false);
    expect(mocks.findByIdAndDelete).toHaveBeenCalledOnce();
  });
});
