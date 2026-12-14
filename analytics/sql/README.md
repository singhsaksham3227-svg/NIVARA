# NIVARA Retail Returns & Refund Analysis — Oracle SQL Layer

This directory contains the complete Oracle Database analytics layer (Phase 4) built on top of the verified Phase 3 cleaned datasets in `analytics/data/cleaned/`.

---

## 1. Validation Status & Execution Breakdown

> [!IMPORTANT]
> **Explicit Validation Status:**
> - **Completed and Tested (Local Environment):** Phase 3 Python cleaned CSV inputs (`orders_cleaned.csv`, `order_items_cleaned.csv`, `returns_cleaned.csv`) verified (`2,800` / `4,946` / `447`), and ClaimLens frontend/API integration verified end-to-end.
> - **Completed but Tested Offline Only:** Every SQL script (`01`–`06`) and SQL\*Loader control file (`orders.ctl`, `order_items.ctl`, `returns.ctl`) passed static Oracle syntax review, `1:1` CSV header checks, composite foreign-key checks, and full relational parity verification across all 7 analytical views via Python `sqlite3` ([`verify_sql_logic.py`](verify_sql_logic.py)).
> - **Pending External Validation:** No Oracle Database instance (`FREEPDB1`), `sqlplus`, `sqlcl`, `sqlldr`, `OracleService*`, listener on port `1521`, or `docker` runtime is installed on this Windows host. Therefore, **live execution against Oracle Database 19c/21c/23ai and `--source oracle` mode in `returns_api_server.py` remain pending external validation**.

---

## 2. Oracle Version Compatibility & Database Prerequisites

### Compatibility Assumptions
- **Target Oracle Versions:** **Oracle Database 19c, 21c, or 23ai** (minimum supported syntax baseline: **Oracle 12c Release 1 (12.1)+**).
- **Version-Specific Features Used:**
  - `FETCH FIRST 5 ROWS ONLY` / `FETCH FIRST 10 ROWS ONLY` (ANSI row limiting introduced in Oracle 12.1).
  - `WITH` common table expressions inside PL/SQL `SELECT ... INTO` blocks in `03_validation.sql` (supported in Oracle 12.1+).
  - `VARCHAR2(5)` (`'True'` / `'False'`) with `UPPER(...) IN ('TRUE', 'FALSE')` `CHECK` constraints instead of Oracle 23ai-only `BOOLEAN` column type, ensuring compatibility across **19c, 21c, and 23ai** as well as direct GUI CSV imports.

### Database Setup Prerequisites
1. **Oracle Instance:** Accessible Oracle Database (e.g., Oracle 23ai Free, Oracle 21c XE, Oracle 19c Enterprise, or Oracle Cloud Autonomous Database).
2. **Schema User & Privileges:** Connect as a non-SYS application schema user with:
   - `CREATE SESSION`
   - `CREATE TABLE`, `CREATE VIEW`, `CREATE SEQUENCE`, `CREATE PROCEDURE` (for anonymous PL/SQL blocks)
   - Sufficient tablespace quota (e.g., `ALTER USER <user> QUOTA UNLIMITED ON USERS;` — dataset consumes ~5 MB).
3. **Client Tooling:** SQL\*Plus (`sqlplus`), Oracle SQLcl (`sql`), or Oracle SQL Developer, plus SQL\*Loader (`sqlldr`) if loading via CLI.
4. **Input Data Prerequisite:** Phase 3 cleaned CSV files must exist in `analytics/data/cleaned/`:
   - `orders_cleaned.csv` (`2,800` rows)
   - `order_items_cleaned.csv` (`4,946` rows)
   - `returns_cleaned.csv` (`447` rows)
5. **Session Settings:**
   - `ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD';`
   - `SET SERVEROUTPUT ON;` (required to display `DBMS_OUTPUT` results in `03_validation.sql`).

---

## 3. Schema Integrity & Composite Foreign-Key Design (`01_create_tables.sql`)

To guarantee strict parent-child consistency between `ORDERS`, `ORDER_ITEMS`, and `RETURNS`:
1. `ORDERS` holds `PK_ORDERS (order_id)`.
2. `ORDER_ITEMS` holds `PK_ORDER_ITEMS (order_item_id)`, `FK_ORDER_ITEMS_ORDER (order_id) REFERENCES ORDERS(order_id)`, and **`UQ_ORDER_ITEMS_ITEM_ORDER UNIQUE (order_item_id, order_id)`**.
3. `RETURNS` enforces **both** `FK_RETURNS_ORDER (order_id) REFERENCES ORDERS(order_id)` and the composite foreign key **`FK_RETURNS_ORDER_ITEM_PAIR (order_item_id, order_id) REFERENCES ORDER_ITEMS (order_item_id, order_id)`**, backed by index `IDX_RETURNS_ITEM_ORDER (order_item_id, order_id)`.

This guarantees that a return record cannot reference an `order_item_id` from one order alongside an `order_id` from a different order.

