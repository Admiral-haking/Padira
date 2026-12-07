import { createHash } from 'node:crypto';
import {
  parseProductContentProposal,
  stableContentSerialize,
  type ProductContentFact,
  type ProductContentModelProposal,
  type ProductContentProposal,
  type ProductContentQualityIssue,
  type ProductContentQualityReport,
} from './contracts';
import { getProductContentProfileRules, type ProductContentProfile } from './profiles';

const MARKUP_PATTERN = /<[^>]*>|(?:^|\s)(?:#{1,6}\s|[*_`]{1,3})/u;
const NUMBER_PATTERN = /(?:\d[\d,./-]*|[۰-۹][۰-۹،./-]*)/gu;

function flattenText(value: unknown): string {
  if (Array.isArray(value)) return value.map(flattenText).join(' ');
  if (value && typeof value === 'object') return Object.values(value).map(flattenText).join(' ');
  return String(value ?? '');
}

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
}

function factsContain(facts: ProductContentFact[], value: string): boolean {
  const normalized = normalizeDigits(value).replace(/[،,]/g, '');
  return facts.some((fact) =>
    normalizeDigits(flattenText(fact.value)).replace(/[،,]/g, '').includes(normalized),
  );
}

function fieldText(proposal: ProductContentProposal): string {
  return [
    proposal.title,
    proposal.model,
    proposal.description,
    proposal.advantages,
    proposal.disadvantages,
    proposal.usage,
    proposal.careInstructions,
    proposal.packageContents,
    proposal.warnings,
    proposal.specifications,
    proposal.seoTitle,
    proposal.seoDescription,
    proposal.imageAlt,
    proposal.attributeSuggestions,
  ]
    .map(flattenText)
    .join(' ');
}

function addIssue(issues: ProductContentQualityIssue[], item: ProductContentQualityIssue) {
  if (!issues.some((issue) => issue.path === item.path && issue.reason === item.reason))
    issues.push(item);
}

function deriveEvidence(proposal: ProductContentProposal, facts: ProductContentFact[]) {
  const entries: Array<[string, unknown]> = [
    ['title', proposal.title],
    ['model', proposal.model],
    ['description', proposal.description],
    ['advantages', proposal.advantages],
    ['disadvantages', proposal.disadvantages],
    ['usage', proposal.usage],
    ['careInstructions', proposal.careInstructions],
    ['packageContents', proposal.packageContents],
    ['warnings', proposal.warnings],
    ['specifications', proposal.specifications],
    ['seoTitle', proposal.seoTitle],
    ['seoDescription', proposal.seoDescription],
    ['imageAlt', proposal.imageAlt],
    ['attributeSuggestions', proposal.attributeSuggestions],
  ];
  return entries.map(([path, value]) => {
    const text = flattenText(value);
    const factIds = facts
      .filter(
        (fact) =>
          text &&
          (text.includes(flattenText(fact.value)) ||
            path.toLowerCase().includes(fact.path.split('.').pop()!.toLowerCase())),
      )
      .map((fact) => fact.id)
      .slice(0, 12);
    return {
      path,
      factIds,
      confidence: factIds.length ? ('high' as const) : ('low' as const),
    };
  });
}

function completenessScore(
  proposal: ProductContentProposal,
  profile: ProductContentProfile,
): number {
  const rules = getProductContentProfileRules(profile);
  const required = [
    'title',
    'model',
    'description',
    'seoTitle',
    'seoDescription',
    ...rules.requiredSections,
  ];
  const complete = required.filter((path) => {
    const value = proposal[path as keyof ProductContentProposal];
    return Array.isArray(value) ? value.length > 0 : String(value ?? '').trim().length > 0;
  }).length;
  return required.length ? complete / required.length : 1;
}

function textSeoScore(proposal: ProductContentProposal): number {
  const title = proposal.title.trim();
  const seoTitle = proposal.seoTitle.trim();
  const description = proposal.description.trim();
  const seoDescription = proposal.seoDescription.trim();
  if (!title || !seoTitle || !description || !seoDescription) return 0;
  const duplicates = [title, seoTitle, description, seoDescription].filter(
    (value, index, items) => items.indexOf(value) !== index,
  ).length;
  return duplicates ? 0.5 : 1;
}

