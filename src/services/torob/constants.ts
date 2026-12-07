export const TOROB_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAt6Mu4T0pBORY11W+QeM35UsmLO3vsf+6yKpFDEImFk0=
-----END PUBLIC KEY-----`;

export const TOROB_TOKEN_VERSION = '1';
export const TOROB_CLID_COOKIE = 'torob_clid';
export const TOROB_CLID_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;
export const TOROB_API_V3_VERSION = 'torob_api_v3';
export const TOROB_PAGE_SIZE = 100;
export const TOROB_MAX_LEGACY_PAGE_SIZE = 500;
export const TOROB_MAX_TEXT_LENGTH = 500;
export const TOROB_MAX_GUARANTEE_LENGTH = 200;
export const TOROB_MAX_IMAGE_LINK_LENGTH = 1000;
export const TOROB_FALLBACK_IMAGE_PATH = '/placeholder.jpg';
export const TOROB_PRODUCT_WEBHOOK_URL = 'https://api.torob.com/update/webhook/v1/';
export const TOROB_MEDIA_PATH_PREFIX = '/api/torob/media';
export const TOROB_PRODUCT_CRAWL_PARAM = 'torob';
export const TOROB_PRODUCT_CRAWL_PARAM_VALUE = '1';

export const TOROB_JSON_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};
