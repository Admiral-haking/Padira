/**
 * Read-only: dump the marketplace rows behind the barcodes whose push was
 * refused as "ambiguous", so we can confirm whether they are genuinely distinct
 * listings or the same listing recorded twice.
 */
import { readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { connectMongoose } from '@/lib/mongoose';
import DgkVariantModel from '@/models/digikala/variants';
import BslVariantModel from '@/models/basalaam/variants';
import SnapVariantModel from '@/models/snapp/variants';

inspect.defaultOptions.depth = null;

const ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {
  /* env optional */
}

const BARCODES = (
  process.env.BARCODES || '003-001713,001-2843053,001-000951,001-000950,001-000949,001-000948'
)
  .split(',')
  .map((code) => code.trim())
  .filter(Boolean);

async function main() {
  await connectMongoose();

  for (const barcode of BARCODES) {
    console.log(`\n${'='.repeat(70)}\nbarcode ${barcode}`);
    const [dgk, bsl, snp] = await Promise.all([
      DgkVariantModel.find({ barcode }, { vendorId: 1, dgkVariantId: 1, variantId: 1, quantity: 1 })
        .lean()
        .exec(),
      BslVariantModel.find(
        { barcode },
        { vendorId: 1, bslProductId: 1, bslVariantId: 1, variantId: 1, quantity: 1 },
      )
        .lean()
        .exec(),
      SnapVariantModel.find({ barcode }, { vendorId: 1, variantId: 1, quantity: 1, snpId: 1 })
        .lean()
        .exec(),
    ]);
    console.log(`dgk rows=${dgk.length}`, dgk);
    console.log(`bsl rows=${bsl.length}`, bsl);
    console.log(`snp rows=${snp.length}`, snp);
  }

  // How widespread is the duplicate-row shape overall?
  for (const [label, model] of [
    ['bsl', BslVariantModel],
    ['snp', SnapVariantModel],
    ['dgk', DgkVariantModel],
  ] as const) {
    const dupes = await model.aggregate([
      { $match: { barcode: { $nin: [null, ''] } } },
      { $group: { _id: { vendorId: '$vendorId', barcode: '$barcode' }, n: { $sum: 1 } } },
      { $match: { n: { $gt: 1 } } },
      { $count: 'groups' },
    ]);
    console.log(`\n${label}: (vendorId,barcode) groups with >1 row =`, dupes[0]?.groups ?? 0);
  }

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
