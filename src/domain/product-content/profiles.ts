export type ProductContentProfile =
  | 'footwear'
  | 'clothing'
  | 'digital'
  | 'beauty_food'
  | 'home_kitchen'
  | 'generic';

export type ProductContentProfileRules = {
  requiredSections: Array<'description' | 'usage' | 'careInstructions' | 'warnings'>;
  bannedClaims: RegExp[];
};

const profileRules: Record<ProductContentProfile, ProductContentProfileRules> = {
  footwear: {
    requiredSections: ['description', 'usage', 'careInstructions', 'warnings'],
    bannedClaims: [/درمان/, /طبی/, /ضد\s*آب/, /چرم\s*طبیعی/, /بهترین/],
  },
  clothing: {
    requiredSections: ['description', 'usage', 'careInstructions'],
    bannedClaims: [/درمان/, /ضد\s*آب/, /ضمانت\s*قطعی/, /بهترین/],
  },
  digital: {
    requiredSections: ['description', 'usage', 'warnings'],
    bannedClaims: [/سازگار\s*با\s*همه/, /بهترین/, /تضمین\s*قطعی/, /درمان/],
  },
  beauty_food: {
    requiredSections: ['description', 'usage', 'careInstructions', 'warnings'],
    bannedClaims: [/درمان/, /پیشگیری/, /قطعی/, /معجزه/, /بهترین/],
  },
  home_kitchen: {
    requiredSections: ['description', 'usage', 'careInstructions'],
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
  if (/کفش|پاپوش|shoe|sneaker|بوت|صندل/.test(text)) return 'footwear';
  if (/پوشاک|لباس|شال|روسری|مانتو|clothing|apparel/.test(text)) return 'clothing';
  if (/دیجیتال|موبایل|لپ\s*تاپ|کامپیوتر|برقی|الکترونیک|گوشی|digital|laptop/.test(text)) {
    return 'digital';
  }
  if (/آرایشی|بهداشتی|خوراکی|غذا|مکمل|beauty|food/.test(text)) return 'beauty_food';
  if (/خانه|آشپزخانه|لوازم منزل|home|kitchen/.test(text)) return 'home_kitchen';
  return 'generic';
}
