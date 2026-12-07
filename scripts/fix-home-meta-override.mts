/**
 * One-off cleanup for the homepage ("/") SEO override.
 *
 * The autonomous SEO engine previously stored a long, brand-duplicating title for
 * "/" (e.g. "فروشگاه پادیرا | … | پادیرا" once the layout template re-added the
 * brand). The engine now strips the brand and clamps length at the source, and the
 * homepage ships a clean ~60-char default — but a stale override already written to
 * the live DB still wins over that default. This script clears the engine-owned
 * title/description on the "/" override so the clean default takes over.
 *
 * Conservative: only touches an override whose managedBy is "auto" (never a
 * hand-tuned manual one), and only unsets title/description — canonical, noindex,
 * ogImage and any approved FAQ are left intact.
 *
 * DRY-RUN by default (just prints what it would do). APPLY=1 to write.
 *
 *   esbuild ... && node ...                 # show current "/" override
 *   APPLY=1 ...                             # clear engine-owned title/description
 */
import { readFileSync } from 'node:fs';
import { connectMongoose } from '@/lib/mongoose';
import { MetaOverrideModel } from '@/models/seo/MetaOverride';

const ENV_FILE = process.env.SEO_ENV_FILE || '.env.production';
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
  /* env file optional if vars already set */
}

const APPLY = process.env.APPLY === '1' || process.argv.includes('--apply');

async function main() {
  await connectMongoose();
  const doc: any = await MetaOverrideModel.findOne({ slug: '/' }).lean();

  if (!doc) {
    console.log(
      'No "/" override found — nothing to do. The clean homepage default is already used.',
    );
    return;
  }

  const seo = doc.seo ?? {};
  console.log('Current "/" override:');
  console.log('  managedBy :', doc.managedBy);
  console.log('  title     :', seo.title, `(${seo.title ? seo.title.length : 0} chars)`);
  console.log(
    '  description:',
    seo.description,
    `(${seo.description ? seo.description.length : 0} chars)`,
  );
  console.log('  keeps     : canonical/noindex/ogImageId/faq (untouched)');

  if (doc.managedBy === 'manual') {
    console.log('\nmanagedBy = "manual" → leaving it alone (hand-tuned). No change.');
    return;
  }

  if (!seo.title && !seo.description) {
    console.log('\nNo engine title/description to clear. No change.');
    return;
  }

  if (!APPLY) {
    console.log('\nDRY-RUN. Re-run with APPLY=1 to unset seo.title and seo.description.');
    return;
  }

  await MetaOverrideModel.updateOne(
    { slug: '/', managedBy: 'auto' },
    { $unset: { 'seo.title': '', 'seo.description': '' } },
  );
  console.log(
    '\nApplied: cleared engine-owned title/description on "/". The clean homepage default now wins.',
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
