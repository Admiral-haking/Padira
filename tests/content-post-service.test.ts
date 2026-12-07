import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  indexBlogPost: vi.fn(),
  removeSearchDocument: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  subtreeIds: vi.fn(),
  normalizeSearchText: vi.fn(),
}));

vi.mock('@/models/content/BlogPost', () => ({
  BlogPostModel: {
    create: mocks.create,
    find: mocks.find,
    findOne: mocks.findOne,
    findOneAndUpdate: mocks.findOneAndUpdate,
  },
}));
vi.mock('@/services/content/categoryService', () => ({ subtreeIds: mocks.subtreeIds }));
vi.mock('@/services/search/searchIndex', () => ({
  indexBlogPost: mocks.indexBlogPost,
  removeSearchDocument: mocks.removeSearchDocument,
}));
vi.mock('@/utils/text', () => ({ normalizeSearchText: mocks.normalizeSearchText }));
vi.mock('@/lib/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  TAGS: { BLOG_POST: (slug: string) => `blog:post:${slug}`, BLOG_LIST: 'blog:list' },
}));
vi.mock('@/services/settings/siteScope', () => ({
  currentSiteKey: () => 'ghalb',
  scopedSiteRecord: (query: Record<string, unknown>) => ({ siteKey: 'ghalb', ...query }),
}));

import {
  createPost,
  getPostById,
  listPosts,
  softDeletePost,
  updatePost,
} from '@/services/content/postService';

const categoryId = '507f1f77bcf86cd799439011';
const authorId = '507f1f77bcf86cd799439012';

function queryCursor(rows: unknown[] = []) {
  const cursor: any = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(rows),
  };
  return cursor;
}

describe('content post service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.indexBlogPost.mockResolvedValue(undefined);
    mocks.removeSearchDocument.mockResolvedValue(undefined);
    mocks.revalidatePath.mockResolvedValue(undefined);
    mocks.revalidateTag.mockResolvedValue(undefined);
    mocks.normalizeSearchText.mockImplementation(
      (value?: string) => value?.trim().toLowerCase() || '',
    );
  });

  it('creates a post with site, ObjectId references, and publication date', async () => {
    const post = { _id: 'post-1', slug: 'hello' };
    mocks.create.mockResolvedValueOnce(post);

    await expect(
      createPost({
        title: 'Hello',
        slug: 'hello',
        content: 'body',
        status: 'published',
        categories: [categoryId],
        authorId,
        tags: ['news'],
      }),
    ).resolves.toBe(post);
    const payload = mocks.create.mock.calls[0][0];
    expect(payload.siteKey).toBe('ghalb');
    expect(payload.categories[0].toString()).toBe(categoryId);
    expect(payload.authorId.toString()).toBe(authorId);
    expect(payload.publishedAt).toBeInstanceOf(Date);
    expect(mocks.indexBlogPost).toHaveBeenCalledWith(post);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/blog/hello');
  });

  it('lists posts by status and category subtree with bounded pagination', async () => {
    const cursor = queryCursor([{ _id: 'post-1' }]);
    mocks.find.mockReturnValueOnce(cursor);
    mocks.subtreeIds.mockResolvedValueOnce([categoryId, authorId]);

    await expect(
      listPosts({
        status: 'published',
        categoryId,
        includeSubtree: true,
        limit: 999,
        skip: -2,
      }),
    ).resolves.toEqual([{ _id: 'post-1' }]);
    expect(mocks.subtreeIds).toHaveBeenCalledWith(categoryId);
    const filter = mocks.find.mock.calls[0][0];
    expect(filter.siteKey).toBe('ghalb');
    expect(filter.status).toEqual({ $in: ['published'] });
    expect(filter.categories.$in.map((id: any) => id.toString())).toEqual([categoryId, authorId]);
    expect(cursor.limit).toHaveBeenCalledWith(100);
    expect(cursor.skip).toHaveBeenCalledWith(0);
  });

  it('uses text search ranking when a normalized query is present', async () => {
    const cursor = queryCursor([]);
    mocks.find.mockReturnValueOnce(cursor);
    mocks.normalizeSearchText.mockReturnValueOnce('boots');

    await listPosts({ q: '  Boots  ', limit: 5, skip: 3 });
    expect(mocks.find).toHaveBeenCalledWith({ siteKey: 'ghalb', $text: { $search: 'boots' } });
    expect(cursor.select).toHaveBeenCalledWith({ score: { $meta: 'textScore' } });
    expect(cursor.sort).toHaveBeenCalledWith({ score: { $meta: 'textScore' }, publishedAt: -1 });
  });

  it('reads a post only within the current site', async () => {
    const lean = vi.fn().mockResolvedValue({ _id: 'post-1' });
    mocks.findOne.mockReturnValueOnce({ lean });
    await getPostById('post-1');
    expect(mocks.findOne).toHaveBeenCalledWith({ siteKey: 'ghalb', _id: 'post-1' });
  });

  it('updates content and invalidates both old and new slug caches', async () => {
    const post: any = {
      _id: 'post-1',
      slug: 'old',
      title: 'Old',
      content: 'old',
      status: 'draft',
      categories: [],
      save: vi.fn().mockResolvedValue(undefined),
      set: vi.fn(),
    };
    mocks.findOne.mockResolvedValueOnce(post);

    await expect(
      updatePost('post-1', {
        title: 'New',
        slug: 'new',
        content: 'new',
        categories: [categoryId],
        coverImageId: authorId,
        status: 'published',
      }),
    ).resolves.toBe(post);
    expect(post.title).toBe('New');
    expect(post.slug).toBe('new');
    expect(post.categories[0].toString()).toBe(categoryId);
    expect(post.coverImageId.toString()).toBe(authorId);
    expect(post.publishedAt).toBeInstanceOf(Date);
    expect(post.save).toHaveBeenCalledOnce();
    expect(mocks.revalidateTag).toHaveBeenCalledWith('blog:post:old');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/blog/old');
  });

  it('rejects updates for a post outside the current site', async () => {
    mocks.findOne.mockResolvedValueOnce(null);
    await expect(updatePost('other', { title: 'Nope' })).rejects.toThrow('post_not_found');
  });

  it('soft deletes a post by archiving it and removing its search document', async () => {
    const post = { _id: 'post-1', slug: 'hello' };
    mocks.findOneAndUpdate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(post) });

    await expect(softDeletePost('post-1')).resolves.toBeUndefined();
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { siteKey: 'ghalb', _id: 'post-1' },
      { $set: { status: 'archived' } },
      { new: true },
    );
    expect(mocks.removeSearchDocument).toHaveBeenCalledWith('blogPost', 'post-1');
    expect(mocks.revalidateTag).toHaveBeenCalledWith('blog:post:hello');
  });

  it('does nothing when a soft-delete target is missing', async () => {
    mocks.findOneAndUpdate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) });
    await softDeletePost('missing');
    expect(mocks.removeSearchDocument).not.toHaveBeenCalled();
    expect(mocks.revalidateTag).not.toHaveBeenCalled();
  });
});
