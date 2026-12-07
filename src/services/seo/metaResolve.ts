import { Types } from 'mongoose';
import { MetaOverrideModel } from '@/models/seo/MetaOverride';

export type FaqItem = { question: string; answer: string };

export type Seo = {
  title?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
  ogImageId?: Types.ObjectId;
  jsonLd?: unknown;
  faq?: FaqItem[];
};

interface ResolveSeoInput {
  slug: string;
  entitySeo?: Seo;
  categorySeo?: Seo;
}

function mergeSeo(sources: Array<Seo | undefined | null>): Seo {
  const result: Seo = {};
  for (const source of sources) {
    if (!source) continue;
    if (typeof source.title === 'string') result.title = source.title;
    if (typeof source.description === 'string') result.description = source.description;
    if (typeof source.canonical === 'string') result.canonical = source.canonical;
    if (typeof source.noindex === 'boolean') result.noindex = source.noindex;
    if (source.ogImageId) result.ogImageId = source.ogImageId;
    if (typeof source.jsonLd !== 'undefined') result.jsonLd = source.jsonLd;
    if (Array.isArray(source.faq) && source.faq.length) result.faq = source.faq;
  }
  return result;
}

export async function resolveSeoForRoute({
  slug,
  entitySeo,
  categorySeo,
}: ResolveSeoInput): Promise<Seo> {
  const override = await MetaOverrideModel.findOne({ slug }).lean();
  const overrideSeo = override?.seo as Seo | undefined;

  return mergeSeo([categorySeo, entitySeo, overrideSeo]);
}
