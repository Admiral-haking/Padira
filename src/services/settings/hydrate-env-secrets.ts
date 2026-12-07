import { connectMongoose } from '@/lib/mongoose';
import { SiteConfigModel } from '@/models/settings/SiteConfig';
import { ENV_REQUIREMENTS } from '@/settings/site-config/env-presets';
import { getSiteSettingsKey } from './settingsKey';
import { openEnvSecret, isSealedEnvSecret } from './env-secret-vault';

/** Loads encrypted admin-managed secrets into the server process without ever returning them. */
export async function hydrateEnvSecrets(): Promise<void> {
  if (!process.env.MONGO_URI) return;
  try {
    await connectMongoose();
    const config = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
      .select({ envSecrets: 1, envValues: 1 })
      .lean();
    const envValues = config?.envValues;
    const siteEditableKeys = new Set(
      ENV_REQUIREMENTS.filter((requirement) => requirement.siteEditable).map(
        (requirement) => requirement.key,
      ),
    );
    const panelManagedSecretKeys = new Set(
      ENV_REQUIREMENTS.filter(
        (requirement) =>
          requirement.secret &&
          (requirement.siteEditable || requirement.editPolicy === 'secret-store'),
      ).map((requirement) => requirement.key),
    );
    if (envValues && typeof envValues === 'object') {
      for (const [key, value] of Object.entries(envValues as Record<string, unknown>)) {
        if (!siteEditableKeys.has(key) || typeof value !== 'string' || !value.trim()) continue;
        process.env[key] = value.trim();
      }
    }
    const envSecrets = config?.envSecrets;
    if (envSecrets && typeof envSecrets === 'object') {
      for (const [key, sealed] of Object.entries(envSecrets as Record<string, unknown>)) {
        if (!isSealedEnvSecret(sealed)) continue;
        if (!panelManagedSecretKeys.has(key) && process.env[key]) continue;
        try {
          process.env[key] = await openEnvSecret(sealed);
        } catch {
          // A rotated bootstrap key must not prevent the app from starting.
        }
      }
    }
  } catch {
    // Server ENV remains the source of truth when Mongo is unavailable.
  }
}
