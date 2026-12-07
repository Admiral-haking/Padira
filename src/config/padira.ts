export const PADIRA_BRAND = 'پادیرا';

export const PADIRA_DISABLED_SYSTEMS = [
  'worker',
  'holoo',
  'basalam',
  'snappShop',
  'digikala',
  'bulkSms',
] as const;

export type PadiraDisabledSystem = (typeof PADIRA_DISABLED_SYSTEMS)[number];

const DISABLED_SYSTEM_PATHS: ReadonlyArray<readonly [string, PadiraDisabledSystem]> = [
  ['/api/sync', 'worker'],
  ['/api/admin/sync-jobs', 'worker'],
  ['/api/admin/inventory-sync-control', 'worker'],
  ['/admin/sync-jobs', 'worker'],
  ['/api/holoo', 'holoo'],
  ['/admin/holoo', 'holoo'],
  ['/api/basalaam', 'basalam'],
  ['/admin/basalaam', 'basalam'],
  ['/api/snapp', 'snappShop'],
  ['/admin/snapp', 'snappShop'],
  ['/api/digikala', 'digikala'],
  ['/admin/digikala', 'digikala'],
  ['/api/admin/sms', 'bulkSms'],
  ['/admin/walk-in-visits', 'bulkSms'],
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

export function padiraDisabledSystemMessage(system: PadiraDisabledSystem): string {
  const labels: Record<PadiraDisabledSystem, string> = {
    worker: 'worker همگام‌سازی',
    holoo: 'حسابداری هلو',
    basalam: 'باسلام',
    snappShop: 'اسنپ‌شاپ',
    digikala: 'دیجی‌کالا',
    bulkSms: 'پیامک گروهی قاصدک',
  };

  return `سامانهٔ ${labels[system]} در نسخهٔ پادیرا غیرفعال است.`;
}
