# NIVARA Retail Returns & Refunds — Power BI Dashboard Blueprint (6 Pages)

> [!IMPORTANT]
> **Environment Note (Power BI Desktop Runtime):**
> Power BI Desktop (`PBIDesktop.exe`) is not installed on this Windows host, so interactive `.pbix` visual rendering is marked **NOT TESTED** in this environment. However, the complete Star Schema data model, custom Precision Operations JSON theme ([`nivara_powerbi_theme.json`](nivara_powerbi_theme.json)), Power Query M connectors ([`power_query_m_scripts.pq`](power_query_m_scripts.pq)), DAX measure definitions ([`dax_measures.dax`](dax_measures.dax)), and automated measure-reconciliation verifier ([`verify_powerbi_measures.py`](verify_powerbi_measures.py)) are complete and verified against the Phase 3 cleaned CSVs.

---

## 1. Semantic Star Schema Model

| Relationship | From (1-Side) | To (*-Side) | Cardinality | Cross-Filter | Active? |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **Order -> Items** | `ORDERS[order_id]` | `ORDER_ITEMS[order_id]` | `1 : *` | Single | Yes |
| **Order Item -> Returns** | `ORDER_ITEMS[order_item_id]` | `RETURNS[order_item_id]` | `1 : *` | Single | Yes |
| **Calendar -> Orders** | `DIM_CALENDAR[Date]` | `ORDERS[order_date]` | `1 : *` | Single | Yes |
| **Calendar -> Returns** | `DIM_CALENDAR[Date]` | `RETURNS[return_date]` | `1 : *` | Single | **No** (via `USERELATIONSHIP`) |

*Disconnected Audit Tables (for Page 6 Data Quality):* `ORPHAN_RETURNS_AUDIT` (`20` rows), `DUPLICATE_RETURNS_AUDIT` (`8` rows), `EXCESS_RETURNS_AUDIT` (`15` rows).

---

## 2. Page-by-Page Layout Specification (Matching Phase 5A Task 3)

### Page 1: Executive Overview
- **Top Slicers:** `DIM_CALENDAR[Year]`, `ORDER_ITEMS[category]`, `RETURNS[return_status]`.
- **KPI Cards (2 × 4 Grid):** `[Total Orders]` (`2,800`), `[Total Order Items]` (`4,946`), `[Units Ordered]` (`12,045`), `[Units Returned]` (`673`), `[Quantity Return Rate %]` (`5.59%`), `[Order Return Incidence %]` (`13.14%`), `[Gross Sales USD]` (`$1,641,256.91`), `[Total Valid Refunds USD]` (`$126,723.92`).
- **Visuals:**
  - *Line & Clustered Column Chart:* X = `DIM_CALENDAR[MonthLabel]` (sorted by `MonthSortKey`); Column Y = `[Monthly Units Ordered]`; Line Y = `[Monthly Units Returned]`.
  - *Clustered Bar Chart:* Category (`ORDER_ITEMS[category]`) by `[Quantity Return Rate %]` descending (`Audio & Accessories` `6.91%` highest).
  - *Clustered Bar Chart:* Top 5 `RETURNS[return_reason]` by `[Units Returned]`.
  - *Donut Chart:* `RETURNS[return_status]` (`Approved: 168`, `Processed: 155`, `Refunded: 124`).

### Page 2: Product Analysis
- **Slicers:** `ORDER_ITEMS[category]`, `ORDER_ITEMS[is_benchmark_sku]`, Search slicer on `ORDER_ITEMS[product_name]`.
- **KPI Strip:** Product count (`20`), `[Units Ordered]`, `[Units Returned]`, `[Quantity Return Rate %]`, `[Gross Sales USD]`, `[Total Valid Refunds USD]`.
- **Visuals:**
  - *Clustered Bar Chart:* All 20 `ORDER_ITEMS[product_name]` sorted descending by `[Quantity Return Rate %]`.
  - *Benchmark Highlight Matrix:* Filter `ORDER_ITEMS[is_benchmark_sku] = TRUE()` showing `PRD-001` (`17.00%`), `PRD-002` (`8.00%`), `PRD-003` (`18.00%`), `PRD-004` (`4.00%`), `PRD-005` (`11.00%`).
  - *Detailed Matrix Table:* `product_id`, `product_name`, `category`, `[Units Ordered]`, `[Units Returned]`, `[Quantity Return Rate %]`, `[Gross Sales USD]`, `[Total Valid Refunds USD]`, `[Refund % of Gross Sales]`.

### Page 3: Category Analysis
- **KPI Strip:** `5` categories, `[Units Ordered]`, `[Units Returned]`, `[Quantity Return Rate %]`, `[Gross Sales USD]`, `[Total Valid Refunds USD]`.
- **Visuals:**
  - *Clustered Bar Chart:* `ORDER_ITEMS[category]` by `[Quantity Return Rate %]` (`Audio & Accessories` `6.91%`, `Computing & Displays` `6.60%`, `Mobile Accessories` `5.85%`, `Furniture & Office` `4.70%`, `Kitchen & Outdoor` `4.16%`).
  - *100% Stacked / Clustered Column Chart:* `[Gross Sales USD]` vs. `[Total Valid Refunds USD]` + `[Refund % of Gross Sales]` (`Computing & Displays` highest dollar refund exposure at `11.27%`).
  - *Donut Chart:* `[Category Share of Returned Units %]`.
  - *Matrix Drilldown:* `category` -> `product_name` showing SKU drivers inside each category.

