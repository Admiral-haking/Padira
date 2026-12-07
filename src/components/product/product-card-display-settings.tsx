'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS } from './card.shared';

const ProductCardDisplaySettingsContext = createContext(
  DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS,
);

/**
 * Storefront-scoped display controls for the shared product card.
 *
 * This deliberately governs presentation only: turning the switch off never
 * mutates Digikala links, inventory, pricing, or marketplace synchronisation.
 */
export function ProductCardDisplaySettingsProvider({
  children,
  showDigikalaOffer,
}: {
  children: ReactNode;
  showDigikalaOffer: boolean;
}) {
  return (
    <ProductCardDisplaySettingsContext.Provider value={showDigikalaOffer}>
      {children}
    </ProductCardDisplaySettingsContext.Provider>
  );
}

export function useProductCardDisplaySettings() {
  return useContext(ProductCardDisplaySettingsContext);
}
