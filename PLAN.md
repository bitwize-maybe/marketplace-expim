# EXPIM marketplace analytics: implementation plan

Deliver a runnable local prototype for [TASK.md](TASK.md) in 60 minutes. The primary demo is a manager opening a seeded December report, tracing a profit figure to its sales, fees and purchase lots, then entering a receipt or sale and seeing the report update.

## 1. Architecture and data model (minutes 0-15)

**Stack:** Python + FastAPI, with dependencies installed via `pip` in a virtual environment; React + TypeScript with Vite and `pnpm`; PostgreSQL as the only database. Use Docker Compose for local PostgreSQL, a Python PostgreSQL driver (psycopg), versioned SQL migrations and a deterministic seed. Keep application processes local for the demo. No real marketplace credentials, scheduler, broker, authentication or public deployment in the prototype.

### C4 level 1: system context

```mermaid
flowchart LR
    Manager["Person: owner / operations manager"]
    EXPIM["Software system: EXPIM analytics"]
    Ozon["External system: Ozon Seller API"]
    WB["External system: Wildberries Seller API"]
    Manager -->|Views results, traces calculations, enters operations| EXPIM
    EXPIM -.->|Fetches seller operations in production| Ozon
    EXPIM -.->|Fetches seller operations in production| WB
```

Dashed connections are planned only. The demo loads the supplied fixtures without network calls to either marketplace.

### C4 level 2: containers

```mermaid
flowchart LR
    Manager["Person: owner / operations manager"]
    subgraph EXPIM["EXPIM analytics"]
        Web["Container: React + TypeScript web UI"]
        API["Container: Python + FastAPI backend"]
        DB[("Container: PostgreSQL")]
    end
    Manager -->|Uses in browser| Web
    Web -->|Reads reports and posts operations over HTTP/JSON| API
    API -->|Transactions and report queries over SQL| DB
```

### C4 level 3: FastAPI backend components

```mermaid
flowchart LR
    Web["React UI"]
    DB[("PostgreSQL")]
    Sources["Fixture input / future marketplace APIs"]
    subgraph API["FastAPI backend"]
        Routes["Component: routes and validation"]
        Operations["Component: catalog and operation services"]
        FIFO["Component: FIFO allocation engine"]
        Reports["Component: report and drill-down queries"]
        Ingest["Component: seed loader / future ingestion adapters"]
    end
    Web --> Routes
    Routes --> Operations
    Routes --> Reports
    Sources --> Ingest
    Ingest --> Operations
    Operations -->|Replays SKU history| FIFO
    Operations -->|Writes operations and allocations atomically| DB
    Reports -->|Reads operations and allocations| DB
```

Use a modular monolith: one transactional database makes receipt, sale, expense and FIFO changes atomic. Keep accounting rules out of HTTP handlers, UI and marketplace adapters. Procurement and warehouse modules can add operations through the same services; finance and automation modules can consume report contracts or, later, committed domain events. They share canonical product IDs rather than copying catalog data or writing directly to another module's tables.

### ERD: prototype tables

```mermaid
erDiagram
    PRODUCT ||--o{ LISTING : maps_to
    MARKETPLACE ||--o{ LISTING : hosts
    PRODUCT ||--o{ RECEIPT_LOT : received_as
    LISTING ||--o{ SALE : sold_as
    SALE ||--o{ FINANCIAL_OPERATION : incurs
    SALE ||--|{ FIFO_ALLOCATION : consumes
    RECEIPT_LOT ||--o{ FIFO_ALLOCATION : supplies

    PRODUCT {
        bigint id PK
        text sku UK
        text name
    }
    MARKETPLACE {
        bigint id PK
        text code UK
    }
    LISTING {
        bigint id PK
        bigint product_id FK
        bigint marketplace_id FK
        text external_sku
    }
    RECEIPT_LOT {
        bigint id PK
        bigint product_id FK
        date effective_on
        integer quantity
        bigint unit_cost_kopecks
    }
    SALE {
        bigint id PK
        bigint listing_id FK
        date effective_on
        integer quantity
        bigint unit_price_kopecks
    }
    FINANCIAL_OPERATION {
        bigint id PK
        bigint sale_id FK
        text kind
        bigint amount_kopecks
    }
    FIFO_ALLOCATION {
        bigint sale_id PK, FK
        bigint lot_id PK, FK
        integer quantity
    }
```