### Page 4: Return Reasons
- **KPI Strip:** Distinct reasons (`7`), `[Units Returned]` (`673`), `[Valid Return Events]` (`447`), `[Avg Returned Units per Event]` (`1.51`).
- **Visuals:**
  - *Clustered Bar Chart:* All 7 `RETURNS[return_reason]` sorted by `[Units Returned]`, Top 5 filter variant highlighted (`Wrong Item Shipped` = `104` units / `74` events / `15.45%` unit share).
  - *Donut Chart:* `RETURNS[return_reason]` by `[Reason Share of Returned Units %]`.
  - *Detailed Table:* `return_reason`, `[Units Returned]`, `[Valid Return Events]`, `[Reason Share of Returned Units %]`, `[Reason Share of Return Events %]`, `[Total Valid Refunds USD]`.

### Page 5: Monthly Trends
- **Slicers:** `ORDER_ITEMS[category]`, `RETURNS[return_status]`.
- **KPI Strip:** Analyzed Months (`13`), `[Units Ordered]`, `[Units Returned]`, `[Quantity Return Rate %]`, `[Valid Return Events]`, `[Total Valid Refunds USD]`.
- **Visuals:**
  - *Clustered Column Chart:* X = `DIM_CALENDAR[MonthYM]`; Y1 = `[Monthly Units Ordered]`; Y2 = `[Monthly Units Returned]`. Explicitly preserves **2026-01** (`0` ordered units, `6` spillover returned units, `4` events).
  - *Line Chart:* `[Monthly Return-to-Order Ratio %]` — uses `DIVIDE(..., ..., BLANK())` so **2026-01** displays a break/gap rather than `0%`.
  - *Combo Chart:* `[Monthly Refunds USD]` (columns) + `[Cumulative Refunds Running USD]` (line reaching `$126,723.92`).
  - *Chronological Table:* `MonthYM`, `[Monthly Units Ordered]`, `[Monthly Units Returned]`, `[Monthly Return-to-Order Ratio %]`, `[Monthly Return Events]`, `[Gross Sales USD]`, `[Monthly Refunds USD]`, `[MoM Refund Change USD]`.

### Page 6: Data Quality
- **KPI Cards (Reconciliation Strip):** `[Total Raw Return Records]` (`490`), `[Valid Returns Retained]` (`447`), `[Orphan Return Records]` (`20`), `[Duplicate Return Records]` (`8`), `[Excess Return Records]` (`15`), `[Invalid Return Records]` (`0`), `[Valid Return Retention Rate %]` (`91.22%`).
- **Visuals:**
  - *Funnel / Stacked Bar:* Disposition split (`447 + 20 + 8 + 15 + 0 = 490`).
  - *Clustered Bar:* `ORPHAN_RETURNS_AUDIT[audit_reason]` (`MISSING_ORDER_ITEM_ID: 7`, `UNMATCHED_ORDER_ID: 7`, `UNMATCHED_ORDER_ITEM_ID: 6`).
  - *Exception Audit Tables:* Full drillable tables for `ORPHAN_RETURNS_AUDIT` (`20`), `DUPLICATE_RETURNS_AUDIT` (`8`), and `EXCESS_RETURNS_AUDIT` (`15`, `[Excess Units Quarantined] = 53`).

---

## 3. Build Steps in Power BI Desktop
1. Open Power BI Desktop -> **Transform data** -> create parameter `pCleanedDataFolder` pointing to `analytics\data\cleaned`.
2. Paste queries from `power_query_m_scripts.pq` and click **Close & Apply**.
3. Configure Model View relationships matching Section 1 (`DIM_CALENDAR[Date] -> RETURNS[return_date]` set to **Inactive**).
4. Create all measures from `dax_measures.dax`.
5. **View -> Themes -> Browse for themes** -> import `nivara_powerbi_theme.json`.
6. Assemble Pages 1–6 per Section 2 and validate all KPIs against `verify_powerbi_measures.py`.

---

## 4. Validation Status & Remaining External Steps

- **Completed and Tested:** Underlying Phase 3 cleaned CSVs (`orders_cleaned.csv`, `order_items_cleaned.csv`, `returns_cleaned.csv`, and audit exception CSVs) plus matching 6-tab ClaimLens UI implementation.
- **Completed but Tested Offline Only:** Custom theme JSON (`nivara_powerbi_theme.json`), parameterized Power Query M scripts (`power_query_m_scripts.pq` verified 1:1 against CSV headers/column counts `[12, 8, 13, 12, 12, 15]`), DAX measures (`dax_measures.dax` incl. `USERELATIONSHIP` & Jan 2026 `BLANK()`), and 6-page layout spec validated offline via `verify_powerbi_measures.py`.
- **Pending External Validation:** No Power BI Desktop binary (`PBIDesktop.exe` / Windows Store Appx) is present on this Windows host; building/saving the `.pbix` binary, confirming interactive cross-filtering across slicers/pages, and capturing Power BI screenshots remain pending external execution in Power BI Desktop.
