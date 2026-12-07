export type StockReconciliationOptions = {
  /** Only an explicit operator command may turn an observation into a write. */
  apply?: boolean;
  /** Prevents an automatic caller from opting into a provider-side mutation. */
  explicitOperatorAction?: boolean;
};

/**
 * Automatic discrepancy sweeps are read-only. This boundary is intentionally
 * tiny so worker code cannot accidentally repair a provider-side edit just by
 * calling the reconciliation service without an explicit operator flag.
 */
export function shouldApplyStockReconciliation(options: StockReconciliationOptions = {}): boolean {
  return options.apply === true && options.explicitOperatorAction === true;
}
