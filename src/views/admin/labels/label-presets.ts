import type {
  LabelCodeSource,
  LabelElementKey,
  LabelElementLayout,
  LabelFieldKey,
  LabelPreset,
  LabelSettings,
  OrderLabelFieldKey,
  OrderLabelSettings,
} from './labels-types';

function roll(
  id: string,
  title: string,
  hint: string,
  widthMm: number,
  heightMm: number,
  columns = 1,
): LabelPreset {
  return {
    id,
    title,
    hint,
    layout: {
      mode: 'roll',
      widthMm,
      heightMm,
      columns,
      rows: 1,
      gapXMm: columns > 1 ? 2 : 0,
      gapYMm: 0,
      marginXMm: 1,
      marginYMm: 1,
    },
  };
}

/**
 * Sizes chosen to cover what Iranian shops actually run: thermal roll printers
 * (Zebra/TSC/Argox/Godex/Xprinter and the 100×150 courier labels) plus the two
 * A4 sticker sheets sold everywhere. Anything else goes through «سفارشی».
 */
export const LABEL_PRESETS: LabelPreset[] = [
  roll('50x30', 'رول ۵۰×۳۰ میلی‌متر', 'رایج‌ترین لیبل قفسه و کالا', 50, 30),
  roll('60x40', 'رول ۶۰×۴۰ میلی‌متر', 'جا برای عنوان بلند و قیمت', 60, 40),
  roll('40x30', 'رول ۴۰×۳۰ میلی‌متر', 'لیبل کوچک کالا', 40, 30),
  roll('38x25', 'رول ۳۸×۲۵ میلی‌متر', 'لیبل ریز؛ فقط بارکد و کد', 38, 25),
  roll('30x20', 'رول ۳۰×۲۰ میلی‌متر', 'کوچک‌ترین حالت خوانا', 30, 20),
  roll('50x30x2', 'رول دوردیفه ۵۰×۳۰', 'پرینترهای دو ردیفه (۲ لیبل در عرض)', 50, 30, 2),
  roll('70x50', 'رول ۷۰×۵۰ میلی‌متر', 'لیبل بزرگ با همه اطلاعات', 70, 50),
  roll('100x50', 'رول ۱۰۰×۵۰ میلی‌متر', 'لیبل کارتن و بسته', 100, 50),
  roll('100x150', 'رول ۱۰۰×۱۵۰ میلی‌متر', 'اندازهٔ بارنامه و ارسال', 100, 150),
  {
    id: 'a4-3x8',
    title: 'برگه A4 — ۲۴ تایی (۷۰×۳۷)',
    hint: 'برچسب لیزری استاندارد، ۳ ستون × ۸ ردیف',
    layout: {
      mode: 'sheet',
      widthMm: 70,
      heightMm: 37,
      columns: 3,
      rows: 8,
      gapXMm: 0,
      gapYMm: 0,
      marginXMm: 0,
      marginYMm: 0.5,
      pageWidthMm: 210,
      pageHeightMm: 297,
    },
  },
  {
    id: 'a4-2x7',
    title: 'برگه A4 — ۱۴ تایی (۱۰۵×۴۲)',
    hint: 'برچسب لیزری بزرگ، ۲ ستون × ۷ ردیف',
    layout: {
      mode: 'sheet',
      widthMm: 105,
      heightMm: 42,
      columns: 2,
      rows: 7,
      gapXMm: 0,
      gapYMm: 0,
      marginXMm: 0,
      marginYMm: 1.5,
      pageWidthMm: 210,
      pageHeightMm: 297,
    },
  },
  {
    id: 'a4-4x10',
    title: 'برگه A4 — ۴۰ تایی (۴۸×۲۵)',
    hint: 'برچسب ریز لیزری، ۴ ستون × ۱۰ ردیف',
    layout: {
      mode: 'sheet',
      widthMm: 48,
      heightMm: 25,
      columns: 4,
      rows: 10,
      gapXMm: 2,
      gapYMm: 2,
      marginXMm: 4,
      marginYMm: 12,
      pageWidthMm: 210,
      pageHeightMm: 297,
    },
  },
];

export const CUSTOM_PRESET_ID = 'custom';

export const CODE_SOURCE_LABELS: Record<LabelCodeSource, string> = {
  barcode: 'بارکد سایت',
  sku: 'کد SKU',
  digikala: 'کد فروشندگی دیجی‌کالا',
  snapp: 'کد فروشندگی اسنپ‌شاپ',
  basalaam: 'کد فروشندگی باسلام',
};

export const FIELD_LABELS: Record<LabelFieldKey, string> = {
  logo: 'لوگوی فروشگاه',
  storeName: 'نام فروشگاه',
  brand: 'برند',
  title: 'عنوان کالا',
  attributes: 'ویژگی‌ها (رنگ، سایز، …)',
  barcode: 'بارکد',
  sku: 'کد SKU',
  codeText: 'شمارهٔ زیر بارکد',
  price: 'قیمت',
  sellerCodes: 'کدهای فروشندگی',
  stock: 'موجودی',
  date: 'تاریخ چاپ',
};

export const LABEL_ELEMENT_LABELS: Record<LabelElementKey, string> = {
  ...FIELD_LABELS,
  barcode: 'خود بارکد',
};

/**
 * A compact but complete starting composition for the free label editor.
 * Measurements are percentages of the label, not a particular printer size.
 */