export function validateProductContentProposal(input: {
  proposal: ProductContentModelProposal;
  facts: ProductContentFact[];
  profile: ProductContentProfile;
  images: Array<{ ref: string; url: string }>;
}): { proposal: ProductContentProposal; quality: ProductContentQualityReport } {
  const proposal = parseProductContentProposal(input.proposal);
  const issues: ProductContentQualityIssue[] = [];
  const rules = getProductContentProfileRules(input.profile);
  const validImageRefs = new Set(input.images.map((image) => image.ref));
  const filteredImageAlt = proposal.imageAlt.filter((item) => {
    if (!validImageRefs.has(item.imageRef)) {
      addIssue(issues, {
        path: 'imageAlt',
        reason: `تصویر مرجع «${item.imageRef}» در گالری ورودی وجود ندارد.`,
        severity: 'blocking',
      });
      return false;
    }
    return true;
  });
  const normalizedProposal: ProductContentProposal = {
    ...proposal,
    imageAlt: filteredImageAlt,
    evidence: [],
    needsReview: [],
  };
  const allText = fieldText(normalizedProposal);
  if (MARKUP_PATTERN.test(allText)) {
    addIssue(issues, {
      path: 'content',
      reason: 'محتوا باید متن ساده باشد و HTML یا Markdown نداشته باشد.',
      severity: 'blocking',
    });
  }
  for (const pattern of rules.bannedClaims) {
    const match = allText.match(pattern);
    if (match && !factsContain(input.facts, match[0])) {
      addIssue(issues, {
        path: 'content',
        reason: `ادعای «${match[0]}» در factهای تأییدشده پشتیبانی نشده است.`,
        severity: 'blocking',
      });
    }
  }
  for (const number of allText.match(NUMBER_PATTERN) ?? []) {
    if (!factsContain(input.facts, number)) {
      addIssue(issues, {
        path: 'content',
        reason: `عدد «${number}» در factهای منبع پیدا نشد و باید بررسی شود.`,
        severity: 'blocking',
      });
    }
  }
  const requiredFields = ['title', 'description', 'seoTitle', 'seoDescription'];
  for (const field of requiredFields) {
    if (!String(normalizedProposal[field as keyof ProductContentProposal] ?? '').trim()) {
      addIssue(issues, {
        path: field,
        reason: 'این فیلد برای پیشنهاد معتبر الزامی است.',
        severity: 'warning',
      });
    }
  }
  for (const path of rules.requiredSections) {
    const value = normalizedProposal[path];
    if (!Array.isArray(value) ? !String(value ?? '').trim() : value.length === 0) {
      addIssue(issues, {
        path,
        reason: 'این بخش برای پروفایل انتخاب‌شده تکمیل نشده است.',
        severity: 'warning',
      });
    }
  }
  normalizedProposal.evidence = deriveEvidence(normalizedProposal, input.facts);
  normalizedProposal.needsReview = issues.map((issue) => ({
    path: issue.path,
    reason: issue.reason,
    severity: issue.severity,
  }));

  const factSupport = issues.some((issue) => issue.severity === 'blocking') ? 0 : 1;
  const completeness = completenessScore(normalizedProposal, input.profile);
  const profileCompliance = issues.some(
    (issue) => issue.path === 'content' && issue.severity === 'blocking',
  )
    ? 0
    : 1;
  const score = Number(
    (
      factSupport * 0.4 +
      completeness * 0.25 +
      profileCompliance * 0.2 +
      textSeoScore(normalizedProposal) * 0.15
    ).toFixed(2),
  );
  const quality = {
    valid: !issues.some((issue) => issue.severity === 'blocking'),
    score,
    issues,
  };
  return { proposal: normalizedProposal, quality };
}

export function digestProductContentProposal(proposal: ProductContentProposal): string {
  return createHash('sha256').update(stableContentSerialize(proposal)).digest('hex');
}
