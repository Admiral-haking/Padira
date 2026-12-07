/**
 * Per-site price backfill (idempotent — safe to re-run).
 *
 * پادیرا and پادیرا share one catalog but price it independently. Every variant
 * gains `sitePrices: [{ site, amount, costPrice?, offer? }]` — one entry per site —
 * seeded from the variant's current `price`/`offer`.
 *
 * Seeding BOTH sites with today's number is deliberate: on the day this runs no
 * shopper sees a price change, and the two prices can drift apart afterwards from
 * the admin panel. `variants[].price` stays the base — what the marketplaces are
 * fed and the fallback for anything without an entry.
 *
 * Run it BEFORE deploying the app code, or between the two deploys: the app falls
 * back to `price.amount` for variants this has not reached yet, so either order is
 * safe, but running it first means the admin's per-site columns are populated the
 * moment the new UI appears.
 *
 * Usage:
 *   mongosh "<MONGO_URI>" scripts/migrate-site-prices.js                            # apply
 *   mongosh "<MONGO_URI>" --eval "var DRY_RUN=true" scripts/migrate-site-prices.js  # preview
 */

const GHALB_DOVOM = 'ghalb-dovom';
const SARAYE_HAMID = 'saraye-hamid';
const BOTH_SITES = [GHALB_DOVOM, SARAYE_HAMID];

const dryRun = typeof DRY_RUN !== 'undefined' && DRY_RUN;
const label = dryRun ? '[DRY-RUN] would update' : '[APPLIED] updated';

print('');
print('=== Per-site price backfill ===');
print('database : ' + db.getName());
print('mode     : ' + (dryRun ? 'DRY RUN (no writes)' : 'APPLY'));
print('sites    : ' + BOTH_SITES.join(', '));
print('');

const products = db.getCollection('products');

// Only products that still have at least one variant without a sitePrices entry.
// Re-running after a partial pass therefore costs one indexed count, not a rewrite.
const pendingFilter = {
  variants: {
    $elemMatch: {
      $or: [{ sitePrices: { $exists: false } }, { sitePrices: { $size: 0 } }],
    },
  },
};

const totalProducts = products.countDocuments();
const pendingProducts = products.countDocuments(pendingFilter);

print('products : ' + pendingProducts + ' of ' + totalProducts + ' need backfilling');

if (pendingProducts === 0) {
  print('');
  print('Nothing to do — every variant already carries per-site prices.');
  print('');
} else if (dryRun) {
  // Show what the first few would become, so the shape can be eyeballed before applying.
  const sample = products
    .find(pendingFilter, { title: 1, 'variants.sku': 1, 'variants.price': 1 })
    .limit(3)
    .toArray();
  sample.forEach(function (product) {
    (product.variants || []).slice(0, 2).forEach(function (variant) {
      const amount = variant && variant.price ? variant.price.amount : 0;
      print(
        '  ' +
          (product.title || product._id) +
          ' / ' +
          (variant.sku || '?') +
          ' → ' +
          BOTH_SITES.map(function (s) {
            return s + '=' + amount;
          }).join(', '),
      );
    });
  });
  print('');
  print(label + ' ' + pendingProducts + ' product document(s).');
  print('');
} else {
  // One bulk pass. Each variant's entries are built from ITS OWN price, so this
  // cannot be expressed as a single $set — but an aggregation-pipeline update can
  // do it server-side with $map, which keeps it to one round trip per batch
  // instead of one per document (the tunnelled connection times out otherwise).
  const result = products.updateMany(pendingFilter, [
    {
      $set: {
        variants: {
          $map: {
            input: '$variants',
            as: 'v',
            in: {
              $cond: [
                // Leave variants that already have entries completely alone.
                { $gt: [{ $size: { $ifNull: ['$$v.sitePrices', []] } }, 0] },
                '$$v',
                {
                  $mergeObjects: [
                    '$$v',
                    {
                      sitePrices: BOTH_SITES.map(function (site) {
                        return {
                          site: site,
                          amount: { $ifNull: ['$$v.price.amount', 0] },
                          costPrice: '$$v.price.costPrice',
                          offer: '$$v.offer',
                        };
                      }),
                    },
                  ],
                },
              ],
            },
          },
        },
      },
    },
  ]);

  print('');
  print(label + ' ' + result.modifiedCount + ' product document(s).');

  const stillPending = products.countDocuments(pendingFilter);
  if (stillPending > 0) {
    print('WARNING: ' + stillPending + ' product(s) still pending — re-run this script.');
  } else {
    print('Verified: every variant now carries a price for both sites.');
  }
  print('');
}

print('Next steps:');
print('  1. deploy BOTH apps (پادیرا and پادیرا) so they read the new field');
print('  2. npm run search:rebuild   (per-site prices in the shared search index)');
print('');
