import { connectMongoose } from '@/lib/mongoose';
import { SiteConfigModel } from '@/models/settings/SiteConfig';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';

/**
 * Which backend serves the admin-facing generation features: the WMS and SEO
 * assistants, the blog draft generator, smart-popup copy and SEO web research.
 *
 * These are grouped because they share a profile — an admin triggers them by hand,
 * they are convenience rather than infrastructure, and none of them is on the path
 * of an order or a stock update. That makes them the safe set to move off a paid
 * API wholesale, or to switch off entirely.
 *
 * The assistant is disabled by default. An explicit provider in the panel or
 * environment is required before an admin action can make an AI request.
 */
export type AssistantAiProvider = 'off' | 'ollama' | 'deepseek' | 'openai' | 'codex' | 'auto';

const VALID: AssistantAiProvider[] = ['off', 'ollama', 'deepseek', 'openai', 'codex', 'auto'];

function coerce(value: unknown): AssistantAiProvider | undefined {
  const raw = String(value ?? '')
    .trim()
    .toLowerCase();
  return (VALID as string[]).includes(raw) ? (raw as AssistantAiProvider) : undefined;
}

/** Resolve from already-loaded site config values, falling back to env then off. */
export function resolveAssistantAiProvider(values?: Record<string, unknown>): AssistantAiProvider {
  return coerce(values?.assistantAiProvider) ?? coerce(process.env.ASSISTANT_AI_PROVIDER) ?? 'off';
}

/** Read the setting from the site config (panel wins over env). */
export async function loadAssistantAiProvider(): Promise<AssistantAiProvider> {
  try {
    await connectMongoose();
    const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
      .select({ values: 1 })
      .lean();
    return resolveAssistantAiProvider((cfg?.values ?? {}) as Record<string, unknown>);
  } catch {
    // A config read failure must not silently re-enable paid calls.
    return resolveAssistantAiProvider();
  }
}

/** The error these features raise when the group is switched off. */
export function assistantAiDisabledError() {
  return Object.assign(
    new Error('دستیارهای هوش مصنوعی خاموش هستند (تنظیمات → هوش مصنوعی دستیارها).'),
    { assistantAiDisabled: true, status: 409 },
  );
}
