'use client';

export type MarketplaceService = 'dgk' | 'snp' | 'bsl';
export type BoothOptions = Record<MarketplaceService, string[]>;
export type VendorTargets = Partial<Record<MarketplaceService, string[]>>;

type BulkVendorTargetsSelectorProps = {
  options: BoothOptions;
  selected: VendorTargets;
  busy: boolean;
  onChange: (service: MarketplaceService, vendors: string[]) => void;
};

/**
 * Compatibility boundary for presets created before Padira became site-only.
 * Marketplace vendor targeting is intentionally not rendered or accepted by
 * the active bulk editor.
 */
export function BulkVendorTargetsSelector(_props: BulkVendorTargetsSelectorProps) {
  return null;
}
