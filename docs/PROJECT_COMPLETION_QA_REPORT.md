# NIVARA — Project Completion & Final Quality Assurance Report

**Date:** 2026-12-14  
**Repository:** `NIVARA` (`singhsaksham3227-svg/NIVARA`)  
**Scope:** Retail Product Returns & Refund Analysis (Python ETL, Oracle SQL Layer, Power BI Model & Theme, Python/Oracle API Bridge, and ClaimLens 6-Tab Integration) + Existing Warranty Operations Regression.

---

## 1. Executive Summary & Overall Verdict

**VERDICT: PASS (with `NOT TESTED` runtime boundaries documented transparently below)**

All code deliverables across Python ETL, static Oracle SQL scripts/views, Power BI semantic model artifacts, Python HTTP / Oracle bridge, ClaimLens 6-tab frontend, and documentation are complete and verified against the Phase 3 ground-truth datasets. Zero console errors, zero horizontal overflows (`1440×1100`, `1366×768`, `820×1024`), zero TypeScript errors, and zero warranty regressions occurred.

> [!IMPORTANT]
> **Explicit Runtime Boundaries:**
> - **Live Oracle Database Execution (`NOT TESTED`):** No Oracle Database instance (`FREEPDB1`), `sqlplus`, `sqlcl`, `sqlldr`, or container runtime (`docker`) is installed on this Windows host. Static Oracle syntax checks and full relational/constraint/aggregation parity checks via Python `sqlite3` (`verify_sql_logic.py`) **PASSED**.
> - **Live Power BI Desktop Visual Rendering (`NOT TESTED`):** Power BI Desktop (`PBIDesktop.exe`) is not installed on this host, so interactive `.pbix` rendering was not executed. Power Query M, JSON theme, and all DAX measure calculations across all 6 pages (`verify_powerbi_measures.py`) **PASSED**.

---

## 2. Deliverable Inventory & Final Changes

### A. Oracle SQL Layer (`analytics/sql/`)
- Fixed `04_analytical_queries.sql` Query 11 MoM refund delta to use `LAG(monthly_refund_usd, 1)` (preserving `NULL` for `2025-01` instead of subtracting `0`).
- Enhanced `05_create_views.sql` & `06_final_report_queries.sql`: added `mom_refund_change_usd` to `VW_MONTHLY_RETURN_TRENDS` and added `VW_RETURN_STATUS_ANALYSIS` + `VW_RETURN_PATTERN_ANALYSIS` (totaling **7 views**).
- Added [`verify_sql_logic.py`](../analytics/sql/verify_sql_logic.py) verifying `.ctl` CSV header ordering (`orders.ctl`, `order_items.ctl`, `returns.ctl`), composite FK constraints, and all 7 view outputs offline.

### B. Power BI Suite (`analytics/powerbi/`)
- Created [`nivara_powerbi_theme.json`](../analytics/powerbi/nivara_powerbi_theme.json) (Precision Operations styling).
- Created [`power_query_m_scripts.pq`](../analytics/powerbi/power_query_m_scripts.pq) (parameterized M connectors + contiguous `DIM_CALENDAR` `2025-01-01`–`2026-01-31`).
- Created [`dax_measures.dax`](../analytics/powerbi/dax_measures.dax) (item-grain measures, dual-date `USERELATIONSHIP`, Jan 2026 `BLANK()` ratio safety, and 490 raw reconciliation measures).
- Created [`POWERBI_DASHBOARD_SPEC.md`](../analytics/powerbi/POWERBI_DASHBOARD_SPEC.md) & [`verify_powerbi_measures.py`](../analytics/powerbi/verify_powerbi_measures.py).

### C. Oracle / Analytics / ClaimLens Integration
- Created [`analytics/python/returns_api_server.py`](../analytics/python/returns_api_server.py) serving `/api/returns/*` endpoints over standard HTTP from either verified CSVs (`--source verified`) or Oracle SQL views (`--source oracle` via `oracledb` + env credentials).
- Extended [`returnsAnalyticsService.ts`](../apps/claimlens/src/services/returnsAnalyticsService.ts) with `ApiReturnsDataProvider` and `createDefaultReturnsProvider()` (`StaticVerifiedReturnsProvider` remains default offline).
- Configured Vite dev proxy `/api/returns -> http://127.0.0.1:8001` in [`vite.config.ts`](../apps/claimlens/vite.config.ts).

### D. Documentation Updates
- Updated [`analytics/sql/README.md`](../analytics/sql/README.md), root [`README.md`](../README.md), and created this report.

---

## 3. Verification Matrix & Three-Tier Status Breakdown

