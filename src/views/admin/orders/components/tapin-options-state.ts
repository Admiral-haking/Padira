export function shouldLoadShopSpecificOptions(
  selectedShopId: string,
  loadedShopId: string | null,
  hasInitialOptions: boolean,
) {
  const selected = selectedShopId.trim();
  return hasInitialOptions && selected.length > 0 && selected !== loadedShopId?.trim();
}
