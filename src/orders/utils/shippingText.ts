type ShippingTextItem = {
  title?: string | null;
  variantSummary?: string | null;
  quantity?: number | string | null;
};

type ShippingTextInput = {
  customerName?: string | null;
  customerPhone?: string | null;
  postalCode?: string | null;
  state?: string | null;
  city?: string | null;
  address?: string | null;
  houseNumber?: string | null;
  houseUnit?: string | null;
  items?: ShippingTextItem[];
};

function normalizeText(value?: string | null): string {
  return value?.replace(/\s+/g, ' ').trim() || '';
}

// Drop internal-only attributes (e.g. weightGrams) from a "key: value / key: value"
// summary. Splitting on the separator is whitespace/RTL-mark tolerant, unlike a
// literal "/ weightGrams: 123" regex which missed values with odd spacing.
function stripInternalAttributes(value: string): string {
  return value
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part && !/weightgrams/i.test(part))
    .join(' / ');
}

function formatItemTitle(item: ShippingTextItem): string {
  // Older orders stored the variant summary inside the title, so strip internal
  // attributes from both fields.
  const title = stripInternalAttributes(normalizeText(item.title));
  const variantSummary = stripInternalAttributes(normalizeText(item.variantSummary));

  if (title && variantSummary && title !== variantSummary) {
    return `${title} ${variantSummary}`;
  }

  return title || variantSummary;
}

function formatItemSegment(item: ShippingTextItem): string {
  const itemTitle = formatItemTitle(item);
  const parsedQuantity =
    item.quantity === undefined || item.quantity === null || item.quantity === ''
      ? undefined
      : Number(item.quantity);
  const quantity =
    parsedQuantity !== undefined && Number.isFinite(parsedQuantity) && parsedQuantity > 0
      ? `${parsedQuantity} عدد`
      : '';
  return [itemTitle, quantity].filter(Boolean).join(' ');
}

export function buildShippingCopyText(input: ShippingTextInput): string {
  const destination = [input.state, input.city].map(normalizeText).filter(Boolean).join(' – ');
  const postalCode = input.postalCode ? `کد پستی ${input.postalCode}` : '';
  const houseNumber = input.houseNumber ? `:پلاک${input.houseNumber}` : '';
  const houseUnit = input.houseUnit ? `:واحد${input.houseUnit}` : '';
  // Combine every product of the order into a single receiver line instead of
  // repeating the address once per product.
  const productText = (input.items ?? []).map(formatItemSegment).filter(Boolean).join('، ');

  return [
    `گیرنده: ${input.customerName || '-'}`,
    destination,
    input.customerPhone || '',
    postalCode,
    input.address || '',
    houseNumber,
    houseUnit,
    productText ? `(${productText})` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function copyShippingText(input: ShippingTextInput): Promise<void> {
  await copyTextToClipboard(buildShippingCopyText(input));
}
import { copyTextToClipboard } from '@/utils/clipboard';
