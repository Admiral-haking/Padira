import { connectMongoose } from '@/lib/mongoose';
import { SiteConfigModel } from '@/models/settings/SiteConfig';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';

export type SeoRuntimeSettings = {
  batchSize: number;
  suggestBatchSize: number;
  inspectLimit: number;
  autoApplyContent: boolean;
};

/**
 * Master switch for the SEO engine's LLM work (meta, FAQ, body rewrites and
 * landing pages).
 *
 * The engine sweeps the whole catalogue on a timer, so it is by far the largest
 * consumer of AI in the system — and every generation it produces is a *suggestion*
 * a human still has to approve. Turning it off leaves the rest of the engine
 * (audits, Search Console sync, scoring, duplicate detection, sitemaps) running
 * untouched; only the paid generation stops.
 *
 * OFF unless explicitly enabled, via the panel setting `seoAiEnabled` or
 * SEO_AI_ENABLED=true.
 */
export function isSeoAiEnabled(values?: Record<string, unknown>): boolean {
  if (values && typeof values.seoAiEnabled === 'boolean') return values.seoAiEnabled;
  return process.env.SEO_AI_ENABLED === 'true';
}

/** Read the switch from the site config, falling back to the env var. */
export async function loadSeoAiEnabled(): Promise<boolean> {
  await connectMongoose();
  const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
    .select({ values: 1 })
    .lean();
  return isSeoAiEnabled((cfg?.values ?? {}) as Record<string, unknown>);
}

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(max, Math.floor(parsed));
}

export async function loadSeoRuntimeSettings(): Promise<SeoRuntimeSettings> {
  await connectMongoose();
  const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
    .select({ values: 1 })
    .lean();
  const values = (cfg?.values ?? {}) as Record<string, unknown>;

  return {
    batchSize: positiveInt(values.seoCronBatchSize ?? process.env.SEO_CRON_BATCH_SIZE, 30, 100),
    suggestBatchSize: positiveInt(
      values.seoCronSuggestBatchSize ?? process.env.SEO_CRON_SUGGEST_BATCH_SIZE,
      8,
      30,
    ),
    inspectLimit: positiveInt(
      values.seoCronInspectLimit ?? process.env.SEO_CRON_INSPECT_LIMIT,
      40,
      100,
    ),
    autoApplyContent:
      values.seoAutoApplyContent === false || process.env.SEO_AUTO_APPLY_CONTENT === 'false'
        ? false
        : true,
  };
}