- Unique listing key: `(marketplace_id, external_sku)` in the single-seller-account prototype. A sale references a listing; different Ozon and WB IDs resolve to the same canonical product and inventory pool. The UI offers seeded products and valid platform listings; catalog editing is out of scope.
- Quantities must be positive integers and amounts nonnegative. Store RUB in integer kopecks, with no floating-point arithmetic for money. The prototype records at most one expense per sale and category (`commission`, `logistics`, `advertising`). Derive sales revenue from quantity and unit price rather than recording it twice. Expenses inherit their sale's date and platform in this demo.
- The allocation key is `(sale_id, lot_id)`. Only the FIFO service writes allocations. It must enforce matching canonical products, exact coverage per sale and no overconsumption per lot. Unit cost comes from the source receipt, so each cost can be traced to its lot. Index lots by `(product_id, effective_on, id)`, sales by `(listing_id, effective_on, id)` and allocation by `lot_id` for inventory queries.

### ERD: production extensions (design only)

```mermaid
erDiagram
    MARKETPLACE ||--o{ SELLER_ACCOUNT : authorizes
    SELLER_ACCOUNT ||--o{ LISTING : owns
    SELLER_ACCOUNT ||--o{ SYNC_RUN : tracks
    SELLER_ACCOUNT ||--o{ SOURCE_OPERATION : identifies
    SOURCE_OPERATION ||--|{ SOURCE_REVISION : versions
    SOURCE_OPERATION o|--o{ SALE : normalizes_to
    SOURCE_OPERATION o|--o{ FINANCIAL_OPERATION : normalizes_to
    SOURCE_OPERATION o|--o{ RETURN_LINE : normalizes_to
    SALE ||--o{ RETURN_LINE : reversed_by
    RETURN_LINE ||--|{ RETURN_ALLOCATION : traces
    FIFO_ALLOCATION ||--o{ RETURN_ALLOCATION : original_cost
    RETURN_ALLOCATION o|--o| RECEIPT_LOT : restocks_if_sellable
```

Migrate listing uniqueness to `(seller_account_id, external_sku)` when introducing accounts. Source operation uniqueness is `(seller_account_id, source_stream, external_operation_id)`. Keep revisions and sync evidence separately from normalized operations. Model returns as dated reversals linked to original sales: reverse the corresponding revenue and COGS at original allocation cost; add sellable units back as lots effective on the return date. Track unsellable units separately; reconcile actual refunds and fee adjustments instead of assuming fees reverse. Support separately dated expenses and expenses without a sale in production; leave those out of the MVP.

For a partial return, use the identified original lot if supplied. Otherwise allocate in the sale's original FIFO order, skipping units already returned. Require full coverage and never reverse more units from a sale-lot pair than it supplied.

In production, a backdated correction must preserve the published allocations until the revised history reconciles. Replay the affected sales, returns and subsequent consumption in business-date order, including lots created by sellable returns. Preserve explicit lot matches and reapply the partial-return rule for unidentified units. Publish the revised allocations, restock lots and reports together; if a return cannot be matched in full or stock would go negative, retain the previous figures and flag the correction for review.

### Calculation rules

1. **FIFO spans platforms.** For one canonical product, replay receipts and sales by `effective_on`, receipts before sales on the same day, then stable ID within each operation type. Each sale consumes the oldest available lots and can span several lots. Future receipts cannot fund earlier sales. Use one shared inventory pool; don't label remaining inventory as owned by Ozon or WB.
2. **Prototype writes are atomic.** Lock the product row before inserting or changing an operation. In the same transaction, replay that product's full history and replace its allocations. Roll back the operation and allocation changes if any sale would create negative stock; return HTTP 409 with product and failing date. Full replay keeps backdated inserts correct at demo scale. Any future correction that moves an operation between products must lock and replay both in stable product order.
3. **Filter reporting, not FIFO history.** Use an inclusive `from`/`to` range for sales KPIs and operation lists; use all receipts and sales through `to` for closing inventory, ignoring `from` for that snapshot. Include stock from earlier months. Use business dates for the prototype (assign December fixtures to 2025); define the reporting timezone before ingesting production timestamps. Inventory is shown by product and unaffected by platform filtering.
4. **Metrics.** Revenue = sold quantity x unit price; COGS = sum of allocation quantities x lot unit cost; expenses = commission + logistics + advertising; profit = revenue - COGS - expenses; margin = profit / revenue, shown as a percentage (not applicable for zero revenue). Aggregate margin uses totals, never an average of row margins. Closing stock quantity and value sum the unconsumed balance per as-of lot. Taxes and overhead are excluded.

