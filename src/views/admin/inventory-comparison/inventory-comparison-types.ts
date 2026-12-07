export type ServiceName = 'digikala' | 'snapp' | 'basalaam';
export type InventorySyncStatus = 'mismatch' | 'synced' | 'unlinked' | 'partial';
export type InventoryRiskLevel = 'critical' | 'warning' | 'ok';
export type InventoryDiscrepancyClassification =
  | 'none'
  | 'real'
  | 'timing'
  | 'reservation'
  | 'sync_failure'
  | 'data_error'
  | 'manual_review';

export type ServiceStock = {
  id: string;
  vendorId: string;
  quantity: number;
  warehouseStock?: number;
  onTheWayStock?: number;
  sellerReservation?: number;
  digikalaReservation?: number;
  activeOrderReservation?: number;
  activeOrderCount?: number;
  displayName: string;
  updatedAt?: string;
};

export type InventoryComparisonItem = {
  variantId: string;
  productId: string;
  title: string;
  slug: string;
  sku?: string;
  barcode?: string;
  imageId?: string;
  /** Exact site sellable amount = موجودی اصلی − مجموع رزروها. */
  siteStock: number;
  /** Whole-unit conservative target sent to integer-only marketplaces. */
  marketplaceStock: number;
  siteAvailable: number;
  /** موجودی اصلی before reservations are taken out. */
  siteBaseQuantity: number;
  /** Derived sellable amount according to base − reservations. */
  siteExpectedAvailable: number;
  siteReservations: { site: number; digikala: number; snapp: number; basalaam: number };
  siteReservedTotal: number;
  siteAvailableDelta: number;
  siteQuantityMismatch: boolean;
  overReservedBy: number;
  fullyReserved: boolean;
  /** True only for over-reservation or a stored/derived sellable mismatch. */
  availabilityIssue: boolean;
  discrepancyClassification?: InventoryDiscrepancyClassification;
  inventoryRiskScore?: number;
  inventoryRiskLevel?: InventoryRiskLevel;
  inventoryRiskReasons?: string[];
  inventoryVersion?: number;
  lastStockChangeAt?: string;
  lastStockChangeReason?: string;
  hasMismatch: boolean;
  syncStatus: InventorySyncStatus;
  serviceCount: number;
  linkedServiceCount: number;
  missingServices: ServiceName[];
  services: Record<ServiceName, ServiceStock[]>;
};

export type InventoryComparisonResponse = {
  data: InventoryComparisonItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    total: number;
    mismatch: number;
    availabilityIssue?: number;
    fullyReserved?: number;
    overReserved?: number;
    quantityMismatch?: number;
    criticalRisk?: number;
    warningRisk?: number;
    linked: number;
    unlinked: number;
    partial?: number;
    digikalaMismatch?: number;
    snappMismatch?: number;
    basalaamMismatch?: number;
    digikalaLinked?: number;
    snappLinked?: number;
    basalaamLinked?: number;
  };
};

export type InventorySyncItemResult = {
  variantId: string;
  barcode: string;
  status: 'success' | 'partial' | 'failed' | 'skipped';
  attempted: number;
  succeeded: number;
  failed: number;
  errors: string[];
};

export type InventorySyncResponse = {
  ok: boolean;
  requested: number;
  accepted: number;
  processed: number;
  truncated: boolean;
  synced: number;
  partial: number;
  failed: number;
  skipped: number;
  serviceRequests: number;
  serviceSucceeded: number;
  serviceFailed: number;
  errors: string[];
  results: InventorySyncItemResult[];
  message?: string;
  error?: string;
};

export type InventorySyncReport = InventorySyncResponse & {
  severity: 'success' | 'warning' | 'error';
  createdAt: Date;
};

export type PaletteColorKey = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';
