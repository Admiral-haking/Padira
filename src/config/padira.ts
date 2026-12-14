export const PADIRA_BRAND = 'پادیرا';

export const PADIRA_DISABLED_SYSTEMS = [
  'worker',
  'holoo',
  'basalam',
  'snappShop',
  'digikala',
  'marketplaces',
  'bulkSms',
] as const;

/**
 * Padira keeps the legacy marketplace data model for compatibility, but its
 * active catalog is intentionally site-only until those providers are
 * connected again. This flag is shared by the admin mutation boundaries so a
 * hidden control cannot accidentally re-enable an external write.
 */
export const PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED = true;
export const PADIRA_CATALOG_TARGETS = ['site'] as const;

export type PadiraDisabledSystem = (typeof PADIRA_DISABLED_SYSTEMS)[number];

export function isPadiraCatalogTargetDisabled(target: string): boolean {
  return target !== 'site';
}

export function padiraCatalogSyncMessage(): string {
  return 'همگام‌سازی مارکت‌پلیس‌ها در نسخهٔ پادیرا غیرفعال است؛ تغییرات فقط روی سایت ذخیره می‌شوند.';
}

const DISABLED_SYSTEM_PATHS: ReadonlyArray<readonly [string, PadiraDisabledSystem]> = [
  ['/api/sync', 'worker'],
  ['/api/admin/sync-jobs', 'worker'],
  ['/api/admin/inventory-sync-control', 'worker'],
  ['/api/admin/inventory-comparison', 'worker'],
  ['/admin/sync-jobs', 'worker'],
  ['/admin/inventory-comparison', 'worker'],
  ['/admin/marketplace-health', 'marketplaces'],
  ['/api/admin/marketplace-health', 'marketplaces'],
  ['/admin/marketplace-linkage', 'marketplaces'],
  ['/api/admin/marketplace-linkage', 'marketplaces'],
  ['/admin/marketplace-product-creation', 'marketplaces'],
  ['/admin/ai/marketplace-agent', 'marketplaces'],
  ['/api/admin/ai/marketplace-agent', 'marketplaces'],
  ['/api/ai/product-creation', 'marketplaces'],
  ['/api/marketplace/product-creation', 'marketplaces'],
  ['/api/marketplace/product-creation-context', 'marketplaces'],
  ['/api/marketplace/product-creation-jobs', 'marketplaces'],
  ['/api/marketplace/product-creation-operations', 'marketplaces'],
  ['/api/marketplace/variant-control', 'marketplaces'],
  ['/api/holoo', 'holoo'],
  ['/admin/holoo', 'holoo'],
  ['/api/basalaam', 'basalam'],
  ['/admin/basalaam', 'basalam'],
  ['/api/snapp', 'snappShop'],
  ['/admin/snapp', 'snappShop'],
  ['/api/digikala', 'digikala'],
  ['/api/admin/digikala', 'digikala'],
  ['/admin/digikala', 'digikala'],
  ['/api/admin/sms', 'bulkSms'],
  ['/api/admin/kiosk/campaigns', 'bulkSms'],
  ['/admin/walk-in-visits', 'bulkSms'],
];

const DISABLED_SYSTEM_ENV_GROUPS: ReadonlyArray<readonly [string, PadiraDisabledSystem]> = [
  ['sync-worker', 'worker'],
  ['holoo', 'holoo'],
  ['ghasedak', 'bulkSms'],
  ['digikala', 'digikala'],
  ['torob', 'marketplaces'],
  ['tapin', 'marketplaces'],
  ['tapsishop', 'marketplaces'],
];

function matchesPath(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPadiraSystemDisabled(system: string): system is PadiraDisabledSystem {
  return PADIRA_DISABLED_SYSTEMS.includes(system as PadiraDisabledSystem);
}

export function padiraDisabledSystemForPath(pathname: string): PadiraDisabledSystem | null {
  return DISABLED_SYSTEM_PATHS.find(([prefix]) => matchesPath(pathname, prefix))?.[1] ?? null;
}

export function padiraDisabledSystemForEnvGroup(group: string): PadiraDisabledSystem | null {
  return DISABLED_SYSTEM_ENV_GROUPS.find(([envGroup]) => envGroup === group)?.[1] ?? null;
}

export function padiraDisabledSystemMessage(system: PadiraDisabledSystem): string {
  const labels: Record<PadiraDisabledSystem, string> = {
    worker: 'worker همگام‌سازی',
    holoo: 'حسابداری هلو',
    basalam: 'باسلام',
    snappShop: 'اسنپ‌شاپ',
    digikala: 'دیجی‌کالا',
    marketplaces: 'اتصال به بازارگاه‌ها',
    bulkSms: 'پیامک گروهی قاصدک',
  };

  return `سامانهٔ ${labels[system]} در نسخهٔ پادیرا غیرفعال است.`;
}
