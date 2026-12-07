export type DigikalaTransferExecutionMode = 'direct' | 'fast-lane';

export function resolveDigikalaTransferExecutionMode(
  value: unknown,
): DigikalaTransferExecutionMode {
  return value === 'direct' ? 'direct' : 'fast-lane';
}
