# WMS Architecture And Roadmap

Working architecture note for the warehouse management module currently embedded
in the ecommerce application.

## Health

- Status: integrated module, production-oriented but still evolving
- Current host app: Next.js 15 ecommerce monolith
- Current source of truth: MongoDB-backed catalog and inventory fields
- Migration direction: extract services gradually, not via rewrite

## Technology

- Next.js App Router
- TypeScript
- MongoDB
- Mongoose
- Three.js
- DeepSeek-compatible assistant integration
- Planned Redis / PostgreSQL / RabbitMQ or Kafka expansion

This WMS starts as an integrated module inside the existing Next.js 15 ecommerce app, then grows toward separately deployable services without forcing a risky rewrite.

## Current Integration Shape

- Admin UI: `/admin/wms`
- Receipt API: `POST /api/admin/wms/receipts`
- Live inventory API: `GET /api/admin/wms/inventory`
- 3D warehouse map API: `GET /api/admin/wms/map`
- Warehouse location designer API: `GET/POST /api/admin/wms/locations`, `PATCH/DELETE /api/admin/wms/locations/:id`
- Complete variant catalog API: `GET /api/admin/wms/variants`
- Full workflow API: `GET/POST /api/admin/wms/workflows`, `PATCH /api/admin/wms/workflows/:id`
- WMS capability dashboard API: `GET /api/admin/wms/dashboard`
- Location-level inventory API: `GET/POST /api/admin/wms/balances`
- DeepSeek WMS assistant API: `POST /api/admin/wms/assistant`
- Auth: existing shared JWT cookie and `products:read` / `products:write` permissions.
- Source of truth today: current `Product.variants.inventory.quantity` in MongoDB.
- Audit trail: append-only `wmsmovements` collection.
- Physical map source: `wmslocations` when configured, with a catalog-based fallback map for first rollout.

This gives the store an immediately usable WMS surface while preserving a clean boundary around `src/wms`.

## Target Microservice Map

- `catalog-service` (Node.js): product, category, barcode and QR metadata.
- `inventory-service` (Go): stock ledger, reservations, receipts, shipments, cycle counts.
- `movement-service` (Go): high-volume event ingestion and rollback-safe stock movements.
- `location-service` (Go): warehouse, zone, aisle, rack, bay, tier and bin hierarchy.
- `reporting-service` (Node.js): PDF, Excel, scheduled reports and dashboard projections.
- `sync-gateway` (Node.js): imports users/products/categories from the current ecommerce app and exports final sellable stock back to the storefront.
- `iot-ingestion-service` (Go): temperature and humidity readings from MQTT/HTTP devices.
- `notification-service` (Node.js): low stock, expiry, delayed shipment and sensor alerts.

## Data Stores

- PostgreSQL: future transactional WMS ledger, reservations, bins, batches and stock snapshots.
- MongoDB: current ecommerce catalog plus audit logs, error logs and flexible external integration payloads.
- Redis: hot inventory cache, scanner session state and short-lived dashboard metrics.
- RabbitMQ or Kafka: stock movement events, sync jobs, report jobs and notification events.

## API-First Contract

Expose an OpenAPI spec for:

- `POST /receipts`: receive stock by barcode or QR.
- `POST /shipments`: reserve and deduct stock for orders.
- `GET /inventory`: live stock by SKU, barcode, product or warehouse.
- `GET /map`: parameterized 3D warehouse map data with bins, dimensions, positions and fill rates.
- `GET/POST /locations`: list one-by-one physical locations or generate full aisle/rack/bay/tier structures from a compact layout form.
- `PATCH/DELETE /locations/{id}`: edit or remove physical bin locations used by the 3D map and bin-level balances.
- `GET /variants`: full variant catalog with high-quality images, advanced filters, stock status and edit links.
- `GET/POST /workflows`: operational workflow records for receiving, QC, put-away, cross-dock, transfer, allocation, wave planning, picking, packing, shipping, cycle count, blocked stock, master data, serial/lot tracking, labor, slotting, automation, yard/dock, VAS, replenishment, predictive analytics, multi-warehouse, IoT, reporting and voice picking.
- `PATCH /workflows/{id}`: transition each workflow through draft, open, planned, in-progress, blocked, completed or cancelled.
- `GET /dashboard`: operational capability matrix and inventory status KPIs.
- `GET/POST /balances`: bin-level stock with lot, serial, owner, QC/blocked/damaged/in-transit states and reserved quantity.
- `POST /assistant`: DeepSeek-powered Persian operator assistant for listing, creating, updating and deleting WMS workflows, bin-level stock records and physical warehouse locations through the same permission boundary as the admin panel.
- `GET /movements`: audit trail and rollback candidates.
- `POST /sync/import`: import users, products and categories from the existing site.
- `GET /sync/export-stock`: stock widget/API for product pages.

