import { z } from 'zod';

export type ProductContentMarketplace = 'digikala' | 'basalaam' | 'snapp';

export type ProductContentSourceKind =
  | 'structured_input'
  | 'official_source_text'
  | 'marketplace_context'
  | 'admin_instruction';

export type ProductContentSource = {
  kind: ProductContentSourceKind;
  ref?: string;
  version?: string;
  retrievedAt?: string;
};

export type ProductContentFact = {
  id: string;
  path: string;
  value: unknown;
  source: ProductContentSource;
  verified: boolean;
  allowedInContent: boolean;
};

export type ProductContentEvidence = {
  path: string;
  factIds: string[];
  confidence: 'high' | 'medium' | 'low';
};

export type ProductContentReviewItem = {
  path: string;
  reason: string;
  severity: 'warning' | 'blocking';
};

export type ProductContentSpecification = {
  key: string;
  label: string;
  value: string;
};

export type ProductContentImageAlt = {
  imageRef: string;
  text: string;
};

export type ProductContentAttributeSuggestion = {
  id: string;
  label: string;
  value: string;
  sourceFactIds?: string[];
};

export type ProductContentProposal = {
  schemaVersion: 1;
  title: string;
  model: string;
  description: string;
  advantages: string[];
  disadvantages: string[];
  usage: string[];
  careInstructions: string[];
  packageContents: string[];
  warnings: string[];
  specifications: ProductContentSpecification[];
  seoTitle: string;
  seoDescription: string;
  imageAlt: ProductContentImageAlt[];
  attributeSuggestions: ProductContentAttributeSuggestion[];
  evidence: ProductContentEvidence[];
  needsReview: ProductContentReviewItem[];
};

/** The model-facing type deliberately omits all server-derived fields. */
export type ProductContentModelProposal = Omit<
  ProductContentProposal,
  'evidence' | 'needsReview'
> & {
  evidence?: unknown;
  needsReview?: unknown;
};

export type ProductContentApplyPatch = Pick<
  ProductContentProposal,
  | 'title'
  | 'model'
  | 'description'
  | 'advantages'
  | 'disadvantages'
  | 'usage'
  | 'careInstructions'
  | 'packageContents'
  | 'warnings'
  | 'specifications'
  | 'seoTitle'
  | 'seoDescription'
  | 'imageAlt'
  | 'attributeSuggestions'
>;

export type ProductContentRequestContext = {
  marketplace: ProductContentMarketplace;
  categoryId?: string;
  productTypeId?: string;
  categoryLabel?: string;
  contextVersion?: string;
  images: Array<{ ref: string; url: string }>;
  siteKey: string;
};

export type ProductContentQualityIssue = ProductContentReviewItem;

export type ProductContentQualityReport = {
  valid: boolean;
  score: number;
  issues: ProductContentQualityIssue[];
};

const optionalString = z.string().optional();
const optionalStringArray = z.array(z.string()).optional();

export const productContentModelProposalSchema = z
  .object({
    schemaVersion: z.coerce.number().optional(),
    title: optionalString,
    model: optionalString,
    description: optionalString,
    advantages: optionalStringArray,
    disadvantages: optionalStringArray,
    usage: optionalStringArray,
    careInstructions: optionalStringArray,
    packageContents: optionalStringArray,
    warnings: optionalStringArray,
    specifications: z
      .array(
        z.object({
          key: z.string().optional(),
          label: z.string().optional(),
          value: z.string().optional(),
        }),
      )
      .optional(),
    seoTitle: optionalString,
    seoDescription: optionalString,
    imageAlt: z
      .array(z.object({ imageRef: z.string().optional(), text: z.string().optional() }))
      .optional(),
    attributeSuggestions: z
      .array(
        z.object({
          id: z.string().optional(),
          label: z.string().optional(),
          value: z.string().optional(),
          sourceFactIds: z.array(z.string()).optional(),
        }),
      )
      .optional(),
  })
  .passthrough();

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function boundedString(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);
}

function boundedStrings(value: unknown, maxItems = 12, maxLength = 500): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => boundedString(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

/**
 * Parse the untrusted model response into a content-only proposal. The
 * passthrough schema is used for type checking; the explicit projection below
 * is the security boundary that drops operational and server-derived fields.
 */
export function parseProductContentProposal(value: unknown): ProductContentModelProposal {
  const raw = asRecord(value);
  const parsed = productContentModelProposalSchema.safeParse(raw);
  const source = parsed.success ? parsed.data : raw;
  const specifications = Array.isArray(source.specifications)
    ? source.specifications
        .map((item) => {
          const row = asRecord(item);
          return {
            key: boundedString(row.key, 80),
            label: boundedString(row.label, 120),
            value: boundedString(row.value, 500),
          };
        })
        .filter((item) => item.key && item.label && item.value)
        .slice(0, 40)
    : [];
  const imageAlt = Array.isArray(source.imageAlt)
    ? source.imageAlt
        .map((item) => {
          const row = asRecord(item);
          return { imageRef: boundedString(row.imageRef, 120), text: boundedString(row.text, 240) };
        })
        .filter((item) => item.imageRef && item.text)
        .slice(0, 100)
    : [];
  const attributeSuggestions = Array.isArray(source.attributeSuggestions)
    ? source.attributeSuggestions
        .map((item) => {
          const row = asRecord(item);
          return {
            id: boundedString(row.id, 120),
            label: boundedString(row.label, 160),
            value: boundedString(row.value, 300),
            sourceFactIds: Array.isArray(row.sourceFactIds)
              ? row.sourceFactIds
                  .map((id) => boundedString(id, 120))
                  .filter(Boolean)
                  .slice(0, 20)
              : undefined,
          };
        })
        .filter((item) => item.id && item.label && item.value)
        .slice(0, 80)
    : [];

  return {
    schemaVersion: 1,
    title: boundedString(source.title, 200),
    model: boundedString(source.model, 160),
    description: boundedString(source.description, 3000),
    advantages: boundedStrings(source.advantages),
    disadvantages: boundedStrings(source.disadvantages),
    usage: boundedStrings(source.usage),
    careInstructions: boundedStrings(source.careInstructions),
    packageContents: boundedStrings(source.packageContents),
    warnings: boundedStrings(source.warnings),
    specifications,
    seoTitle: boundedString(source.seoTitle, 180),
    seoDescription: boundedString(source.seoDescription, 320),
    imageAlt,
    attributeSuggestions,
  };
}

/** Canonical JSON for cache keys and approval digests. */
export function stableContentSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableContentSerialize).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableContentSerialize(record[key])}`)
    .join(',')}}`;
}
