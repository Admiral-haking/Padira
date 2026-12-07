/**
 * Multi-site catalog migration (idempotent — safe to re-run).
 *
 * One shared database backs two storefronts:
 *   - ghalb-dovom  (پادیرا)   — a sub-store, physically inside the پادیرا mall
 *   - saraye-hamid (پادیرا) — the comprehensive store (superset)
 *
 * Every catalog item carries `sites: string[]`, the site keys it is visible on.
 * The existing catalog belongs to پادیرا and must appear on BOTH sites, so it is
 * backfilled with both keys. Items created later on پادیرا get only its key
 * (see src/services/settings/siteScope.ts) and therefore stay exclusive to it.
 *
 * It also renames پادیرا's settings key from the implicit 'default' to the
 * explicit 'ghalb-dovom'.
 *
 * Usage:
 *   mongosh "<MONGO_URI>" scripts/migrate-multisite.js              # apply
 *   mongosh "<MONGO_URI>" --eval "var DRY_RUN=true" scripts/migrate-multisite.js   # preview
 */

const GHALB_DOVOM = 'ghalb-dovom';
const SARAYE_HAMID = 'saraye-hamid';
const BOTH_SITES = [GHALB_DOVOM, SARAYE_HAMID];

const dryRun = typeof DRY_RUN !== 'undefined' && DRY_RUN;
const label = dryRun ? '[DRY-RUN] would update' : '[APPLIED] updated';

print('');
print('=== Multi-site catalog migration ===');
print('database : ' + db.getName());
print('mode     : ' + (dryRun ? 'DRY RUN (no writes)' : 'APPLY'));
print('');

// Items that have not been assigned yet: field missing, or an empty array.
const unassigned = { $or: [{ sites: { $exists: false } }, { sites: { $size: 0 } }] };

// ---------------------------------------------------------------- 1. catalog
// The current catalog is پادیرا's and must show on both storefronts.
for (const name of ['products', 'categories']) {
  const collection = db.getCollection(name);
  const total = collection.countDocuments();
  const pending = collection.countDocuments(unassigned);

  if (!dryRun && pending > 0) {
    collection.updateMany(unassigned, { $set: { sites: BOTH_SITES } });
  }
  print(`${name}: ${label} ${pending} of ${total} document(s) → sites=[${BOTH_SITES}]`);
}

// ------------------------------------------------------- 2. search documents
// The search index is shared; each entry mirrors its source item's visibility so
// search results stay per-site. Blog posts and pages have no `sites` (all sites).
// Done in bulk rather than per document: over a tunnelled connection a
// document-at-a-time loop is thousands of round trips and times out mid-run.
// Almost every item is visible on both sites, so set that for all of them, then
// correct only the exceptions (items whose `sites` differs from BOTH_SITES).
const searchDocs = db.getCollection('search_documents');
let searchUpdated = 0;

for (const entityType of ['product', 'category']) {
  const sourceCollection = entityType === 'product' ? db.products : db.categories;
  const scope = { entityType: entityType };

  if (dryRun) {
    searchUpdated += searchDocs.countDocuments(scope);
    continue;
  }

  // 1. the common case
  searchUpdated += searchDocs.updateMany(scope, { $set: { sites: BOTH_SITES } }).modifiedCount;

  // 2. the exceptions — items NOT visible on both sites
  const exceptions = sourceCollection
    .find({ $or: [{ sites: { $ne: BOTH_SITES } }, { sites: { $exists: false } }] }, { sites: 1 })
    .toArray();

  // Group by the exact `sites` value so each distinct value is one updateMany.
  const bySites = {};
  exceptions.forEach(function (item) {
    const sites = item.sites && item.sites.length ? item.sites : BOTH_SITES;
    const key = sites.slice().sort().join('|');
    if (!bySites[key]) bySites[key] = { sites: sites, ids: [] };
    bySites[key].ids.push(item._id);
  });

  Object.keys(bySites).forEach(function (key) {
    const group = bySites[key];
    if (group.sites.slice().sort().join('|') === BOTH_SITES.slice().sort().join('|')) return;
    searchDocs.updateMany(
      { entityType: entityType, entityId: { $in: group.ids } },
      { $set: { sites: group.sites } },
    );
  });
}
print(`search_documents: ${label} ${searchUpdated} product/category entr(ies)`);

// ------------------------------------------------------------- 3. settings key
// پادیرا previously ran without SITE_SETTINGS_KEY, so its settings documents
// carry no siteKey (or the literal 'default'). Name it explicitly. Documents
// already tagged 'saraye-hamid' are left untouched.
const legacyKey = {
  $or: [
    { siteKey: { $exists: false } },
    { siteKey: null },
    { siteKey: '' },
    { siteKey: 'default' },
  ],
};

for (const name of ['site_info', 'site_config']) {
  const collection = db.getCollection(name);
  const pending = collection.countDocuments(legacyKey);
  if (!dryRun && pending > 0) {
    collection.updateMany(legacyKey, { $set: { siteKey: GHALB_DOVOM } });
  }
  print(`${name}: ${label} ${pending} legacy document(s) → siteKey='${GHALB_DOVOM}'`);
}

// ------------------------------------------------------------------ 4. report
print('');
print('--- resulting visibility ---');
for (const name of ['products', 'categories']) {
  const collection = db.getCollection(name);
  print(
    `${name}: ` +
      `ghalb-dovom=${collection.countDocuments({ sites: GHALB_DOVOM })}, ` +
      `saraye-hamid=${collection.countDocuments({ sites: SARAYE_HAMID })}, ` +
      `unassigned=${collection.countDocuments(unassigned)}`,
  );
}
print('');
print(dryRun ? 'Dry run complete — no changes were written.' : 'Migration complete.');
print('');