## 2. Build the prototype (minutes 15-50)

| Clock | Work | Output |
| --- | --- | --- |
| 15-22 | Add local PostgreSQL Compose service, backend dependency file and migration; scaffold `frontend/` and commit the `pnpm` lockfile as part of implementation. | One environment contract (`DATABASE_URL`, local dev ports); PostgreSQL starts empty and can be seeded without creating duplicates. |
| 22-33 | Build receipt and sale writes, FIFO replay and seed loader; map expenses to their fixture sales. | POSTs persist operations and optional sale fees (default zero), including backdated entries; invalid writes do not alter reports. |
| 33-40 | Add report SQL, report and list APIs, and sale drill-down. | An end-to-end report reads real PostgreSQL rows and exposes source operations, lots and expense lines. |
| 40-48 | Connect dashboard, date filters, drill-down and two add forms. | A manager can read the dashboard and see the selected report refresh after a successful write. |
| 48-50 | Run the three focused tests and walk through the seed demo during implementation. | Record actual results and limitations in the handoff. |

### API and reporting SQL

| Endpoint | Contract |
| --- | --- |
| `GET /api/catalog` | Products and their valid marketplace listings for forms and filters. |
| `GET /api/report?from=...&to=...&product_id=...&marketplace_id=...` | Totals, breakdowns by product and platform, and closing inventory by product; optional product/platform filters follow the rules above. |
| `GET /api/receipts`, `GET /api/sales` | Date-filtered operation lists; sales additionally filter by platform. Include product labels and link each sale to its drill-down. |
| `GET /api/sales/{id}` | Revenue, expense lines, each allocated lot's date, quantity, unit cost and subtotal, then profit and margin. |
| `POST /api/receipts`, `POST /api/sales` | Accept date, quantity, price and product or listing ID; sales accept optional fee amounts. Validate inputs server-side and return the committed record or actionable 4xx. |

Put a parameterized query under `backend/sql/report_sales.sql` and call it from the report endpoint, not just from documentation. Filter sales first, aggregate FIFO allocations and expenses separately to one row per sale, then join and group by product and platform. This avoids multiplying costs when a sale has both multiple lots and multiple fees. Derive totals from the grouped amounts and read inventory and the financial report from one consistent database snapshot. For the inventory query, subtract only allocations whose sales fall on or before `to` from receipts that exist by `to`.

### Manager dashboard

- Start at the seeded December period. Put profit and margin first, then revenue, COGS, total expenses and cash tied up in inventory. Show expense categories in the product and marketplace tables so the largest costs can be compared.
- Put filters above the totals, label inventory with the closing date, and provide receipt and sale tables. Let a user select a product or marketplace row to narrow the contributing sales. Make the row's sale breakdown show the arithmetic, purchase lots and fees, not just an aggregate.
- Add receipt and sale forms with clear labels, RUB entry, success/error states and a pending-submit state. After a successful write, reload the report and operation lists with current filters. If the operation falls outside those filters, say so and offer to show it. Keep one usable responsive page; skip charts and polish before cutting any core flow.

### Acceptance checks and three automated tests

| Seed expectation (all amounts in RUB) | Expected |
| --- | --- |
| Sale COGS: Ozon A / WB A / Ozon B | 1,800 / 1,000 / 1,200 |
| Revenue / COGS / expenses / profit | 6,900 / 4,000 / 1,290 / 1,610 |
| Aggregate margin | 23.33% |
| Product profit: A / B | 850 / 760 |
| Marketplace profit: Ozon / WB | 1,410 / 200 |
| Closing inventory: A / B / total | 1 unit worth 1,000 / 3 units worth 1,800 / 4 units worth 2,800 |

