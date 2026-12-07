# Product and Inventory UX

The variants screen presents three different quantities explicitly:

- `موجودی اصلی`: the editable base quantity stored by the site.
- `رزرو`: active holds grouped by site and marketplace.
- `قابل‌فروش`: base quantity minus reservations, from the existing inventory state helper.

The status badge is derived from the sellable quantity and the persisted low-stock threshold. It never uses a marketplace row as the site's inventory truth. Editing is guarded by the active reservation total, and unchanged blur events do not issue a write or a marketplace push.

The UI change is presentation-only. Product identifiers, variant relationships, API payloads, authorization, transaction behavior, and synchronization services are unchanged.