### A. Completed and Tested (Executed Live in Local Environment)
| Verification Check | Result | Scope / Evidence |
|---|---|---|
| **Python ETL & Unit Suite (`verify_calculations.py`)** | **PASS** | `9/9` unit tests passed (`0.576s`), `12` cleaned artifacts idempotent, `5/5` benchmark SKUs (`PRD-001`..`PRD-005`), `490/490` reconciled. |
| **JSON Bundle Integrity (`qa_data_audit.mjs`)** | **PASS** | Global KPIs, 20 products, 5 categories, 7 reasons, 13 months, 3 statuses, and 490 data-quality records match source CSVs/JSONs `100%`. |
| **Live Python API Endpoints (`test_api_bridge.mjs`)** | **PASS** | All `10` `/api/returns/*` endpoints HTTP `200` on `127.0.0.1:8001` (`returns_api_server.py --source verified`), payload `deepStrictEqual` match against `returnsAnalyticsBundle.json`. |
| **Full Browser E2E — Production Preview (`verify_stage9.mjs` @ `127.0.0.1:3002`)** | **PASS** | Verified production `dist/` via `vite preview`, all 6 Returns tabs (`Overview`, `Products`, `Categories`, `Return Reasons`, `Monthly Trends`, `Data Quality`), all 7 warranty routes + `ClaimDetailPage`, untouched `localStorage`, `0` console/runtime errors, `0` horizontal overflow at `1440×1100`, `1366×768`, and `820×1024`. |
| **Full Browser E2E — Live Vite API Proxy (`VITE_RETURNS_API_URL=/api/returns`)** | **PASS** | Verified ClaimLens running live through `/api/returns` proxy (`Live Analytics API (Oracle / Python)` pill), all 6 tabs, all warranty routes, `0` errors across `1440×1100`, `1366×768`, and `820×1024`. |
| **TypeScript Typecheck & Production Build** | **PASS** | `npm.cmd run typecheck` (`0` errors) and `npm.cmd run build` (`dist/assets/index-CyCoTqS8.js` `536.91 kB` / `123.45 kB` gzip; `index-C1e-5_1t.css` `11.09 kB`). |

### B. Completed but Tested Offline Only
| Verification Check | Result | Scope / Evidence |
|---|---|---|
| **Oracle SQL Logic & `.ctl` Headers (`verify_sql_logic.py`)** | **PASS (Offline)** | Static Oracle review + `3` `.ctl` CSV header checks + SQLite relational stand-in enforcing composite FK and validating all `7` SQL views (`VW_*`) against Phase 3 JSON `100%`. |
| **Power BI M, Theme JSON & DAX (`verify_powerbi_measures.py`)** | **PASS (Offline)** | Exact CSV header/count consistency (`[12, 8, 13, 12, 12, 15]`), valid theme JSON, dual-date `USERELATIONSHIP`, Jan 2026 `BLANK()`, and Pages 1–6 measure calculations verified `100%`. |

### C. Pending External Validation (Runtimes Absent on Windows Host)
| External Integration | Status | Reason & Next Action |
|---|---|---|
| **Live Oracle DB 19c/21c/23ai Execution & `returns_api_server.py --source oracle`** | **NOT TESTED (Pending)** | Verified absent (`sqlplus`, `sqlcl`, `sqlldr`, `docker`, `OracleService*`, and port `1521` all not found). Run scripts `01`–`06` and `.ctl` files in order on a target Oracle instance. |
| **Power BI Desktop `.pbix` Rendering & Visual Slicer QA** | **NOT TESTED (Pending)** | Verified absent (`PBIDesktop.exe` and Store Appx not found). Import `power_query_m_scripts.pq`, `dax_measures.dax`, and `nivara_powerbi_theme.json` into Power BI Desktop to build and save `.pbix`. |

---

## 4. Verified Benchmark Figures (Cross-Layer Reconciliation)

| Metric | Python ETL | SQL Logic (`VW_*`) | Power BI DAX | ClaimLens UI (API & Static) |
|---|---:|---:|---:|---:|
| Total Orders | 2,800 | 2,800 | 2,800 | 2,800 |
| Total Order Items | 4,946 | 4,946 | 4,946 | 4,946 |
| Total Units Ordered | 12,045 | 12,045 | 12,045 | 12,045 |
| Valid Units Returned | 673 | 673 | 673 | 673 |
| Quantity Return Rate | 5.59% | 5.59% | 5.59% | 5.59% |
| Order Return Incidence | 13.14% | 13.14% | 13.14% | 13.14% |
| Gross Sales | $1,641,256.91 | $1,641,256.91 | $1,641,256.91 | $1,641,256.91 |
| Total Valid Refunds | $126,723.92 | $126,723.92 | $126,723.92 | $126,723.92 |
| Jan 2026 Spillover Ratio | N/A / null | NULL | BLANK() | N/A |
| Raw Returns Reconciled | 490 = 447+20+8+15+0 | 447 valid in DB | 490 = 447+20+8+15+0 | 490 = 447+20+8+15+0 |