## Visual And Accessibility Layer

- Use parameterized Three.js modeling first. It is faster, cheaper and easier to keep connected to live operational data than photogrammetry.
- Store the physical hierarchy as Warehouse > Zone > Aisle > Rack > Bay > Tier > Bin.
- Let admins generate accurate halls, aisles, racks, bays and tiers from the location designer, then fine-tune individual bins by API or assistant command.
- Store stock at bin level with lot, serial, owner and status dimensions so FIFO/FEFO, 3PL ownership, QC hold and blocked/damaged stock can be operated without changing the catalog model.
- Use the operations board to move workflows from open to in-progress to completed, giving each big capability an auditable execution trail instead of a static checklist.
- Use the WMS AI assistant for natural-language warehouse operations, especially quick creation of receiving tasks, blocked-stock notes, bin quantity corrections, variant searches and status changes.
- Render bins as interactive meshes whose color represents fill rate:
  - gray: empty or unknown
  - green: healthy
  - amber: approaching capacity
  - red: over 85 percent full
- Keep photogrammetry as a later digital-twin option for virtual tours or exact physical verification.
- Design operator screens for high contrast, large click targets, keyboard navigation and scanner-first usage.
- Add voice picking only after pick/pack workflows are stable, because voice flows depend on accurate task states.

## Hybrid Site Integration

1. Run the WMS UI at `/admin/wms` now. Later, move it to `wms.example.com` with the same JWT issuer or SSO provider.
2. Keep the ecommerce app as the customer-facing stock consumer.
3. Introduce `sync-gateway` as the anti-corruption layer:
   - Pull users, products, categories and variants from the existing app.
   - Map ecommerce variant IDs to WMS SKU/barcode IDs.
   - Push final sellable quantity back to the ecommerce app through `/api/store/products` or a dedicated stock endpoint.
4. Keep writes one-way during migration: operators update stock in WMS, storefront reads stock from WMS projections.

## Docker Compose Sketch

```yaml
services:
  web:
    build: .
    env_file: .env
    depends_on: [mongo, redis, rabbitmq]
  mongo:
    image: mongo:7
  postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: wms
      POSTGRES_USER: wms
      POSTGRES_PASSWORD: wms
  redis:
    image: redis:7-alpine
  rabbitmq:
    image: rabbitmq:3-management
```

## Kubernetes Shape

- One Deployment per service.
- One HorizontalPodAutoscaler for `inventory-service`, `sync-gateway` and `reporting-service`.
- One Ingress route for the admin UI and API gateway.
- ConfigMaps for non-secret settings.
- Secrets for JWT, database URLs and broker credentials.
- CronJobs for scheduled inventory reports, expiry checks and marketplace reconciliation.

## Roadmap

1. Phase 0: Stabilize the integrated module
   - Add receipt, live inventory and movement list pages.
   - Add location hierarchy and parameterized 3D warehouse map.
   - Add complete variant catalog with advanced search, filters, image quality checks and edit workflow links.
   - Add tests around stock movements and duplicate idempotency keys.
   - Add barcode/QR printing from product variants.

2. Phase 1: Operational workflows
   - Add outbound shipment, adjustment, rollback and cycle count.
   - Add put-away, bin transfers, blocked inventory and QC hold states.
   - Add role-tuned scanner screens for admin, warehouse keeper and operator.
   - Add low-stock and expiry alerts.
   - Expand each workflow type into dedicated UI screens once operational data is captured through the shared workflow API.

3. Phase 2: Sync gateway
   - Add import jobs for existing users/products/categories.
   - Add stock export endpoint for product pages.
   - Add Redis caching for high-traffic stock reads.

4. Phase 3: Service extraction
   - Move the ledger to PostgreSQL.
   - Extract `inventory-service` in Go.
   - Emit movement events through RabbitMQ/Kafka.
   - Keep Next.js as the admin frontend and gateway consumer.

5. Phase 4: Advanced WMS
   - Add IoT temperature/humidity ingestion.
   - Add PDF/Excel report scheduling.
   - Add mobile Flutter scanner using the same API contract.
   - Add warehouse zones, bins, batch/expiry and reservation rules.
   - Add slotting optimization, wave planning, labor metrics and heatmap overlays.
   - Add guarded assistant confirmations for high-risk destructive operations once audit and rollback screens are complete.
