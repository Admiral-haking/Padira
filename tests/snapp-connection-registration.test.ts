import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const get = vi.hoisted(() => vi.fn());
const getServiceInfo = vi.hoisted(() => vi.fn());
const setServiceInfo = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const setVendors = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const getVendors = vi.hoisted(() => vi.fn());
const getVendorsFresh = vi.hoisted(() => vi.fn());

vi.mock('@/services/http/client', () => ({ Get: get }));
vi.mock('@/services/settings/servicesService', () => ({ getServiceInfo, setServiceInfo }));
vi.mock('@/services/settings/vendorService', () => ({ getVendors, getVendorsFresh, setVendors }));
vi.mock('@/services/settings/siteScope', () => ({ currentSiteKey: () => 'saraye-hamid' }));

describe('Snapp connection registration', () => {
  beforeEach(() => {
    get.mockReset();
    getServiceInfo.mockReset();
    setServiceInfo.mockReset().mockResolvedValue(undefined);
    setVendors.mockReset().mockResolvedValue(undefined);
    getVendors.mockReset().mockResolvedValue([]);
    getVendorsFresh.mockReset().mockResolvedValue([]);
  });

  it('protects credential registration with the marketplace write permission', async () => {
    const source = await readFile(
      path.join(process.cwd(), 'src/app/api/snapp/auth/route.ts'),
      'utf8',
    );
    expect(source).toContain("await requirePermission(req, 'products:write')");
    expect(source).toContain("export const runtime = 'nodejs'");
  });

  it('explains that provider activation is controlled by SnappShop and only ACTIVE branches are actionable', async () => {
    const page = await readFile(
      path.join(process.cwd(), 'src/views/admin/snapp/index.tsx'),
      'utf8',
    );
    const table = await readFile(
      path.join(process.cwd(), 'src/views/admin/snapp/snapp-vendor-table.tsx'),
      'utf8',
    );
    expect(page).toContain('کد یکتای اسنپ‌شاپ (User-Agent)');
    expect(page).toContain('فعال یا غیرفعال بودن شعبه را خود اسنپ‌شاپ تعیین می‌کند');
    expect(table).toContain('isSnappVendorActive(x.status)');
    expect(table).toContain('توکن ثبت است؛ شعبه‌ای دریافت نشد');
  });

  it('does not present a legacy vendor profile as credentialed when its token is missing', async () => {
    const route = await readFile(path.join(process.cwd(), 'src/app/api/snapp/route.ts'), 'utf8');
    const table = await readFile(
      path.join(process.cwd(), 'src/views/admin/snapp/snapp-vendor-table.tsx'),
      'utf8',
    );

    expect(route).toContain('SNAPP_CREDENTIALS_MISSING');
    expect(route).toContain('توکن اسنپ‌شاپ برای این پروفایل ثبت نشده است');
    expect(table).toContain("connectionErrors[item]?.code === 'SNAPP_CREDENTIALS_MISSING'");
    expect(table).toContain('توکن ثبت نشده');
  });

  it('opens credential registration immediately after creating a Snapp profile', async () => {
    const saveVendor = await readFile(
      path.join(process.cwd(), 'src/views/admin/digikala/components/save-vendor.tsx'),
      'utf8',
    );
    const page = await readFile(
      path.join(process.cwd(), 'src/views/admin/snapp/index.tsx'),
      'utf8',
    );

    expect(saveVendor).toContain('onUpdate(savedVendorId)');
    expect(page).toContain('if (vendorId) setAuthVendor(vendorId)');
  });

  it('closes the action dialog before opening credential registration', async () => {
    const orderly = await readFile(
      path.join(process.cwd(), 'src/components/orderly/index.tsx'),
      'utf8',
    );
    const table = await readFile(
      path.join(process.cwd(), 'src/views/admin/snapp/snapp-vendor-table.tsx'),
      'utf8',
    );

    expect(orderly).toContain('children?: ReactNode | ((controls: OrderlyControls) => ReactNode)');
    expect(table).toContain('close();');
  });

  it('normalizes provider status before deciding whether a branch is actionable', async () => {
    const { isSnappVendorActive, normalizeSnappVendorStatus } =
      await import('@/snapp/vendor-status');

    expect(normalizeSnappVendorStatus(' active ')).toBe('ACTIVE');
    expect(isSnappVendorActive(' active ')).toBe(true);
    expect(isSnappVendorActive('INACTIVE')).toBe(false);
    expect(isSnappVendorActive('')).toBe(false);
  });

  it('registers the vendor only after provider validation succeeds', async () => {
    const providerResponse = { status: true, data: [{ id: 'branch-1' }] };
    get.mockResolvedValue(providerResponse);
    getServiceInfo.mockResolvedValue({ token: 'token-value', client_code: 'client-secret' });
    getVendorsFresh.mockResolvedValue(['پادیرا']);
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'token-value', 'client-secret')).resolves.toEqual(
      providerResponse,
    );

    expect(setServiceInfo).toHaveBeenCalledWith('snapp', 'token', 'پادیرا', {
      token: 'token-value',
      client_code: 'client-secret',
    });
    expect(setVendors).toHaveBeenCalledWith('snapp', 'پادیرا', 'saraye-hamid');
    expect(setServiceInfo.mock.invocationCallOrder[0]).toBeLessThan(
      setVendors.mock.invocationCallOrder[0],
    );
  });

  it('normalizes credentials copied from the SnappShop documentation before validation and storage', async () => {
    const providerResponse = { status: true, data: [{ id: 'branch-1' }] };
    get.mockResolvedValue(providerResponse);
    getServiceInfo.mockResolvedValue({ token: 'token-value', client_code: 'client-code' });
    getVendorsFresh.mockResolvedValue(['پادیرا']);
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(
      snpSetToken(' پادیرا ', ' Bearer token-value ', ' User-Agent: client-code '),
    ).resolves.toEqual(providerResponse);

    expect(get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        Authorization: 'Bearer token-value',
        'User-Agent': 'client-code',
      }),
    );
    expect(setServiceInfo).toHaveBeenCalledWith('snapp', 'token', 'پادیرا', {
      token: 'token-value',
      client_code: 'client-code',
    });
  });

  it('keeps legacy saved credentials usable while normalizing their request headers', async () => {
    getServiceInfo.mockResolvedValue({
      token: 'Bearer token-value',
      client_secret: 'User-Agent: client-code',
    });
    const { snpGetToken } = await import('@/services/snapp/token');

    await expect(snpGetToken('پادیرا')).resolves.toEqual({
      Authorization: 'Bearer token-value',
      'User-Agent': 'client-code',
    });
  });

  it('does not misreport a database registration failure as invalid provider credentials', async () => {
    get.mockResolvedValue({ status: true, data: [{ id: 'branch-1' }] });
    setServiceInfo.mockRejectedValue(new Error('database unavailable'));
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'token-value', 'client-code')).rejects.toThrow(
      'database unavailable',
    );
    expect(setVendors).not.toHaveBeenCalled();
  });

  it('does not report success when the local registration read-back is incomplete', async () => {
    get.mockResolvedValue({ status: true, data: [{ id: 'branch-1' }] });
    getServiceInfo.mockResolvedValue(null);
    getVendors.mockResolvedValue([]);
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'token-value', 'client-code')).rejects.toThrow(
      'snapp_credentials_registration_readback_failed',
    );
  });

  it('does not persist invalid provider credentials or register their vendor', async () => {
    get.mockRejectedValue(Object.assign(new Error('unauthorized'), { status: 401 }));
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'bad-token', 'bad-secret')).resolves.toBe(
      'اطلاعات توکن یا کد یکتای اسنپ‌شاپ صحیح نیست؛ توکن را بدون Bearer و کد یکتا را دقیقاً از پنل کپی کنید',
    );

    expect(setServiceInfo).not.toHaveBeenCalled();
    expect(setVendors).not.toHaveBeenCalled();
  });

  it('rejects an application-level provider failure returned with HTTP 200', async () => {
    get.mockResolvedValue({ status: false, data: [], message: 'unauthorized' });
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'bad-token', 'bad-secret')).resolves.toBe(
      'اطلاعات توکن یا کد یکتای اسنپ‌شاپ صحیح نیست؛ توکن را بدون Bearer و کد یکتا را دقیقاً از پنل کپی کنید',
    );

    expect(setServiceInfo).not.toHaveBeenCalled();
    expect(setVendors).not.toHaveBeenCalled();
  });

  it('does not persist a truthy but non-boolean provider status', async () => {
    get.mockResolvedValue({
      status: 'error',
      code: 301008,
      message: 'ابتدا لاگین نمایید',
      data: [],
    });
    const { snpSetToken } = await import('@/services/snapp/token');

    await expect(snpSetToken('پادیرا', 'expired-token', 'client-code')).resolves.toContain(
      'کد ۳۰۱۰۰۸',
    );
    expect(setServiceInfo).not.toHaveBeenCalled();
    expect(setVendors).not.toHaveBeenCalled();
  });

  it('distinguishes a saved token from an active provider branch', async () => {
    const { summarizeSnappConnection } = await import('@/snapp/connection-status');

    expect(
      summarizeSnappConnection({
        status: true,
        data: [{ id: 'branch-1', status: 'ACTIVE' }],
      }),
    ).toMatchObject({ severity: 'success', activeBranches: 1, registered: true });

    expect(
      summarizeSnappConnection({
        status: true,
        data: [{ id: 'branch-1', status: 'INACTIVE' }],
      }),
    ).toMatchObject({
      severity: 'warning',
      activeBranches: 0,
      registered: true,
      state: 'registered_inactive',
    });
  });

  it('returns an explicit registration/readiness envelope after persistence read-back', async () => {
    const { buildSnappRegistrationResponse } = await import('@/snapp/connection-status');

    expect(
      buildSnappRegistrationResponse('vendor-1', {
        status: true,
        data: [{ id: 'branch-1', status: 'ACTIVE' }],
      }),
    ).toEqual({
      ok: true,
      registered: true,
      vendorId: 'vendor-1',
      status: true,
      data: [{ id: 'branch-1', status: 'ACTIVE' }],
      state: 'active',
      branchCount: 1,
      activeBranches: 1,
      message: 'اعتبارنامه ثبت شد و شعبهٔ فعال آمادهٔ عملیات است.',
    });
  });
});
