# Responsive, accessibility and performance verification

## Contracts

- The document root is Persian RTL; SKU, barcode, phone, URL and numeric identifiers use isolated LTR presentation where needed.
- Storefront controls use visible `focus-visible` outlines and a minimum 44px interactive target.
- Product availability is expressed with text and semantic labels, not color alone.
- Product images preserve aspect ratio, use explicit `sizes`, and lazy-load below-the-fold content.
- Reduced-motion users do not receive carousel/transition animation.

## Measured verification

The production audit was run three times for `/`, `/store`, and `/search`. All runs returned HTTP 200, health returned 200, and compressed HTML was present. Results are network-dependent; the report records repeated observations rather than claiming a Lighthouse score. Current observed TTFB medians were approximately 0.69s, 0.69s, and 0.46s for the three Ghalb routes.

## Limitations

Browser accessibility-tree inspection covered the live storefront and read-only navigation. No production checkout, payment, order creation, or inventory mutation was executed. Lighthouse, a real screen reader, and a full device lab were not run; those results remain unknown. Viewport contract tests and CSS breakpoints cover the supported responsive behavior, while pixel-perfect device screenshots require a dedicated browser viewport runner.
