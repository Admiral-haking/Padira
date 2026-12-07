const DEFAULT_AI_INTEGRATION_BASE_URL = 'http://127.0.0.1:3000';

export function aiIntegrationUrl(path: string): string {
  const configured = process.env.AI_INTEGRATION_BASE_URL?.trim() || DEFAULT_AI_INTEGRATION_BASE_URL;
  const base = configured.replace(/\/+$/, '');
  return `${base}/api/integrations/ai/v1/${path.replace(/^\/+/, '')}`;
}
