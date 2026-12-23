# EXPIM analytics: from dashboard to purchase lot

[Three C4 views](architecture.puml) describe the design in [PLAN.md](../../PLAN.md), not a deployment. The L1 context shows who uses EXPIM and where seller data will come from. Only production calls Ozon and Wildberries. L2 shows the local prototype: the browser calls one backend, not the database or a seller API. PostgreSQL runs under Compose; the application processes run locally. No credentials, scheduler, broker, authentication or public endpoint are needed for the demo.

## Follow a sale through L3

1. The dashboard submits a listing, business date, quantity, unit price and optional fees. The routes validate the request; the operations service resolves the listing to a canonical product. Seeded sales use the same accounting rules.
2. In one transaction the service locks the product, records the sale and its fees, and asks the FIFO engine to replay the product's full history. It replaces that product's allocations and commits. If stock would go negative on any date, even after the entered date, it rolls back and returns HTTP 409 with the product and failing date.
3. After commit the UI reloads the report and operation lists using the current filters. A manager can drill from a platform or product total to a sale, its fee lines and the exact lots consumed. See the [ERDs and worked example](../erd/README.md).

A modular monolith keeps the stock check and the financial write in one transaction. Procurement and warehouse modules can submit commands using the same product IDs; finance and automation modules can read reports or, later, subscribe to committed events. Neither the UI nor future adapters should calculate FIFO or write another module's tables.

## Production update path (design only)

Schedule a separate adapter for each marketplace, scoped by seller account and source stream. Page through results with bounded retries; advance the cursor only after successful processing. Persist raw revisions before normalization, and route unknown listing IDs to mapping review instead of guessing the product.

Read overlapping date windows and support targeted backfills for older corrections. Match revisions by stable source identity, ignore duplicates, then reconcile changed rows. Lock and replay affected products (both in stable ID order if the product changed). Rebuild affected financial periods and invalidate later inventory checkpoints before publishing revised figures. Record the revision and sync run behind the change; reconcile counts and amounts against seller statements and alert on missing pages, stale streams or unexplained differences.
