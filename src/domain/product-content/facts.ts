import { createHash } from 'node:crypto';
import {
  stableContentSerialize,
  type ProductContentFact,
  type ProductContentRequestContext,
} from './contracts';

const CONTENT_PATHS = new Set([
  'title',
  'name',
  'model',
  'description',
  'advantages',
  'disadvantages',
  'brand',
  'packageDimensions.width',
  'packageDimensions.height',
  'packageDimensions.length',
  'packageDimensions.weight',
  'attributes',
]);

const OPERATIONAL_PATH =
  /(?:^|\.)(?:brandId|categoryId|productTypeId|vendorId|supplierCode|sku|price|stock|active|is_active|colorId|sizeId|targetId|apiKey|token|password|secret)(?:$|\.)/i;

function clipText(value: unknown): unknown {
  if (typeof value === 'string') return value.replace(/\u0000/g, '').slice(0, 3000);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 80).map(clipText);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !OPERATIONAL_PATH.test(key))
        .slice(0, 80)
        .map(([key, item]) => [key, clipText(item)]),
    );
  }
  return value ?? null;
}

function addFact(
  facts: ProductContentFact[],
  path: string,
  value: unknown,
  source: ProductContentFact['source'],
  verified: boolean,
) {
  if (value === undefined || value === null || value === '' || OPERATIONAL_PATH.test(path)) return;
  const clipped = clipText(value);
  if (clipped === '' || clipped === undefined || clipped === null) return;
  const id = createHash('sha256')
    .update(stableContentSerialize({ path, value: clipped, source }))
    .digest('hex')
    .slice(0, 24);
  facts.push({ id, path, value: clipped, source, verified, allowedInContent: true });
}

function readPath(input: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object') return undefined;
    return (current as Record<string, unknown>)[key];
  }, input);
}

export function buildProductContentFacts(input: {
  draft: Record<string, unknown>;
  instruction: string;
  context: ProductContentRequestContext;
  marketplaceRules?: unknown;
}): ProductContentFact[] {
  const retrievedAt = new Date().toISOString();
  const facts: ProductContentFact[] = [];
  const source = {
    kind: 'structured_input' as const,
    ref: input.context.siteKey,
    version: input.context.contextVersion,
    retrievedAt,
  };

  for (const path of CONTENT_PATHS) {
    addFact(facts, `draft.${path}`, readPath(input.draft, path), source, true);
  }
  if (input.context.categoryLabel) {
    addFact(
      facts,
      'marketplace.categoryLabel',
      input.context.categoryLabel,
      {
        kind: 'marketplace_context',
        ref: input.context.marketplace,
        version: input.context.contextVersion,
        retrievedAt,
      },
      true,
    );
  }
  if (input.instruction.trim()) {
    addFact(
      facts,
      'admin.instruction',
      input.instruction.trim().slice(0, 6000),
      { kind: 'admin_instruction', ref: 'operator', retrievedAt },
      false,
    );
  }
  // Provider rules are intentionally represented only by safe, human-readable
  // labels; raw provider payloads may contain IDs, credentials, or mutations.
  const rules = input.marketplaceRules as Record<string, unknown> | undefined;
  const category = rules?.category as Record<string, unknown> | undefined;
  if (category?.title && typeof category.title === 'string') {
    addFact(
      facts,
      'marketplace.categoryTitle',
      category.title,
      {
        kind: 'marketplace_context',
        ref: input.context.marketplace,
        version: input.context.contextVersion,
        retrievedAt,
      },
      true,
    );
  }
  return facts;
}

export function digestProductContentFacts(facts: ProductContentFact[]): string {
  const canonical = [...facts]
    .map((fact) => ({ ...fact, source: { ...fact.source } }))
    .sort((a, b) => a.id.localeCompare(b.id));
  return createHash('sha256').update(stableContentSerialize(canonical)).digest('hex');
}
