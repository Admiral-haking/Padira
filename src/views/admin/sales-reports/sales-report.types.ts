export type RangePreset = 'all' | 'today' | '7d' | '30d' | '90d' | '365d';
export type ReportMode = 'all' | 'sold' | 'no_sale' | 'low' | 'stockout' | 'reorder';

export interface SalesReportItem {
  productId: string;
  variantId: string;
  title: string;
  slug: string;
  brand: string;
  productStatus: string;
  variantSummary: string;
  sku: string;
  barcode: string;
  active: boolean;
  imageUrl: string;
  units: number;
  revenue: number;
  orders: number;
  averageUnitRevenue: number;
  discount: number;
  firstSoldAt?: string;
  lastSoldAt?: string;
  stock: number;
  baseStock: number;
  reserved: number;
  lowStockThreshold: number;
  dailySalesRate: number;
  forecast30d: number;
  daysOfCover: number | null;
  reorderPoint: number;
  recommendedReorderQuantity: number;
  stockPlanStatus: 'critical' | 'reorder' | 'watch' | 'ok';
  trackingUnit: string;
  price: number;
  costPrice: number;
  grossProfit: number;
  grossMarginPercent: number | null;
  marginStatus: 'missing_cost' | 'loss' | 'low_margin' | 'healthy';
  priceModel: string;
  platformBreakdown: Array<{
    platform: 'site' | 'digikala' | 'snapp' | 'basalaam';
    platformLabel: string;
    vendorId: string;
    vendorLabel: string;
    units: number;
    revenue: number;
    orders: number;
    lastSoldAt?: string;
  }>;
  salesStatus: 'sold' | 'no_sale';
}

export interface SalesReportResponse {
  range: {
    preset: RangePreset;
    from?: string;
    to?: string;
    databaseFirstSaleAt?: string;
    databaseLastSaleAt?: string;
  };
  summary: {
    totalVariants: number;
    soldVariants: number;
    noSaleVariants: number;
    lowSaleVariants: number;
    outOfStockSoldVariants: number;
    reorderVariants: number;
    criticalReorderVariants: number;
    totalRecommendedReorderQuantity: number;
    totalGrossProfit: number;
    missingCostVariants: number;
    lowMarginVariants: number;
    totalUnits: number;
    totalRevenue: number;
    totalOrders: number;
    averageRevenuePerSoldVariant: number;
    bestSeller?: SalesReportItem;
    highestRevenue?: SalesReportItem;
  };
  platformSummary: Array<{
    platform: 'site' | 'digikala' | 'snapp' | 'basalaam';
    platformLabel: string;
    vendorId: string;
    vendorLabel: string;
    units: number;
    revenue: number;
    orders: number;
  }>;
  items: SalesReportItem[];
  topByUnits: SalesReportItem[];
  topByRevenue: SalesReportItem[];
  noSale: SalesReportItem[];
}
