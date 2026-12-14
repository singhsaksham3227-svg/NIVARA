# NIVARA — Project Demonstration Guide

**Repository:** `NIVARA` (`singhsaksham3227-svg/NIVARA`)  
**Demo Package Scope:** Existing Warranty Operations Console + Retail Product Returns & Refund Analysis (`analytics/python`, `analytics/sql`, `analytics/powerbi`, and ClaimLens UI)

---

## 1. Project Overview

**NIVARA** combines two distinct operational domains inside the **ClaimLens** Precision Operations workstation without mixing their business rules or data stores:

1. **Warranty Operations (Original Core Platform):** AI-assisted claim triage, photographic/OCR cross-examination, human discretionary review queue, batch manufacturing defect surveillance, and official RMA advisory reports.
2. **Retail Analytics — Returns & Refunds (Extension Module):** Post-sale e-commerce return-rate and refund-exposure analytics across 20 SKUs, 5 merchandise categories, 7 return reasons, 13 calendar months (`2025-01`–`2026-01`), and raw-to-valid data quarantine reconciliation.

![Warranty Operations Dashboard](screenshots/demo/01_warranty_dashboard.png)

---

## 2. Architecture & Technology Stack

- **Data Engineering & API Layer (`analytics/python/`):**
  - Python `3.12` + `pandas 3.1.1` ETL & quarantine pipeline ([`etl_pipeline.py`](../analytics/python/etl_pipeline.py)), 9 unit/invariant tests ([`verify_calculations.py`](../analytics/python/verify_calculations.py)), static bundle exporter ([`export_ui_bundle.py`](../analytics/python/export_ui_bundle.py)), and standard-library REST API bridge ([`returns_api_server.py`](../analytics/python/returns_api_server.py)) supporting `--source verified` (CSVs) and `--source oracle` (`VW_*` SQL views).
- **Relational Database Layer (`analytics/sql/`):**
  - Oracle 19c/21c/23ai DDL ([`01_create_tables.sql`](../analytics/sql/01_create_tables.sql)) with composite parent-child foreign key `FK_RETURNS_ORDER_ITEM_PAIR`, SQL\*Loader control files (`loader/*.ctl`), PL/SQL assertions ([`03_validation.sql`](../analytics/sql/03_validation.sql)), 13 analytical queries ([`04_analytical_queries.sql`](../analytics/sql/04_analytical_queries.sql)), and 7 analytical views ([`05_create_views.sql`](../analytics/sql/05_create_views.sql)).
- **Business Intelligence Package (`analytics/powerbi/`):**
  - Custom Precision Operations JSON theme ([`nivara_powerbi_theme.json`](../analytics/powerbi/nivara_powerbi_theme.json)), parameterized Power Query M scripts ([`power_query_m_scripts.pq`](../analytics/powerbi/power_query_m_scripts.pq)), validated DAX measure library ([`dax_measures.dax`](../analytics/powerbi/dax_measures.dax)), and 6-page layout blueprint ([`POWERBI_DASHBOARD_SPEC.md`](../analytics/powerbi/POWERBI_DASHBOARD_SPEC.md)).
- **Frontend Console (`apps/claimlens/`):**
  - React `18.3.1`, TypeScript `5.7.3` (`strict` mode), Vite `6.4.3`, Lucide icons, custom CSS SVG charts (zero external chart library bloat), and pluggable `IReturnsDataProvider` ([`returnsAnalyticsService.ts`](../apps/claimlens/src/services/returnsAnalyticsService.ts)) switching between offline `StaticVerifiedReturnsProvider` and live HTTP `ApiReturnsDataProvider` via `VITE_RETURNS_API_URL`.

---

## 3. How to Start the Application

### Option A: Live Integrated Mode (ClaimLens UI -> Vite Proxy -> Python Returns API)
1. **Terminal 1 — Start the Returns API Server (`http://127.0.0.1:8001`):**
   ```powershell
   .\analytics\python\.venv\Scripts\python.exe -u `
     .\analytics\python\returns_api_server.py --port 8001 --source verified
   ```
2. **Terminal 2 — Start ClaimLens Configured with `VITE_RETURNS_API_URL`:**
   ```powershell
   cd apps\claimlens
   $env:VITE_RETURNS_API_URL = '/api/returns'
   npm.cmd run dev -- --port 3001 --host 127.0.0.1
   ```
   Open `http://127.0.0.1:3001/` in your browser, select **Returns & Refunds** in the left navigation bar under `RETAIL ANALYTICS`, and confirm the top-right status badge displays **`DATA SOURCE • Live Analytics API (Oracle / Python)`**.

### Option B: Standalone Offline Mode (Static Verified Bundle)
```powershell
cd apps\claimlens
npm.cmd run dev
```
Without `VITE_RETURNS_API_URL` set, ClaimLens defaults cleanly to `StaticVerifiedReturnsProvider` backed by the validated JSON bundle.

---

## 4. Main Demo Features (6 Returns Tabs + Warranty Domain)

1. **Overview Tab:** Global 9-KPI scorecard (`Total Orders`, `Order Items`, `Ordered Units`, `Returned Units`, `Quantity Return Rate`, `Order Return Incidence`, `Gross Sales`, `Total Refunds`, `Refund Share`), 13-month order-vs-return combo SVG with hover readout, category weighted rates, Top 5 reasons, status donut (`447` events), and 5 benchmark SKUs.