export const DEFAULT_LABEL_ELEMENT_LAYOUTS: Record<LabelElementKey, LabelElementLayout> = {
  logo: {
    x: 74,
    y: 2,
    width: 24,
    height: 11,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'center',
  },
  storeName: {
    x: 2,
    y: 2,
    width: 70,
    height: 5,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  brand: {
    x: 2,
    y: 7,
    width: 70,
    height: 5,
    fontScale: 0.9,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  title: {
    x: 2,
    y: 13,
    width: 96,
    height: 14,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  attributes: {
    x: 2,
    y: 28,
    width: 96,
    height: 6,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  barcode: {
    x: 4,
    y: 36,
    width: 92,
    height: 27,
    fontScale: 1,
    visible: true,
    zIndex: 1,
    align: 'center',
  },
  codeText: {
    x: 2,
    y: 64,
    width: 96,
    height: 5,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'center',
  },
  sku: {
    x: 2,
    y: 71,
    width: 47,
    height: 5,
    fontScale: 0.9,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  stock: {
    x: 51,
    y: 71,
    width: 47,
    height: 5,
    fontScale: 0.9,
    visible: true,
    zIndex: 2,
    align: 'left',
  },
  date: {
    x: 2,
    y: 76,
    width: 96,
    height: 4,
    fontScale: 0.8,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
  price: {
    x: 2,
    y: 82,
    width: 96,
    height: 11,
    fontScale: 1,
    visible: true,
    zIndex: 2,
    align: 'center',
  },
  sellerCodes: {
    x: 2,
    y: 94,
    width: 96,
    height: 5,
    fontScale: 0.8,
    visible: true,
    zIndex: 2,
    align: 'right',
  },
};

export function defaultLabelElementLayouts(): Record<LabelElementKey, LabelElementLayout> {
  return Object.fromEntries(
    Object.entries(DEFAULT_LABEL_ELEMENT_LAYOUTS).map(([key, value]) => [key, { ...value }]),
  ) as Record<LabelElementKey, LabelElementLayout>;
}

/** Courier-label stock. 100×150 is what every Iranian carrier accepts. */
export const ORDER_LABEL_PRESETS: LabelPreset[] = [
  roll('order-100x150', 'رول ۱۰۰×۱۵۰ میلی‌متر', 'اندازهٔ استاندارد بارنامه', 100, 150),
  roll('order-100x100', 'رول ۱۰۰×۱۰۰ میلی‌متر', 'مربعی، برای سفارش‌های کم‌قلم', 100, 100),
  roll('order-100x200', 'رول ۱۰۰×۲۰۰ میلی‌متر', 'بلند، جا برای اقلام زیاد', 100, 200),
  {
    id: 'order-a5',
    title: 'برگه A5 (۱۴۸×۲۱۰)',
    hint: 'چاپ روی نصف A4 با پرینتر معمولی',
    layout: {
      mode: 'sheet',
      widthMm: 148,
      heightMm: 210,
      columns: 1,
      rows: 1,
      gapXMm: 0,
      gapYMm: 0,
      marginXMm: 0,
      marginYMm: 0,
      pageWidthMm: 148,
      pageHeightMm: 210,
    },
  },
  {
    id: 'order-a4-2',
    title: 'برگه A4 — ۲ لیبل',
    hint: 'دو بارنامه در هر برگهٔ A4',
    layout: {
      mode: 'sheet',
      widthMm: 200,
      heightMm: 141,
      columns: 1,
      rows: 2,
      gapXMm: 0,
      gapYMm: 6,
      marginXMm: 5,
      marginYMm: 4.5,
      pageWidthMm: 210,
      pageHeightMm: 297,
    },
  },
];

export const ORDER_FIELD_LABELS: Record<OrderLabelFieldKey, string> = {
  logo: 'لوگوی فروشگاه',
  sender: 'مشخصات فرستنده',
  recipientPhone: 'تلفن گیرنده',
  postalCode: 'کد پستی',
  orderDate: 'تاریخ سفارش',
  items: 'جدول اقلام',
  itemSku: 'کد SKU اقلام',
  itemPrice: 'مبلغ هر قلم',
  totals: 'جمع مبالغ',
  codBanner: 'نوار «پرداخت در محل»',
  barcode: 'بارکد سفارش/رهگیری',
  weight: 'وزن تقریبی',
};

export const DEFAULT_ORDER_LABEL_SETTINGS: OrderLabelSettings = {
  presetId: 'order-100x150',
  // Copied (not referenced) so a default can never be mutated through a preset.
  layout: { ...ORDER_LABEL_PRESETS[0].layout },
  fields: {
    logo: true,
    sender: true,
    recipientPhone: true,
    postalCode: true,
    orderDate: true,
    items: true,
    itemSku: false,
    itemPrice: true,
    totals: true,
    codBanner: true,
    barcode: true,
    weight: true,
  },
  maxItems: 8,
  fontScale: 1,
  barcodeHeightMm: 14,
  showBorder: true,
  accentColor: '#C2410C',
  footerNote: 'از خرید شما سپاسگزاریم.',
};

export const ORDER_SETTINGS_STORAGE_KEY = 'admin.labels.order-settings.v1';

export const DEFAULT_LABEL_SETTINGS: LabelSettings = {
  presetId: '50x30',
  // Copied (not referenced) so a default can never be mutated through a preset.
  layout: { ...LABEL_PRESETS[0].layout },
  symbology: 'auto',
  codeSource: 'barcode',
  theme: 'classic',
  fields: {
    logo: false,
    storeName: true,
    brand: true,
    title: true,
    attributes: true,
    barcode: true,
    sku: true,
    codeText: true,
    price: true,
    sellerCodes: false,
    stock: false,
    date: false,
  },
  storeName: '',
  fontScale: 1,
  barcodeHeightMm: 10,
  showBorder: true,
  showCutGuides: false,
  priceMode: 'final',
  freeLayout: false,
  elementLayouts: defaultLabelElementLayouts(),
};

export const SETTINGS_STORAGE_KEY = 'admin.labels.settings.v1';
