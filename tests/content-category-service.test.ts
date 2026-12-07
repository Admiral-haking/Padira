import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findOne: vi.fn(),
  countDocuments: vi.fn(),
  findOneAndDelete: vi.fn(),
  exists: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('@/models/content/BlogCategory', () => ({
  BlogCategoryModel: {
    find: mocks.find,
    findOne: mocks.findOne,
    countDocuments: mocks.countDocuments,
    findOneAndDelete: mocks.findOneAndDelete,
  },
}));

vi.mock('@/models/content/BlogPost', () => ({
  BlogPostModel: { exists: mocks.exists },
}));

vi.mock('@/lib/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  TAGS: { BLOG_CATEGORY_TREE: 'blog:categories', BLOG_LIST: 'blog:list' },
}));

vi.mock('@/services/settings/siteScope', () => ({
  currentSiteKey: () => 'ghalb',
  scopedSiteRecord: (query: Record<string, unknown>) => ({ siteKey: 'ghalb', ...query }),
}));

import {
  deleteCategory,
  getCategoryWithBreadcrumb,
  listCategories,
  subtreeIds,
} from '@/services/content/categoryService';

describe('content category service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.revalidatePath.mockResolvedValue(undefined);
    mocks.revalidateTag.mockResolvedValue(undefined);
  });

  it('returns only the requested site subtree ids', async () => {
    const query = {
      lean: vi.fn().mockReturnValue({
        exec: vi.fn().mockResolvedValue([{ _id: 'root' }, { _id: 'child' }]),
      }),
    };
    mocks.find.mockReturnValueOnce(query);

    await expect(subtreeIds('root')).resolves.toEqual(['root', 'child']);
    expect(mocks.find).toHaveBeenCalledWith(
      { siteKey: 'ghalb', $or: [{ _id: 'root' }, { ancestors: 'root' }] },
      { _id: 1 },
    );
  });

  it('lists root categories without accidentally filtering by parent', async () => {
    const lean = vi.fn().mockResolvedValue([{ _id: 'root', name: 'Root' }]);
    mocks.find.mockReturnValueOnce({ sort: vi.fn().mockReturnValue({ lean }) });

    await expect(listCategories()).resolves.toEqual([{ _id: 'root', name: 'Root' }]);
    expect(mocks.find).toHaveBeenCalledWith({ siteKey: 'ghalb' });
  });

  it('lists children with an explicit parent, including null for roots', async () => {
    const lean = vi.fn().mockResolvedValue([]);
    mocks.find.mockReturnValue({ sort: vi.fn().mockReturnValue({ lean }) });

    await listCategories(null);
    expect(mocks.find).toHaveBeenCalledWith({ parentId: null, siteKey: 'ghalb' });

    await listCategories('parent-id');
    expect(mocks.find).toHaveBeenLastCalledWith({ parentId: 'parent-id', siteKey: 'ghalb' });
  });

  it('returns a category and ancestors ordered from root to leaf', async () => {
    const category = { _id: 'leaf', ancestors: ['root', 'parent'] };
    mocks.findOne.mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(category) });
    mocks.find.mockReturnValueOnce({
      sort: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([{ _id: 'root' }, { _id: 'parent' }]),
      }),
    });

    await expect(getCategoryWithBreadcrumb('leaf')).resolves.toEqual({
      category,
      ancestors: [{ _id: 'root' }, { _id: 'parent' }],
    });
    expect(mocks.findOne).toHaveBeenCalledWith({ _id: 'leaf', siteKey: 'ghalb' });
  });

  it('returns null without querying ancestors when the category is missing', async () => {
    mocks.findOne.mockReturnValueOnce({ lean: vi.fn().mockResolvedValue(null) });

    await expect(getCategoryWithBreadcrumb('missing')).resolves.toBeNull();
    expect(mocks.find).not.toHaveBeenCalled();
  });

  it('blocks deletion when the category still has children', async () => {
    mocks.countDocuments.mockResolvedValueOnce(1);

    await expect(deleteCategory('root')).rejects.toThrow('category_has_children');
    expect(mocks.exists).not.toHaveBeenCalled();
    expect(mocks.findOneAndDelete).not.toHaveBeenCalled();
  });

  it('blocks deletion when a post still references the category', async () => {
    mocks.countDocuments.mockResolvedValueOnce(0);
    mocks.exists.mockResolvedValueOnce(true);

    await expect(deleteCategory('used')).rejects.toThrow('category_in_use');
    expect(mocks.exists).toHaveBeenCalledWith({ siteKey: 'ghalb', categories: 'used' });
    expect(mocks.findOneAndDelete).not.toHaveBeenCalled();
  });

  it('deletes an unused category and invalidates its old path caches', async () => {
    mocks.countDocuments.mockResolvedValueOnce(0);
    mocks.exists.mockResolvedValueOnce(false);
    mocks.findOne.mockReturnValueOnce({
      lean: vi.fn().mockResolvedValue({ path: 'women/scarves' }),
    });
    mocks.findOneAndDelete.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue({}) });

    await expect(deleteCategory('category-id')).resolves.toBeUndefined();
    expect(mocks.findOneAndDelete).toHaveBeenCalledWith({
      _id: 'category-id',
      siteKey: 'ghalb',
    });
    expect(mocks.revalidateTag).toHaveBeenCalledWith('blog:categories');
    expect(mocks.revalidateTag).toHaveBeenCalledWith('blog:list');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/blog');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/blog/category/women/scarves');
  });
});
