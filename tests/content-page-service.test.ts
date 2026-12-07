import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
  findOneAndUpdate: vi.fn(),
  indexPage: vi.fn(),
  removeSearchDocument: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  buildFlexibleSearchRegex: vi.fn(),
}));

vi.mock('@/models/content/Page', () => ({
  PageModel: {
    create: mocks.create,
    find: mocks.find,
    findOne: mocks.findOne,
    findOneAndUpdate: mocks.findOneAndUpdate,
  },
}));

vi.mock('@/services/search/searchIndex', () => ({
  indexPage: mocks.indexPage,
  removeSearchDocument: mocks.removeSearchDocument,
}));

vi.mock('@/utils/text', () => ({ buildFlexibleSearchRegex: mocks.buildFlexibleSearchRegex }));

vi.mock('@/lib/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
  TAGS: { PAGE: (slug: string) => `page:${slug}` },
}));

vi.mock('@/services/settings/siteScope', () => ({
  currentSiteKey: () => 'ghalb',
  scopedSiteRecord: (query: Record<string, unknown>) => ({ siteKey: 'ghalb', ...query }),
}));

import {
  createPage,
  getPageById,
  getPageBySlug,
  listPages,
  softDeletePage,
  updatePage,
} from '@/services/content/pageService';

function listQuery(rows: unknown[] = []) {
  const query = {
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(rows),
  };
  return query;
}

function leanQuery(value: unknown) {
  return { lean: vi.fn().mockResolvedValue(value) };
}

describe('content page service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.indexPage.mockResolvedValue(undefined);
    mocks.removeSearchDocument.mockResolvedValue(undefined);
    mocks.revalidatePath.mockResolvedValue(undefined);
    mocks.revalidateTag.mockResolvedValue(undefined);
    mocks.buildFlexibleSearchRegex.mockReturnValue(undefined);
  });

  it('creates a draft with the current site key and indexes it', async () => {
    const page = { _id: 'p1', slug: 'about', status: 'draft' };
    mocks.create.mockResolvedValue(page);

    await expect(createPage({ title: 'About', slug: 'about', content: 'body' })).resolves.toBe(
      page,
    );
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        siteKey: 'ghalb',
        title: 'About',
        slug: 'about',
        status: 'draft',
        publishedAt: undefined,
      }),
    );
    expect(mocks.indexPage).toHaveBeenCalledWith(page);
    expect(mocks.revalidateTag).toHaveBeenCalledWith('page:about');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/about');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/page/about');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/pages');
  });

  it('assigns a publication date when creating a published page', async () => {
    const page = { _id: 'p2', slug: 'terms', status: 'published' };
    mocks.create.mockResolvedValue(page);
    const before = Date.now();

    await createPage({ title: 'Terms', slug: 'terms', content: 'body', status: 'published' });
    const payload = mocks.create.mock.calls[0][0];
    expect(payload.publishedAt).toBeInstanceOf(Date);
    expect((payload.publishedAt as Date).getTime()).toBeGreaterThanOrEqual(before);
  });

  it('normalizes list filters and clamps pagination', async () => {
    const query = listQuery([{ _id: 'p1' }]);
    mocks.find.mockReturnValueOnce(query);
    mocks.buildFlexibleSearchRegex.mockReturnValueOnce(/terms/i);

    await expect(
      listPages({ q: 'terms', status: ['draft', 'published'], limit: 999, skip: -5 }),
    ).resolves.toEqual([{ _id: 'p1' }]);
    expect(mocks.find).toHaveBeenCalledWith({
      siteKey: 'ghalb',
      status: { $in: ['draft', 'published'] },
      title: /terms/i,
    });
    expect(query.limit).toHaveBeenCalledWith(100);
    expect(query.skip).toHaveBeenCalledWith(0);
  });

  it('supports a single status and safe default pagination', async () => {
    const query = listQuery();
    mocks.find.mockReturnValueOnce(query);

    await listPages({ status: 'archived' });
    expect(mocks.find).toHaveBeenCalledWith({ siteKey: 'ghalb', status: { $in: ['archived'] } });
    expect(query.limit).toHaveBeenCalledWith(20);
    expect(query.skip).toHaveBeenCalledWith(0);
  });

  it('reads pages by id and slug with site scoping', async () => {
    mocks.findOne
      .mockReturnValueOnce(leanQuery({ _id: 'p1' }))
      .mockReturnValueOnce(leanQuery({ slug: 'about' }));

    await getPageById('p1');
    await getPageBySlug('about');
    expect(mocks.findOne).toHaveBeenNthCalledWith(1, { siteKey: 'ghalb', _id: 'p1' });
    expect(mocks.findOne).toHaveBeenNthCalledWith(2, { siteKey: 'ghalb', slug: 'about' });
  });

  it('updates a page, indexes it, and invalidates both old and new slugs', async () => {
    const page = {
      _id: 'p1',
      slug: 'old',
      title: 'Old',
      content: 'old',
      status: 'draft',
      publishedAt: undefined,
      save: vi.fn().mockResolvedValue(undefined),
      set: vi.fn(),
    };
    mocks.findOne.mockResolvedValueOnce(page);
    mocks.indexPage.mockResolvedValue(undefined);

    await expect(
      updatePage('p1', {
        title: 'New',
        slug: 'new',
        content: 'new',
        status: 'published',
      }),
    ).resolves.toBe(page);
    expect(page.title).toBe('New');
    expect(page.slug).toBe('new');
    expect(page.status).toBe('published');
    expect(page.publishedAt).toBeInstanceOf(Date);
    expect(page.save).toHaveBeenCalledOnce();
    expect(mocks.revalidateTag).toHaveBeenCalledWith('page:new');
    expect(mocks.revalidateTag).toHaveBeenCalledWith('page:old');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/old');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/page/old');
  });

  it('fails updates explicitly when the page is outside the current site', async () => {
    mocks.findOne.mockResolvedValueOnce(null);
    await expect(updatePage('other-site-page', { title: 'Nope' })).rejects.toThrow(
      'page_not_found',
    );
  });

  it('soft deletes a page, removes its search document, and invalidates caches', async () => {
    const page = { _id: 'p1', slug: 'old-page', status: 'archived' };
    mocks.findOneAndUpdate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(page) });

    await expect(softDeletePage('p1')).resolves.toBeUndefined();
    expect(mocks.findOneAndUpdate).toHaveBeenCalledWith(
      { siteKey: 'ghalb', _id: 'p1' },
      { $set: { status: 'archived' } },
      { new: true },
    );
    expect(mocks.removeSearchDocument).toHaveBeenCalledWith('page', 'p1');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/old-page');
  });

  it('does not touch the search index when soft delete finds nothing', async () => {
    mocks.findOneAndUpdate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue(null) });
    await softDeletePage('missing');
    expect(mocks.removeSearchDocument).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
