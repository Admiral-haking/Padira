const axios = require('axios');

const baseUrl = String(
  process.env.DGK_BASE_URL || 'https://seller.digikala.com/open-api/v1',
).replace(/\/$/, '');
const token = String(process.env.DGK_TOKEN || '').trim();
const sellerCode = String(process.env.DGK_SELLER_CODE || '').trim();
if (!token) throw new Error('DGK_TOKEN is required; credentials must come from the environment');
if (!sellerCode)
  throw new Error('DGK_SELLER_CODE is required; seller identity must come from the environment');

let tail = Promise.resolve();
let nextAllowedAt = 0;
let rateLimit;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
function resetDelay() {
  const timestamp = new Date(rateLimit?.resetTime?.date ?? '').getTime();
  return Number.isFinite(timestamp) ? Math.max(0, timestamp - Date.now() + 1000) : 0;
}

async function request(path, options = {}) {
  const run = tail.then(async () => {
    const minimumGap = Math.max(1000, Number(process.env.DGK_SCRIPT_MIN_INTERVAL_MS || 4000));
    await sleep(Math.max(minimumGap, nextAllowedAt - Date.now(), resetDelay()));
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let response;
      try {
        response = await axios({
          url: `${baseUrl}/${String(path).replace(/^\//, '')}`,
          method: options.method || 'GET',
          params: options.params,
          data: options.data,
          timeout: 30_000,
          validateStatus: () => true,
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'User-Agent': `DigikalaTrustedBot/SelfToken/${sellerCode}`,
            ...(options.headers || {}),
          },
        });
      } catch (error) {
        if (attempt === 3) throw error;
        await sleep(attempt * 5000);
        continue;
      }
      const body = response.data;
      rateLimit = body?.data?.rate_limit || body?.rate_limit || rateLimit;
      nextAllowedAt = Date.now() + minimumGap;
      if (response.status >= 200 && response.status < 300) return body;
      const retryAfter = Number(response.headers?.['retry-after']);
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === 3) {
        const error = new Error(`digikala_http_${response.status}`);
        error.status = response.status;
        error.data = body;
        throw error;
      }
      await sleep(Number.isFinite(retryAfter) ? retryAfter * 1000 : attempt * 5000);
    }
    throw new Error('digikala_request_retry_exhausted');
  });
  tail = run.catch(() => undefined);
  return run;
}

module.exports = { request };
