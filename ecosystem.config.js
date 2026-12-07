const PADIRA_ROOT = process.env.PADIRA_DEPLOY_PATH || '/home/Ali/padira';
const PADIRA_ENV_FILE = process.env.PADIRA_ENV_FILE || `${PADIRA_ROOT}/.env.production`;
const VOICE_GATEWAY_ENV_FILE =
  process.env.VOICE_GATEWAY_ENV_FILE ||
  '/home/Ali/.config/padira-runtime-secrets/voice-gateway.env';

module.exports = {
  apps: [
    {
      // Public-facing web instance. Skips background jobs so heavy DGK sync and
      // invoice maintenance never compete with page rendering. Nginx proxies here.
      name: 'app',
      cwd: PADIRA_ROOT,
      script: './node_modules/next/dist/bin/next',
      interpreter: 'node',
      node_args: `--env-file=${PADIRA_ENV_FILE}`,
      args: 'start -p 3000',
      env: {
        NODE_ENV: 'production',
        NODE_OPTIONS: '--max-old-space-size=1536',
        PORT: '3000',
        DISABLE_BACKGROUND_JOBS: '1',
        STANDALONE_SYNC_WORKER_ENABLED: 'false',
        SITE_SETTINGS_KEY: 'ghalb-dovom',
        APP_BASE_URL: 'http://62.3.41.87',
        NEXT_PUBLIC_SITE_URL: 'http://62.3.41.87',
        NEXT_PUBLIC_SITE_NAME: 'پادیرا',
      },
      max_restarts: 50,
      max_memory_restart: '1200M',
      min_uptime: '30s',
      kill_timeout: 10000,
    },
    {
      // Second public web instance (port 3002). One Node process can't use more
      // than one core for request handling, so under load a single instance
      // congestion-collapses (its event loop saturates while CPU cores sit idle).
      // nginx load-balances 3000+3002; a second process roughly doubles headroom
      // and removes that single point of failure. Add 3004+ to scale further.
      name: 'app-2',
      cwd: PADIRA_ROOT,
      script: './node_modules/next/dist/bin/next',
      interpreter: 'node',
      node_args: `--env-file=${PADIRA_ENV_FILE}`,
      args: 'start -p 3002',
      env: {
        NODE_ENV: 'production',
        NODE_OPTIONS: '--max-old-space-size=1536',
        PORT: '3002',
        DISABLE_BACKGROUND_JOBS: '1',
        STANDALONE_SYNC_WORKER_ENABLED: 'false',
        SITE_SETTINGS_KEY: 'ghalb-dovom',
        APP_BASE_URL: 'http://62.3.41.87',
        NEXT_PUBLIC_SITE_URL: 'http://62.3.41.87',
        NEXT_PUBLIC_SITE_NAME: 'پادیرا',
      },
      max_restarts: 50,
      max_memory_restart: '1200M',
      min_uptime: '30s',
      kill_timeout: 10000,
    },
    {
      // Private voice boundary. It binds only to loopback; the public site calls
      // it through the signed server-side client and never exposes SIP secrets.
      name: 'voice-gateway',
      cwd: `${PADIRA_ROOT}/voice-gateway`,
      script: 'dist/src/server.js',
      interpreter: 'node',
      node_args: `--env-file=${VOICE_GATEWAY_ENV_FILE}`,
      env: {
        NODE_ENV: 'production',
        NODE_OPTIONS: '--max-old-space-size=512',
        PORT: '8787',
      },
      max_restarts: 50,
      max_memory_restart: '600M',
      min_uptime: '10s',
      kill_timeout: 10000,
    },
  ],
};
