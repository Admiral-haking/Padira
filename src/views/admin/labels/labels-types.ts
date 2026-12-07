import type { BarcodeSymbology } from '@/lib/barcode';
import type { LabelSellerCode, LabelVariantRow } from '@/services/labels/labelCatalogService';
import type { LabelSenderInfo, OrderLabelRow } from '@/services/labels/orderLabelService';
import type { LabelTheme } from './label-themes';

export type { LabelSellerCode, LabelVariantRow, LabelSenderInfo, OrderLabelRow, LabelTheme };

export type LabelSearchResponse = {
  items: LabelVariantRow[];
  /** Number of products, because the picker paginates whole product groups. */
  total: number;
  /** Number of matching variants before product grouping. */
  variantTotal: number;
  page: number;
  limit: number;
};

export type LabelLookupResponse = { item: LabelVariantRow | null; code: string };

/** One row of the print queue: a variant plus how many copies to print. */
export type LabelQueueItem = {
  item: LabelVariantRow;
  copies: number;
};

/**
 * Physical page geometry, in millimetres. `roll` prints one page per label row
 * (what dedicated label printers expect); `sheet` tiles labels onto a fixed
 * page such as A4 sticker paper.
 */
export type LabelLayout = {
  mode: 'roll' | 'sheet';
  widthMm: number;
  heightMm: number;
  columns: number;
  rows: number;
  gapXMm: number;
  gapYMm: number;
  marginXMm: number;
  marginYMm: number;
  pageWidthMm?: number;
  pageHeightMm?: number;
};

export type LabelPreset = {
  id: string;
  title: string;
  hint: string;
  layout: LabelLayout;
};

/** Which stored code the barcode should encode. */
export type LabelCodeSource = 'barcode' | 'sku' | 'digikala' | 'snapp' | 'basalaam';

export type LabelFieldKey =
  | 'logo'
  | 'storeName'
  | 'brand'
  | 'title'
  | 'attributes'
  | 'barcode'
  | 'sku'
  | 'codeText'
  | 'price'
  | 'sellerCodes'
  | 'stock'
  | 'date';

/**
 * A separately placeable block in the product-label editor. Every element is a
 * toggleable field, so the simple and free compositions expose the same blocks.
 */
export type LabelElementKey = LabelFieldKey;

/**
 * Coordinates are percentages of the printable label area.  Percentage based
 * coordinates keep a saved design usable when the operator changes stock from
 * (for example) 50×30 to 100×50 mm.
 */
export type LabelElementLayout = {
  /** Distance from the right edge. */
  x: number;
  /** Distance from the top edge. */
  y: number;
  width: number;
  height: number;
  fontScale: number;
  visible: boolean;
  zIndex: number;
  align: 'right' | 'center' | 'left';
};

export type LabelSettings = {
  presetId: string;
  layout: LabelLayout;
  symbology: BarcodeSymbology;
  codeSource: LabelCodeSource;
  fields: Record<LabelFieldKey, boolean>;
  storeName: string;
  /** Store logo media id, resolved from site settings on load. */
  logoMediaId?: string;
  /** Visual design applied over the shared label DOM. */
  theme: LabelTheme;
  /** Multiplies every font size on the label, for dense or sparse designs. */
  fontScale: number;
  barcodeHeightMm: number;
  showBorder: boolean;
  /** Cut guides help when trimming A4 sticker sheets by hand. */
  showCutGuides: boolean;
  priceMode: 'final' | 'base';
  /** Enables independent position/size controls for every printed block. */
  freeLayout: boolean;
  elementLayouts: Record<LabelElementKey, LabelElementLayout>;
};

/** One order in the parcel-label queue. */
export type OrderQueueItem = {
  order: OrderLabelRow;
  copies: number;
};

export type OrderLabelFieldKey =
  | 'logo'
  | 'sender'
  | 'recipientPhone'
  | 'postalCode'
  | 'orderDate'
  | 'items'
  | 'itemSku'
  | 'itemPrice'
  | 'totals'
  | 'codBanner'
  | 'barcode'
  | 'weight';

export type OrderLabelSettings = {
  presetId: string;
  layout: LabelLayout;
  fields: Record<OrderLabelFieldKey, boolean>;
  /** Rows printed before the list is truncated with a "و N قلم دیگر" note. */
  maxItems: number;
  fontScale: number;
  barcodeHeightMm: number;
  showBorder: boolean;
  accentColor: string;
  footerNote: string;
};

export type OrderLabelSearchResponse = {
  items: OrderLabelRow[];
  total: number;
  page: number;
  limit: number;
  sender: LabelSenderInfo;
};