1. **FIFO unit test:** A's first sale consumes 1 unit from each receipt; the second marketplace consumes the next unit from the second lot. Assert the exact splits and remaining quantities.
2. **PostgreSQL report test:** Seed the fixtures and assert the December totals and breakdowns above. Filter to December 6 only: WB A still costs 1,000; closing inventory includes prior receipts and sales, worth 4,000 RUB. Assert the multi-lot, multi-expense sale does not double-count.
3. **PostgreSQL write/replay test:** Add 1 unit of A at 900 RUB dated December 2. Assert Ozon A COGS changes to 1,700, total profit becomes 1,710 and closing value becomes 3,800 without changing WB A's COGS.

Manual demo: repeat the backdated entry on a fresh seed via the UI, add a valid sale and inspect updated totals and allocations, then attempt an oversell and confirm the error leaves the report unchanged. Check date and platform filters, zero-sales periods, and a narrow viewport.

## 3. Production and handoff (minutes 50-60)

- **Marketplace imports:** Give Ozon and WB separate adapters under one normalized ingestion contract; confirm endpoints, IDs and date semantics against their seller documentation during implementation. Schedule reads per seller account and stream, paginate, retry transient failures with bounded backoff, and persist cursors only after successful processing. Re-read overlapping date windows and run targeted backfills, since an update may be older than the overlap. Keep raw revisions; duplicates are no-ops, changed revisions reconcile by source identity, and unknown SKU mappings go to a review queue. Recompute affected product histories and refresh affected reporting periods before publishing. Measure freshness, missing pages, unresolved mappings and operation totals; reconcile counts and monetary totals against seller statements and alert on unexplained gaps.
- **A 40-second report:** Separate API, database and browser timings; reproduce with the same date range and data size. Inspect PostgreSQL execution plans for row multiplication, scans, expensive sorts and bad estimates; check lock waits and application round trips. Optimize query shape and indexes first, measure again, then consider daily rollups keyed by date/product/platform and inventory checkpoints. Invalidate affected periods and later inventory checkpoints after corrections. Set a target such as p95 under 3 seconds on a representative dataset; retain transaction-level drill-down and reconcile aggregates to source data.
- **Stability and finance safeguards:** CI should run backend rule and integration tests against PostgreSQL, migrations on empty and upgraded databases, frontend type/build checks, and a seeded end-to-end smoke test. Before release, compare representative old/new financial results and verify money and stock invariants. Use compatible migrations, staging and a controlled rollout; monitor report errors and reconciliation deltas. Take backups with point-in-time recovery and rehearse restores. Roll back compatible app releases on failure; if data is affected, stop publication, reconcile and rebuild derived allocations/reports from known source history rather than silently accepting changed numbers.
- **AI use:** In the final submission, record the tools and agents actually used, how their tasks were split and reviewed, the decisions made independently, and any concrete AI errors and fixes. Use checked calculations, SQL and test results as evidence; do not invent agent use or mistakes.

### Business improvements to propose

| Improvement | Practical value |
| --- | --- |
| Track warehouses and fulfillment ownership, transfers and in-transit stock. | Avoid selling stock that is physically unavailable; reconcile company inventory with Ozon and WB statements. |
| Define landed cost, VAT treatment and allocation of shared ads/fees. | Make margin comparisons reliable when expenses aren't directly attributable to sales. |
| Close periods with versioned reports, exception review and an audit log. | Preserve what was approved, and show why historical numbers changed after a marketplace correction. |
| Reconcile accrual profit with marketplace payouts and bank deposits. | Distinguish what the company earned from what is collectible or already in cash. |

### Submission checklist and fallback

- Local runnable source plus a `README.md` covering PostgreSQL startup, dependencies via `pip`/`pnpm`, migrations, idempotent seed, app startup URLs and the demo/test steps. Use the existing devcontainer without making it a requirement for reviewers.
- Include C4 and ERDs (this plan or links to the final architecture), the report SQL used by the endpoint, the three tests, and short answers to Task 3 with actual implementation and AI-use notes.
- `TASK.md` is ignored in this checkout; keep it unchanged and make the reviewer instructions and seed fixtures self-contained.
- If time slips, cut charts and other polish first. Prioritize a correct seeded report, drill-down and persisted writes, then complete any missing required UI affordances and coverage. State what runs, what was checked, what is missing and the order for finishing it. Do not present production design as implemented.
