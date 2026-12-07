import { PRICEABLE_SITES, siteLabel } from '@/catalog/site-labels';

export type ImportedSitePrice = { site: string; amount: number };

function normalizeIdentity(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/[|/\\_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Convert a Digikala seller label into the stable site price key. */
export function resolveImportedSiteKey(value: unknown): string | undefined {
  const raw = normalizeIdentity(value);
  if (!raw) return undefined;

  const candidates = PRICEABLE_SITES.flatMap((site) => {
    const key = normalizeIdentity(site.key);
    const label = normalizeIdentity(siteLabel(site.key));
    let score = 0;
    if (raw === key || raw === label) score = 4;
    else if (raw === `${label} شاپ`) score = 3;
    else if (raw.includes(label) || raw.includes(key)) score = 1;
    return score ? [{ key: site.key, score, labelLength: label.length }] : [];
  });

  return candidates.sort((a, b) => b.score - a.score || b.labelLength - a.labelLength)[0]?.key;
}

/** Keep only positive, finite seller prices and collapse duplicate seller rows. */
export function buildImportedSitePricesFromRows(
  rows: Array<{ vendorId?: unknown; price?: unknown }>,
): ImportedSitePrice[] {
  const prices = new Map<string, number>();
  for (const row of rows) {
    const site = resolveImportedSiteKey(row.vendorId);
    const amount = Number(row.price);
    if (!site || !Number.isFinite(amount) || amount <= 0) continue;
    prices.set(site, Math.floor(amount));
  }
  return [...prices].map(([site, amount]) => ({ site, amount }));
}
