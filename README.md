# NIVARA

> **Enterprise Warranty Claim Triage, Fault Intelligence & Retail Returns Analytics Platform**  
> *Automate warranty adjudication, detect manufacturing defect spikes early, and govern post-sale retail return & refund exposure from one unified Light Enterprise console.*

[![GitHub Repository](https://img.shields.io/badge/GitHub-singhsaksham3227--svg%2FNIVARA-233B65?style=flat-square&logo=github)](https://github.com/singhsaksham3227-svg/NIVARA)
[![React](https://img.shields.io/badge/React-18.3-3769D6?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3769D6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.1-646CFF?style=flat-square&logo=vite)](https://vitejs.dev/)
[![Python](https://img.shields.io/badge/Python-3.12%20%7C%20pandas-16845B?style=flat-square&logo=python)](https://www.python.org/)

---

## Executive Summary

**NIVARA** unites two complementary post-sale operations domains inside the **ClaimLens** workstation (`apps/claimlens/`) while keeping their data stores, domain models, and business logic strictly decoupled:

1. **Warranty Operations (Core Platform):**
   - Multi-modal claim triage cross-examining customer statements, receipt OCR, defect imagery, and telemetry into structured recommendations (`REPAIR`, `REPLACE`, `REFUND`, `DENY`, or `REQUEST_MORE_INFO`).
   - Strict separation between **OBSERVED** physical evidence and **INFERRED** engineering hypotheses, plus human discretionary Review Queue overrides, batch CSV defect surveillance (`4.0×` baseline alerts), and print-ready RMA reports.
   - Runs deterministically offline in **Development Mode** or connects to live vision/reasoning models (Groq Cloud API) via in-app settings.
2. **Retail Analytics — Returns & Refunds (`analytics/` + 6-Tab ClaimLens Suite):**
   - End-to-end retail e-commerce returns and refund intelligence pipeline spanning **Python ETL & quarantine** (`analytics/python/`), **Oracle 19c/21c/23ai relational SQL** (`analytics/sql/`), **Power BI semantic model & theme** (`analytics/powerbi/`), a lightweight **Python/Oracle HTTP bridge** (`returns_api_server.py`), and six dedicated analytical tabs inside ClaimLens.

---

## Platform Showcase (Light Enterprise UI)

Redesigned with a **Light Enterprise Analytics** system (`#F6F8FB` canvas, `#FFFFFF` cards, `#233B65` deep navy accents, `#3769D6` interactive blue, custom responsive inline SVGs with zero charting-library bloat).

### 1. Warranty Operations Dashboard
*Real-time warranty KPIs, compact batch defect alert banner (`4.0×` failure spike), five-outcome decision distribution bar, prioritized active alerts, and claim intake ledger.*

![Warranty Operations Dashboard](docs/screenshots/demo/01_warranty_dashboard.png)

---

### 2. Returns Overview (`RETAIL ANALYTICS`)
*Nine-KPI executive scorecard (`2,800` orders, `4,946` items, `12,045` ordered units, `673` returned units, `5.59%` quantity rate, `13.14%` order incidence, `$1,641,256.91` gross sales, `$126,723.92` refunds, `7.72%` refund share), live data-source badge, 13-month combo chart, category rates, Top 5 reasons, return status breakdown (`447` events), and benchmark SKUs.*

![Returns Overview Tab](docs/screenshots/demo/02_returns_overview.png)

---

### 3. Product Return Analysis (`Products` Tab)
*Searchable by SKU ID or product name, filterable by merchandise category, sortable across all 20 SKUs, full-catalog return-rate comparison bars, Top/Bottom 5 SKU cohorts, and dynamic benchmark highlighting (`PRD-003` at `18.00%`).*

![Product Analysis Tab](docs/screenshots/demo/03_returns_products.png)

---

### 4. Category Performance (`Categories` Tab)
*Quantity-weighted return rates across all 5 categories (`6.91%` to `4.16%`), returned-unit contribution shares (`100%` sum), gross sales vs. refund exposure bars (`Computing & Displays` leading refund share at `11.27%`), and expandable SKU breakdowns per category.*

![Category Analysis Tab](docs/screenshots/demo/04_returns_categories.png)

---

### 5. Return Reasons (`Return Reasons` Tab)
*Explicit separation of return transaction events (`447`) vs. physical returned units (`673`), ranked 7-reason breakdown (`Wrong Item Shipped` leading with `74` events / `104` units), Top 5 concentration (`74.00%`), SVG share ring, and transparent schema-scope disclosures.*

![Return Reasons Analysis Tab](docs/screenshots/demo/05_returns_reasons.png)

---

### 6. Monthly Trends & Jan 2026 Spillover (`Monthly Trends` Tab)
*13-month order-date vs. return-date series (`2025-01`–`2026-01`) with click/hover inspection, rate trend line, cumulative refund curve, MoM delta ledger, and explicit spillover handling for **January 2026** (`0` orders, `6` returned units, `N/A` ratio — never dividing by zero or fabricating orders).*

![Monthly Trends Analysis Tab](docs/screenshots/demo/06_returns_monthly_trends.png)

---

### 7. Data Quality & Quarantine Governance (`Data Quality` Tab)
*Interactive ETL governance console reconciling **`490 = 447 + 20 + 8 + 15 + 0`** across valid returns, missing-parent orphan records (`20`), exact duplicate retries (`8`), cumulative excess quantity claims (`15`), and schema-invalid rows (`0`), alongside 9 cleaning audit counters and filterable exception tables.*

![Data Quality and Reconciliation Tab](docs/screenshots/demo/07_returns_data_quality.png)

---

## Verified Dataset & Cross-Layer Benchmark Reconciliation

All downstream analytics layers reconcile strictly to the verified Phase 3 cleaned outputs (`analytics/data/cleaned/`):

| Metric | Verified Value | Layer Alignment (`Python ETL` = `SQL Views` = `Power BI DAX` = `ClaimLens UI`) |
|---|---:|---|
| **Cleaned Orders** (`orders_cleaned.csv`) | **`2,800`** | Unique verified orders |
| **Cleaned Order Items** (`order_items_cleaned.csv`) | **`4,946`** | Grain used to prevent one-to-many join inflation |
| **Raw Returns Reconciled** (`returns_raw.csv`) | **`490`** | **`447`** valid + **`20`** orphan + **`8`** duplicate + **`15`** excess + **`0`** invalid (`91.22%` retention) |
| **Units Ordered vs. Valid Units Returned** | **`12,045` / `673`** | Quantity-weighted physical volumes |
| **Quantity Return Rate** | **`5.59%`** | `673 / 12,045` |
| **Order Return Incidence** | **`13.14%`** | `368 / 2,800` orders with `>= 1` valid return |
| **Gross Sales** | **`$1,641,256.91`** | Sum across all `4,946` order line items |
| **Total Valid Refunds** | **`$126,723.92`** | **`7.72%`** refund share of gross sales |
| **January 2026 Spillover Period** | **`6` units / `0` orders** | `N/A` / `NULL` / `BLANK()` monthly ratio preserved without coercion |

### Mandatory Benchmark Products (`PRD-001` – `PRD-005`)

| Product ID | Product Name | Category | Ordered | Returned | Return Rate |
|---|---|---|---:|---:|---:|
| **`PRD-003`** | UltraVision 4K OLED Smart Monitor | Computing & Displays | 400 | 72 | **`18.00%`** |
| **`PRD-001`** | Apex Pro Noise-Cancelling Headphones | Audio & Accessories | 500 | 85 | **`17.00%`** |
| **`PRD-005`** | SwiftCharge 100W GaN Charging Station | Mobile Accessories | 600 | 66 | **`11.00%`** |
| **`PRD-002`** | AeroFlow Ergonomic Mesh Chair | Furniture & Office | 350 | 28 | **`8.00%`** |
| **`PRD-004`** | HydroPeak Thermal Travel Flask | Kitchen & Outdoor | 800 | 32 | **`4.00%`** |

---

## Architecture & Repository Layout

```text
NIVARA/
├── apps/
│   └── claimlens/                  # React 18 + TypeScript 5.7 + Vite 6 console
│       ├── src/
│       │   ├── components/
│       │   │   ├── layout/         # Light Enterprise Sidebar, TopBar, navigation
│       │   │   ├── returns/        # 6 Returns & Refunds tabs + shared UI helpers
│       │   │   └── ...             # Warranty Dashboard, Claims, Review Queue, Vision/OCR
│       │   ├── data/               # returnsAnalyticsBundle.json (validated export)
│       │   ├── pages/              # Dashboard, Claims, ReturnsAnalyticsPage, Reports, etc.
│       │   ├── services/           # IRocketRideProvider + IReturnsDataProvider (Static & API)
│       │   ├── store/              # Warranty state store (isolated from Retail Returns)
│       │   └── types/              # Strict TypeScript contracts (returns.ts, claim.ts)
│       └── vite.config.ts          # Dev/preview server + /api/returns proxy -> :8001
├── analytics/
│   ├── data/
│   │   ├── raw/                    # Raw source CSVs (read-only)
│   │   ├── cleaned/                # Verified Phase 3 CSVs, audits & JSON summaries
│   │   └── documentation/          # Data dictionary & relational model docs
│   ├── python/
│   │   ├── etl_pipeline.py         # Deterministic ETL & 4-bucket quarantine engine
│   │   ├── verify_calculations.py  # 9 unit/invariant tests + 5 benchmark SKUs
│   │   ├── export_ui_bundle.py     # Verified JSON bundle exporter with assertion gates
│   │   ├── returns_api_server.py   # Stdlib HTTP API server (--source verified | oracle)
│   │   └── README.md               # Python environment & ETL setup guide
│   ├── sql/
│   │   ├── 01_create_tables.sql    # Oracle DDL + composite FK (order_item_id, order_id)
│   │   ├── 02_load_data.sql        # Load verification + DBMS_STATS
│   │   ├── 03_validation.sql       # Relational integrity & PL/SQL benchmark checks
│   │   ├── 04_analytical_queries.sql # 13 analytical queries (item-grain join safety)
│   │   ├── 05_create_views.sql     # 7 VW_* analytical views
│   │   ├── 06_final_report_queries.sql
│   │   ├── loader/*.ctl            # SQL*Loader control files (orders, order_items, returns)
│   │   ├── verify_sql_logic.py     # Offline SQLite relational parity & .ctl header verifier
│   │   └── README.md               # Oracle compatibility (12.1+ / 19c / 21c / 23ai) & runbook
│   └── powerbi/
│       ├── nivara_powerbi_theme.json
│       ├── power_query_m_scripts.pq
│       ├── dax_measures.dax        # Star Schema measures + USERELATIONSHIP + BLANK() safety
│       ├── verify_powerbi_measures.py
│       └── POWERBI_DASHBOARD_SPEC.md
└── docs/
    ├── DEMO_GUIDE.md               # Guided walkthrough & analytical findings
    ├── PROJECT_COMPLETION_QA_REPORT.md
    └── screenshots/demo/           # Redesigned UI captures (Warranty + 6 Returns tabs)
```

### Pluggable Data Provider Architecture (`IReturnsDataProvider`)
- **Default Offline Mode (`StaticVerifiedReturnsProvider`):** When `VITE_RETURNS_API_URL` is unset, ClaimLens loads directly from the verified TypeScript-typed bundle [`apps/claimlens/src/data/returnsAnalyticsBundle.json`](apps/claimlens/src/data/returnsAnalyticsBundle.json).
- **Live HTTP / Oracle Bridge (`ApiReturnsDataProvider`):** Setting `VITE_RETURNS_API_URL=/api/returns` switches ClaimLens cleanly to query `GET /api/returns/*` served by [`analytics/python/returns_api_server.py`](analytics/python/returns_api_server.py) (`--source verified` for CSV-backed local demos or `--source oracle` for Oracle Database `VW_*` views via `oracledb` environment variables, with zero DB credentials ever exposed in frontend code).

---

## Local Setup & Run Commands

### Prerequisites
- **Node.js** `18+` and **npm**
- **Python** `3.12+` (for running the ETL pipeline, verifier scripts, or optional HTTP API server)

### 1. Install Frontend Dependencies & Run ClaimLens (Offline Verified Mode)
```powershell
cd apps\claimlens
npm.cmd install
npm.cmd run dev
```
Open the local Vite URL (`http://localhost:3000/` or specify `--port 3001` if port `3000` is occupied).

### 2. Run ClaimLens Connected to the Returns HTTP API Server
**Terminal 1 — Start Python API Server (`127.0.0.1:8001`):**
```powershell
cd analytics\python
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe .\returns_api_server.py --port 8001 --source verified
```

**Terminal 2 — Start ClaimLens with API Proxy Enabled:**
```powershell
cd apps\claimlens
$env:VITE_RETURNS_API_URL = '/api/returns'
npm.cmd run dev -- --port 3001 --host 127.0.0.1
```
Navigate to **Returns & Refunds** under `RETAIL ANALYTICS` in the sidebar and confirm the header displays `DATA SOURCE • Live Analytics API (Oracle / Python)`.

*(Optional)* Configure Warranty Cloud AI inference by copying `.env.example` to `apps/claimlens/.env` and adding `GROQ_API_KEY`, or configure it interactively via the in-app **Settings** modal. Never commit `.env` secrets.

---

## Verification & Quality Checks

### Automated Checks Executed Locally
```powershell
# Frontend TypeScript check & production Vite build
npm.cmd run typecheck
npm.cmd run build

# Python ETL calculation & 9 unit/invariant tests
.\analytics\python\.venv\Scripts\python.exe .\analytics\python\verify_calculations.py

# Regenerate & assert-verify ClaimLens JSON bundle
.\analytics\python\.venv\Scripts\python.exe .\analytics\python\export_ui_bundle.py

# Offline SQLite relational stand-in for Oracle SQL views & SQL*Loader .ctl headers
.\analytics\python\.venv\Scripts\python.exe .\analytics\sql\verify_sql_logic.py

# Offline verification of Power BI M CSV schemas & DAX measures
.\analytics\python\.venv\Scripts\python.exe .\analytics\powerbi\verify_powerbi_measures.py
```

### Explicit Validation Status (`Completed` vs. `NOT TESTED` External Runtimes)
- **Completed & Verified Live Locally:** Python ETL (`etl_pipeline.py` + `9/9` unit tests), UI bundle exporter (`export_ui_bundle.py`), Python HTTP API (`returns_api_server.py --source verified`), ClaimLens Warranty Operations & 6-tab Returns & Refunds UI, TypeScript typecheck, production build, and responsive browser verification across `1440px`, `1366px`, `1024px`, `820px`, and `390px`.
- **Completed & Verified Offline Only:** Oracle SQL scripts [`analytics/sql/01`–`06`](analytics/sql/README.md) & SQL\*Loader `.ctl` column contracts (validated relationally via Python `sqlite3` in [`verify_sql_logic.py`](analytics/sql/verify_sql_logic.py)) and Power BI M scripts, theme JSON, & DAX measures [`analytics/powerbi/`](analytics/powerbi/POWERBI_DASHBOARD_SPEC.md) (validated via [`verify_powerbi_measures.py`](analytics/powerbi/verify_powerbi_measures.py)).
- **Pending External Runtime Validation (`NOT TESTED`):**
  - **Live Oracle Database (`19c`/`21c`/`23ai`):** No Oracle Database server, `sqlplus`, `sqlcl`, or `sqlldr` runtime is installed on this development host; therefore live Oracle execution and `returns_api_server.py --source oracle` remain pending execution against a live Oracle PDB (`FREEPDB1`). See [`analytics/sql/README.md`](analytics/sql/README.md).
  - **Power BI Desktop `.pbix` Rendering:** Power BI Desktop (`PBIDesktop.exe`) is not installed on this development host; therefore interactive `.pbix` report assembly and slicer visual inspection remain pending execution in Power BI Desktop using the assets in [`analytics/powerbi/`](analytics/powerbi/POWERBI_DASHBOARD_SPEC.md).

---

## Documentation Index

- [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) — Guided demonstration script, dataset summary, and analytical takeaways
- [`docs/PROJECT_COMPLETION_QA_REPORT.md`](docs/PROJECT_COMPLETION_QA_REPORT.md) — Full cross-layer QA matrix and verification evidence
- [`analytics/python/README.md`](analytics/python/README.md) — Python ETL, quarantine rules, and API server setup
- [`analytics/sql/README.md`](analytics/sql/README.md) — Oracle schema, composite FK design, and execution sequence
- [`analytics/powerbi/POWERBI_DASHBOARD_SPEC.md`](analytics/powerbi/POWERBI_DASHBOARD_SPEC.md) — 6-page Power BI Star Schema, DAX, and visual specification
