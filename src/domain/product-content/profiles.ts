export type ProductContentProfile =
  | 'ingredients'
  | 'tools'
  | 'packaging'
  | 'decoration'
  | 'equipment'
  | 'generic';

export type ProductContentProfileRules = {
  requiredSections: Array<'description' | 'usage' | 'careInstructions' | 'warnings'>;
  bannedClaims: RegExp[];
};

const profileRules: Record<ProductContentProfile, ProductContentProfileRules> = {
  ingredients: {
    requiredSections: ['description', 'usage', 'careInstructions', 'warnings'],
    bannedClaims: [/درمان/, /پیشگیری/, /قطعی/, /معجزه/, /بهترین/],
  },
  tools: {
    requiredSections: ['description', 'usage', 'careInstructions'],
    bannedClaims: [/درمان/, /بهترین/, /تضمین\s*قطعی/],
  },
  packaging: {
    requiredSections: ['description', 'usage', 'careInstructions'],
    bannedClaims: [/درمان/, /بهترین/, /تضمین\s*قطعی/],
  },
  decoration: {
    requiredSections: ['description', 'usage', 'careInstructions', 'warnings'],
    bannedClaims: [/درمان/, /پیشگیری/, /قطعی/, /معجزه/, /بهترین/],
  },
  equipment: {
    requiredSections: ['description', 'usage', 'careInstructions', 'warnings'],
    bannedClaims: [/درمان/, /بهترین/, /تضمین\s*قطعی/],
  },
  generic: {
    requiredSections: ['description', 'usage'],
    bannedClaims: [/درمان/, /بهترین/, /تضمین\s*قطعی/],
  },
};

export function getProductContentProfileRules(profile: ProductContentProfile) {
  return profileRules[profile];
}

export function selectProductContentProfile(input: {
  categoryId?: string;
  productTypeId?: string;
  categoryLabel?: string;
  title?: string;
}): ProductContentProfile {
  const text = [input.categoryLabel, input.title, input.categoryId, input.productTypeId]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('fa-IR');
  if (/فر|میکسر|همزن\s*برقی|خمیرگیر|دستگاه|تجهیزات|oven|mixer|equipment/.test(text)) {
    return 'equipment';
  }
  if (/جعبه|کپسول|ظرف|زیرکیکی|کیسه|سلفون|کاغذ\s*روغنی|بسته.?بندی|packaging|box/.test(text)) {
    return 'packaging';
  }
  if (/تزئین|تزیین|دکور|تاپر|ترافل|اسپرینکل|شمع\s*کیک|اکلیل\s*خوراکی|decoration|sprinkle/.test(text)) {
    return 'decoration';
  }
  if (/قالب|وردنه|ماسوره|قیف|لیسک|کاتر|پالت|ترازو|دماسنج|فرچه|ابزار|spatula|mold|piping|tool/.test(text)) {
    return 'tools';
  }
  if (/مواد\s*اولیه|آرد|شکر|کاکائو|شکلات|وانیل|خامه|ژلاتین|پودر|بکینگ|رنگ\s*خوراکی|اسانس|مغز|روغن|کره|تخم\s*مرغ|نشاسته|ingredient|cocoa|flour|chocolate|sugar/.test(text)) {
    return 'ingredients';
  }
  return 'generic';
}