![Returns Overview Tab](screenshots/demo/02_returns_overview.png)

2. **Products Tab:** Interactive search (by SKU ID or product name), category filter, empty-state reset, sortable 20-SKU ledger, full-catalog comparison bars, Top/Bottom 5 cohorts, and benchmark highlights.

![Products Analysis Tab](screenshots/demo/03_returns_products.png)

3. **Categories Tab:** Quantity-weighted return rate comparison across all 5 categories, sortable ledger, proportional returned-unit shares, gross sales vs. refund exposure bars, and collapsible per-category SKU mix.

![Category Analysis Tab](screenshots/demo/04_returns_categories.png)

4. **Return Reasons Tab:** Distinct tracking of physical returned units (`673`) vs. return transaction events (`447`), Top 5 concentration summary, 7-reason SVG distribution donut, and explicit schema boundary disclosure for unstored cross-category reason pairs.

![Return Reasons Analysis Tab](screenshots/demo/05_returns_reasons.png)

5. **Monthly Trends Tab:** Calendar-month series (`2025-01` through `2026-01`) with dual-series bars, click-to-pin month inspection, valid ratio trend line, cumulative refund curve, and explicit **January 2026 spillover** labeling (`0` orders, `6` returned units, `N/A` ratio).

![Monthly Trends Analysis Tab](screenshots/demo/06_returns_monthly_trends.png)

6. **Data Quality Tab:** Exact reconciliation equation (`490 = 447 + 20 + 8 + 15 + 0`), stacked disposition bar, raw-vs-retained quality status cards, 9 ETL cleaning counters & audit log rows, filterable orphan records (`20`), duplicate retries (`8`), and cumulative excess return records (`15`).

![Data Quality & Reconciliation Tab](screenshots/demo/07_returns_data_quality.png)

---

## 5. Dataset Summary

| Dataset / Reconciliation Metric | Verified Count / Value |
|---|---:|
| Cleaned Orders (`orders_cleaned.csv`) | `2,800` |
| Cleaned Order Items (`order_items_cleaned.csv`) | `4,946` |
| Raw Return Records Ingested (`returns_raw.csv`) | `490` |
| Valid Returns Retained (`returns_cleaned.csv`) | `447` (`91.22%`) |
| Quarantined Anomalies Total | `43` (`20` orphan + `8` duplicate + `15` excess + `0` invalid) |
| Field-Level Normalizations Logged | `195` (whitespace trim, missing guest email retention, date normalization, casing) |
| Total Ordered Units vs. Valid Returned Units | `12,045` ordered / `673` returned |
| Total Gross Sales vs. Valid Refunds | `$1,641,256.91` sales / `$126,723.92` refunds (`7.72%`) |

---

## 6. Key Analytical Findings

- **Global Performance:** Physical quantity-weighted return rate is **`5.59%`** (`673 / 12,045` units), while **`13.14%`** of orders (`368 / 2,800`) experienced at least one valid return.
- **Benchmark SKU Cohort (`PRD-001`–`PRD-005`):** **`PRD-003` (*UltraVision 4K OLED Smart Monitor*)** recorded the highest return rate at **`18.00%`** (`72 / 400` units, `$50,328.00` refunded), followed by `PRD-001` (`17.00%`), `PRD-005` (`11.00%`), `PRD-002` (`8.00%`), and `PRD-004` (`4.00%`).
- **Category Spread (Quantity-Weighted vs. Dollar Exposure):** **Audio & Accessories** leads physical unit return rate at **`6.91%`** (`155 / 2,243`), whereas **Computing & Displays** (`6.60%` unit rate) carries the highest dollar refund share at **`11.27%`** of category gross sales (`$61,574.46`).
- **Top Return Driver:** **`Wrong Item Shipped`** leads both return transactions (**`74` events**, `16.55%`) and returned volume (**`104` units**, `15.45%`); the Top 5 reasons account for **`74.00%`** (`498 / 673`) of returned units.
- **Seasonality & Spillover:** Monthly returns peaked in `2025-05` (`74` units across `54` events), while `2026-01` preserves **`6` spillover returned units** from late-2025 orders alongside **`0` new orders** (`N/A` return-to-order ratio).

---

## 7. Oracle & Power BI Validation Limitations

- **Live Oracle Database Execution (`NOT TESTED`):** No Oracle Database (`19c`/`21c`/`23ai`), `sqlplus`, `sqlcl`, `sqlldr`, `docker`, or Oracle listener on port `1521` is installed on this Windows host. Static syntax checks, SQL\*Loader column header checks, and offline relational verification across all 7 SQL views passed via Python `sqlite3` ([`verify_sql_logic.py`](../analytics/sql/verify_sql_logic.py)), while live Oracle execution and `returns_api_server.py --source oracle` remain pending external execution.
- **Power BI Desktop Rendering (`NOT TESTED`):** Power BI Desktop (`PBIDesktop.exe` / Windows Store Appx) is not installed on this Windows host. Theme JSON, M scripts, DAX measures, and 6-page metric calculations verified 100% offline via [`verify_powerbi_measures.py`](../analytics/powerbi/verify_powerbi_measures.py), while assembling and visually inspecting an interactive `.pbix` file remains pending external Power BI Desktop execution.
