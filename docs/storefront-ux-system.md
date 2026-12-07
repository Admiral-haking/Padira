# Storefront UX system

The storefront uses local primitives in `src/components/storefront/storefront-primitives.tsx` for shell focus treatment, category navigation, pricing, availability, galleries, section headers and empty states. Padira keeps its own theme and content identity.

Product data, inventory, pricing, discounts, cart state, checkout, authentication, canonical URLs and structured data remain owned by the existing controllers and server routes. The presentation layer must not reconstruct variants or submit new payloads. Interactive controls have visible focus, a 44px minimum target where applicable, RTL-safe layout, and reduced-motion behavior.
