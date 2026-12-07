import { beforeEach, describe, expect, it, vi } from 'vitest';

const createBasalamClient = vi.hoisted(() => vi.fn());
const createPersonalTokenAuth = vi.hoisted(() => vi.fn());
const bslBearerHeader = vi.hoisted(() => vi.fn());
const createSnappShopClient = vi.hoisted(() => vi.fn());
const snpGetToken = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());

vi.mock('basalam/node', () => ({ createBasalamClient, createPersonalTokenAuth }));
vi.mock('snappshop', () => ({ createSnappShopClient }));
vi.mock('@/services/basalaam/auth', () => ({ bslBearerHeader }));
vi.mock('@/services/snapp/token', () => ({ snpGetToken }));
vi.mock('@/services/http/client', () => ({ Get: get, PATCH: vi.fn() }));

describe('marketplace SDK routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createPersonalTokenAuth.mockReturnValue({ getAccessToken: vi.fn() });
    bslBearerHeader.mockResolvedValue({
      headers: { Authorization: 'Bearer bsl-token' },
      vendor_id: 10,
    });
    snpGetToken.mockResolvedValue({
      Authorization: 'Bearer snp-token',
      'User-Agent': 'snp-client',
    });
  });

  it('routes verified Basalam core reads through the SDK operation catalogue', async () => {
    const request = vi.fn().mockResolvedValue({ data: [{ id: 1, title: 'دسته' }] });
    createBasalamClient.mockReturnValue({ categories: { request } });

    const { bslGetCategories } = await import('@/services/basalaam/core');
    await expect(bslGetCategories('site-vendor')).resolves.toEqual({
      data: [{ id: 1, title: 'دسته' }],
    });
    expect(request).toHaveBeenCalledWith('read_categories_v3_categories_get');
    expect(get).not.toHaveBeenCalled();
  });

  it('routes complete SnappShop product reads through the SDK resource', async () => {
    const list = vi.fn().mockResolvedValue({ status: true, data: [], meta: { pagination: {} } });
    createSnappShopClient.mockReturnValue({ products: { list } });

    const { snpGetProducts } = await import('@/snapp/api');
    await snpGetProducts('site-vendor', 'branch-1', 3);

    expect(list).toHaveBeenCalledWith({ vendorId: 'branch-1', page: 3, size: 50 });
    expect(get).not.toHaveBeenCalled();
  });

  it('keeps the legacy SnappShop adapter for the legacy credential fixture', async () => {
    snpGetToken.mockResolvedValue('legacy-token');
    get.mockResolvedValue({ status: true, data: [] });

    const { snpGetVendors } = await import('@/snapp/api');
    await snpGetVendors('site-vendor');

    expect(get).toHaveBeenCalledTimes(1);
    expect(createSnappShopClient).not.toHaveBeenCalled();
  });

  it('falls back to the tolerant read adapter when the provider sends nullable vendor fields', async () => {
    const validationError = Object.assign(new Error('SnappShop response failed validation'), {
      name: 'SnappShopValidationError',
      details: [{ path: ['data', 0, 'title_en'], message: 'expected string, received null' }],
    });
    const list = vi.fn().mockRejectedValue(validationError);
    createSnappShopClient.mockReturnValue({ vendors: { list } });
    get.mockResolvedValue({
      status: true,
      data: [{ id: 'branch-1', title: 'شعبه', title_en: null, status: 'ACTIVE' }],
    });

    const { snpGetVendors } = await import('@/snapp/api');
    await expect(snpGetVendors('site-vendor')).resolves.toEqual({
      status: true,
      data: [{ id: 'branch-1', title: 'شعبه', title_en: null, status: 'ACTIVE' }],
    });

    expect(list).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('falls back when the SDK validation error crosses the adapter boundary structurally', async () => {
    const validationError = {
      // Next's production minifier can rename the SDK error class. The
      // provider message/details are the stable compatibility contract.
      name: 'k',
      message: 'SnappShop response failed validation',
      details: [{ path: ['data', 0, 'title_en'], message: 'expected string, received undefined' }],
    };
    const list = vi.fn().mockRejectedValue(validationError);
    createSnappShopClient.mockReturnValue({ vendors: { list } });
    get.mockResolvedValue({
      status: true,
      data: [{ id: 'branch-1', title: 'شعبه', status: 'ACTIVE' }],
    });

    const { snpGetVendors } = await import('@/snapp/api');
    await expect(snpGetVendors('site-vendor')).resolves.toEqual({
      status: true,
      data: [{ id: 'branch-1', title: 'شعبه', status: 'ACTIVE' }],
    });

    expect(list).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('maps SDK partial product acceptance to a semantic validation failure', async () => {
    const update = vi.fn().mockRejectedValue({
      message: 'one row was rejected',
      details: {
        rows: [{ sku: 'SKU-1', status: false }],
        rejectedRows: [{ sku: 'SKU-1', status: false }],
      },
    });
    createSnappShopClient.mockReturnValue({ products: { update } });

    const { snpUpdateProducts } = await import('@/snapp/api');
    let error: (Error & { status?: number; upstreamCode?: string }) | undefined;
    try {
      await snpUpdateProducts('site-vendor', 'branch-1', {
        products: [{ sku: 'SKU-1', price: 100, stock: 1 }],
      });
    } catch (caught) {
      error = caught as Error & { status?: number; upstreamCode?: string };
    }

    expect(error).toBeInstanceOf(Error);
    if (!error) throw new Error('Expected SnappShop partial-success error');
    expect(error.status).toBe(422);
    expect(error.upstreamCode).toBe('snapp_product_update_rejected');
    expect(update).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
  });
});