---

## 4. Required Execution Order

Execute scripts in the exact sequence below:

| Step | Artifact | Execution Method | Notes |
| :---: | :--- | :--- | :--- |
| **1** | [`01_create_tables.sql`](01_create_tables.sql) | SQL\*Plus / SQLcl / SQL Dev | Creates `ORDERS`, `ORDER_ITEMS`, `RETURNS`, constraints, and indexes. |
| **2a** | [`loader/orders.ctl`](loader/orders.ctl) | `sqlldr` / SQLcl / GUI | **Must load first** (`ORDERS`, `2,800` rows). |
| **2b** | [`loader/order_items.ctl`](loader/order_items.ctl) | `sqlldr` / SQLcl / GUI | **Must load second** (`ORDER_ITEMS`, `4,946` rows; references `ORDERS`). |
| **2c** | [`loader/returns.ctl`](loader/returns.ctl) | `sqlldr` / SQLcl / GUI | **Must load third** (`RETURNS`, `447` rows; references `(order_item_id, order_id)`). |
| **3** | [`02_load_data.sql`](02_load_data.sql) | SQL\*Plus / SQLcl / SQL Dev | Verifies loaded counts and gathers `DBMS_STATS`. |
| **4** | [`03_validation.sql`](03_validation.sql) | SQL\*Plus / SQLcl / SQL Dev | Runs FK, cumulative quantity, and PL/SQL benchmark assertions (`SET SERVEROUTPUT ON`). |
| **5** | [`04_analytical_queries.sql`](04_analytical_queries.sql) | SQL\*Plus / SQLcl / SQL Dev | Executes all 13 analytical queries (preventing join multiplication). |
| **6** | [`05_create_views.sql`](05_create_views.sql) | SQL\*Plus / SQLcl / SQL Dev | Creates all 7 analytical views (`VW_GLOBAL_RETURN_KPIS`, `VW_PRODUCT_RETURN_ANALYSIS`, `VW_CATEGORY_RETURN_ANALYSIS`, `VW_RETURN_REASON_ANALYSIS`, `VW_MONTHLY_RETURN_TRENDS`, `VW_RETURN_STATUS_ANALYSIS`, `VW_RETURN_PATTERN_ANALYSIS`). |
| **7** | [`06_final_report_queries.sql`](06_final_report_queries.sql) | SQL\*Plus / SQLcl / SQL Dev | Queries all 7 views for final executive reporting output. |
| **Offline** | [`verify_sql_logic.py`](verify_sql_logic.py) | Python + SQLite | Offline verifier confirming `.ctl` column headers, composite FK rules, and all 7 analytical view outputs match Phase 3 totals 100% (does not substitute for live Oracle DB execution). |

### CLI Loading Commands (`sqlldr` Example)
```powershell
cd analytics\sql\loader
sqlldr userid=USER/PASS@//HOST:1521/FREEPDB1 control=orders.ctl      log=orders_load.log
sqlldr userid=USER/PASS@//HOST:1521/FREEPDB1 control=order_items.ctl log=order_items_load.log
sqlldr userid=USER/PASS@//HOST:1521/FREEPDB1 control=returns.ctl     log=returns_load.log
```

---

## 5. Expected Row Counts & Benchmark Results

When loaded from `analytics/data/cleaned/`, `03_validation.sql`, `04_analytical_queries.sql`, `05_create_views.sql`, and `06_final_report_queries.sql` must produce:

### Expected Table Row Counts
- `ORDERS`: **`2,800`** rows
- `ORDER_ITEMS`: **`4,946`** rows
- `RETURNS`: **`447`** rows

### Global KPIs (`VW_GLOBAL_RETURN_KPIS`)
- **Total Orders:** `2,800` (`368` with valid returns $\rightarrow$ **`13.14%`** order return incidence)
- **Total Order Items:** `4,946`
- **Total Units Ordered:** `12,045`
- **Valid Units Returned:** `673`
- **Overall Quantity Return Rate:** **`5.59%`**
- **Total Gross Sales:** **`$1,641,256.91`**
- **Total Valid Refunds:** **`$126,723.92`** (`7.72%` refund rate)

### Mandatory Benchmark Products (`VW_PRODUCT_RETURN_ANALYSIS`)
| Product ID | Product Name | Ordered Units | Returned Units | Quantity Return Rate |
| :--- | :--- | :---: | :---: | :---: |
| **PRD-001** | Apex Pro Noise-Cancelling Headphones | `500` | `85` | **`17.00%`** |
| **PRD-002** | AeroFlow Ergonomic Mesh Chair | `350` | `28` | **`8.00%`** |
| **PRD-003** | UltraVision 4K OLED Smart Monitor | `400` | `72` | **`18.00%`** |
| **PRD-004** | HydroPeak Thermal Travel Flask | `800` | `32` | **`4.00%`** |
| **PRD-005** | SwiftCharge 100W GaN Charging Station | `600` | `66` | **`11.00%`** |
