# AI Integration Change History

## 1.0.0-foundation — 2026-10-12

- Added the protected `/api/integrations/ai/v1/` read-only surface.
- Added scoped machine authentication, rate limiting, emergency disable, request IDs and bounded cursors.
- Added explicit serializers for products, categories, inventory, orders and marketplace mappings.
- Added the Persian RTL integration status page without exposing secrets.
- Added integration authorization and pagination tests.
- Event delivery remains disabled until a transactional outbox is connected to all relevant write paths.

This release does not authorize AI writes to commerce data and does not claim complete change capture or production deployment.
