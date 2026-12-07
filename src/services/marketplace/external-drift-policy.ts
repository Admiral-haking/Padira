/**
 * External marketplace edits are evidence to reconcile. The normal pull may
 * queue a narrowly-scoped repair only after the provider read proves an
 * existing, unique mapping and an unchanged local reservation snapshot. The
 * explicit-action policy below remains the gate for ambiguous/manual repair
 * commands.
 */
export type ExternalMarketplaceDriftOptions = {
  apply?: boolean;
  explicitOperatorAction?: boolean;
};

export type AutomaticExternalStockEvidence = {
  mappingVerified: boolean;
  linkedBefore: boolean;
  reservationUnchanged: boolean;
  previousCachedStock?: number;
  marketplaceSellerStock: number;
  expectedSellerStock: number;
  lastIntendedSellerStock?: number;
};

/**
 * A provider-side quantity is safe to repair automatically only when the
 * inbound read proves that this is an existing, uniquely linked listing and
 * the site's reservation state did not change in the same read. Without the
 * previous provider snapshot, a normal failed push could be mistaken for an
 * external edit and repeated blindly.
 */
export function shouldQueueAutomaticExternalStockRepair(
  evidence: AutomaticExternalStockEvidence,
): boolean {
  if (!evidence.mappingVerified || !evidence.linkedBefore || !evidence.reservationUnchanged) {
    return false;
  }
  if (evidence.previousCachedStock === undefined) return false;
  if (evidence.marketplaceSellerStock === evidence.expectedSellerStock) return false;
  if (evidence.marketplaceSellerStock === evidence.lastIntendedSellerStock) return false;
  return true;
}

export function shouldApplyExternalMarketplaceDrift(
  options: ExternalMarketplaceDriftOptions = {},
): boolean {
  return options.apply === true && options.explicitOperatorAction === true;
}
