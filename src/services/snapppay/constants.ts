/** Default page size when the caller sends no `size`. */
export const SNAPPPAY_PAGE_SIZE = 100;
/** Upper bound so one request can never pull the whole catalogue into memory. */
export const SNAPPPAY_MAX_PAGE_SIZE = 500;

export const SNAPPPAY_MAX_TITLE_LENGTH = 500;
export const SNAPPPAY_MAX_DESCRIPTION_VALUE_LENGTH = 300;
export const SNAPPPAY_MAX_IMAGES = 10;

/**
 * SnappPay reads prices in Rial; the catalogue stores Toman (the admin price
 * field is labelled «قیمت به تومان»). Every price leaving this feed is
 * multiplied by this — getting it wrong understates prices by 10x.
 */
export const SNAPPPAY_RIAL_PER_TOMAN = 10;

/** Header the crawler may authenticate with, when a token is configured. */
export const SNAPPPAY_TOKEN_HEADER = 'x-api-key';

export const SNAPPPAY_JSON_HEADERS = {
  'Cache-Control': 'public, max-age=300, s-maxage=300',
};
