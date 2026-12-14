# Relational Data Model Specification
## Retail Product Returns and Refund Analysis Module

---

## 1. Architectural Overview

To resolve the architectural limitations of flat tables and accurately model retail e-commerce behavior, the data architecture separates transactions into three normalized relational entities:

1. **`ORDERS`**: Captures top-level transaction headers (order identity, customer, placement timestamp, payment method, delivery status, order monetary gross total).
2. **`ORDER_ITEMS`**: Captures line-item specifics (order reference, product catalog SKU, category, units purchased, unit selling price, line-item extended price). Supports multiple distinct products per order.
3. **`RETURNS`**: Captures individual post-sale return events. Crucially, each return line references an individual `order_item_id` rather than merely a high-level order ID. This enables exact reconciliation of returned units against purchased units per product line.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    ORDERS ||--|{ ORDER_ITEMS : "contains (1..N)"
    ORDER_ITEMS ||--o{ RETURNS : "adjudicates (0..N)"

    ORDERS {
        VARCHAR2 order_id PK "Unique Order Identifier"
        VARCHAR2 customer_id "Customer Entity ID"
        VARCHAR2 customer_name "Customer Full Name"
        VARCHAR2 customer_email "Customer Email Address"
        DATE order_date "Timestamp / Date of Purchase"
        VARCHAR2 shipping_address "Street Address"
        VARCHAR2 shipping_city "Delivery City"
        VARCHAR2 shipping_state "Delivery State Code"
        VARCHAR2 shipping_country "Country Code"
        VARCHAR2 payment_method "Payment Gateway"
        VARCHAR2 order_status "Fulfillment Lifecycle Status"
        NUMBER total_order_amount "Total Gross Order Amount (USD)"
    }

    ORDER_ITEMS {
        VARCHAR2 order_item_id PK "Unique Line Item Identifier"
        VARCHAR2 order_id FK "References ORDERS.order_id"
        VARCHAR2 product_id "Product Catalog SKU"
        VARCHAR2 product_name "Product Display Name"
        VARCHAR2 category "Product Merchandise Hierarchy"
        NUMBER quantity_ordered "Units Purchased (>= 1)"
        NUMBER unit_price "Unit Retail Price (USD)"
        NUMBER line_total "Line Extended Total (USD)"
    }

    RETURNS {
        VARCHAR2 return_id PK "Unique Return Request Identifier"
        VARCHAR2 order_id FK "Historical Order Reference"
        VARCHAR2 order_item_id FK "References ORDER_ITEMS.order_item_id"
        VARCHAR2 product_id "Returned SKU"
        DATE return_date "Timestamp of Return Request"
        NUMBER quantity_returned "Units Submitted for Return"
        NUMBER refund_amount "Settled Refund Value (USD)"
        VARCHAR2 return_reason "Standardized Return Reason"
        VARCHAR2 return_status "Approval & Settlement State"
        VARCHAR2 notes "Audit & Diagnostic Log Notes"
    }
```

---

## 3. Relational Cardinality & Integrity Mechanics

### 1. `ORDERS` to `ORDER_ITEMS` (1-to-Many)
- An order contains $1$ to $N$ item records.
- Primary Key: `ORDERS.order_id` $\rightarrow$ Foreign Key: `ORDER_ITEMS.order_id`.
- Referential Integrity: In a pristine production database, an `ORDER_ITEM` cannot exist without a parent `ORDER`.
- Line Invariant:
  $$\text{ORDERS.total\_order\_amount} = \sum_{\text{item} \in \text{order}} \text{ORDER\_ITEMS.line\_total}$$

### 2. `ORDER_ITEMS` to `RETURNS` (1-to-Zero-or-Many)
- An order item may have $0$ returns (unreturned / retained product), $1$ return (standard full or partial return), or $>1$ return (multiple incremental returns over time).
- Primary Key: `ORDER_ITEMS.order_item_id` $\rightarrow$ Foreign Key: `RETURNS.order_item_id`.
- Multiple items within the same order can be returned independently on different dates and for different reasons.

---

## 4. Join Multiplication Prevention Strategy

### The Join Multiplication Problem
If an order item is directly joined to unaggregated return rows in a query that sums order quantities, a classic 1-to-many fan-out occurs:
$$\text{If ordered}=2 \text{ and two returns exist (RET-1 qty=1, RET-2 qty=1), joining directly replicates the ordered quantity line:}$$
$$\text{Row 1: Ordered}=2, \text{Returned}=1$$
$$\text{Row 2: Ordered}=2, \text{Returned}=1$$
$$\text{Naive Sum: Ordered}=4 \text{ (INCORRECT! Real ordered is 2!)}$$

### Architectural Solution
All analytics, Python pipelines, and Oracle SQL queries must aggregate return activity at the `order_item_id` grain **before** joining to the `ORDER_ITEMS` dimension:

```sql
-- Step 1: Pre-aggregate returns at the item grain
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS total_qty_returned,
        SUM(refund_amount)     AS total_refund_settled,
        COUNT(return_id)       AS return_events_count
    FROM returns
    WHERE return_status IN ('Approved', 'Processed', 'Refunded')
      AND order_item_id IS NOT NULL
    GROUP BY order_item_id
)
-- Step 2: Safe 1-to-1 Join against order_items
SELECT
    oi.product_id,
    oi.product_name,
    oi.category,
    SUM(oi.quantity_ordered)                     AS total_units_ordered,
    SUM(NVL(ar.total_qty_returned, 0))          AS total_units_returned,
    ROUND(
        SUM(NVL(ar.total_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0), 2
    ) AS return_rate_pct
FROM order_items oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
GROUP BY oi.product_id, oi.product_name, oi.category;
```

---

## 5. Anomaly Taxonomy & Classification Rules

The data architecture classifies return transactions into five distinct categories:

| Return Classification | Condition / Rule | Real-World Business Context | Analytical Treatment |
| :--- | :--- | :--- | :--- |
| **1. Standard Valid Return** | Single return for item where $\text{quantity\_returned} \le \text{quantity\_ordered}$. | Customer returns item within policy window. | Counted in standard return rate calculations. |
| **2. Valid Partial Return** | $\text{quantity\_returned} < \text{quantity\_ordered}$ for an order line with $\text{quantity\_ordered} \ge 2$. | Customer ordered 3 shirts, returns 1 that didn't fit. | Valid return. Return rate is weighted by unit count. |
| **3. Valid Incremental (Repeated) Return** | Multiple distinct `return_id`s for the same `order_item_id` where $\sum \text{quantity\_returned} \le \text{quantity\_ordered}$. | Customer ordered 4 chairs; returned 1 on Day 3 due to wobble, then returned another 1 on Day 10. | **NOT fraudulent.** Valid split returns. Aggregate quantities cumulatively. |
| **4. Duplicate Transmission Record** | Same `return_id` appears more than once in raw intake. | Webhook retry or ingest idempotency failure from payment/warehouse system. | Deduplicate by `return_id` during ETL; isolate duplicate instances for audit logs. |
| **5. Excess-Return Anomaly** | $\sum \text{quantity\_returned} > \text{quantity\_ordered}$ for a given `order_item_id`. | Human data entry error, warehouse barcode mis-scan, or return fraud. | Flag as `ANOMALY: EXCESS_RETURN`. Exclude excess units from valid return rate denominator; report in discrepancy register. |
| **6. Orphan Return** | `order_item_id` is missing/NULL or does not exist in `ORDER_ITEMS`, or `order_id` does not exist in `ORDERS`. | Legacy platform return, third-party marketplace return, or corrupted order reference. | Isolate into `orphan_returns_audit`. Do NOT attach to product denominators; track as operational discrepancy. |

---

## 6. Benchmark Products Target Specification

| Product ID | Product Name | Category | Units Ordered | Valid Units Returned | Return Rate (%) | Dominant Return Reason |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **PRD-001** | Apex Pro Noise-Cancelling Headphones | Audio & Accessories | 500 | 85 | **17.00%** | Defective Component |
| **PRD-002** | AeroFlow Ergonomic Mesh Chair | Furniture & Office | 350 | 28 | **8.00%** | Incompatible with Existing Setup |
| **PRD-003** | UltraVision 4K OLED Smart Monitor | Computing & Displays | 400 | 72 | **18.00%** | Arrived Damaged |
| **PRD-004** | HydroPeak Thermal Travel Flask | Kitchen & Outdoor | 800 | 32 | **4.00%** | Customer Remorse / Not Needed |
| **PRD-005** | SwiftCharge 100W GaN Charging Station | Mobile Accessories | 600 | 66 | **11.00%** | Performance Not as Expected |

*All benchmark totals are verified against raw generated data.*

---

## 7. Phase 2 vs. Phase 3 Scenario-to-Record Reconciliation

During Phase 3 ETL execution on the immutable Phase 2 raw files (`490` total records in `returns_raw.csv`), the exact classification breakdown produced:
$$\text{VALID\_RETURN } (447) + \text{ORPHAN\_RETURN } (20) + \text{DUPLICATE\_RETURN } (8) + \text{EXCESS\_RETURN } (15) + \text{INVALID\_RETURN } (0) = 490$$

Three apparent count differences exist between the Phase 2 generator summary and the Phase 3 ETL classification output. Forensic audit confirms these arise from two transparent factors: **(a) scenario/item granularity vs. individual return-record counting**, and **(b) cross-step `order_item_id` overlap on non-benchmark products (`PRD-006`–`PRD-020`) during raw dataset generation** (zero overlap occurred on mandatory benchmark products `PRD-001`–`PRD-005`).

### 7.1 Reconciliation Summary Table

| Metric / Classification | Phase 2 Generator Report | Phase 3 ETL Output | Delta | Root Cause |
| :--- | :---: | :---: | :---: | :--- |
| **Partial Returns** | `195` cases | `191` `valid_partial_returns` | `-4` | 4 raw partial rows collided with prior returns on the same `order_item_id`, exceeding `quantity_ordered`, and were reclassified as `EXCESS_RETURN`. |
| **Repeated Returns** | `28` scenarios | `27` `valid_repeated_return_items` / `56` `valid_repeated_return_records` | `-1` item / `56` rows | 1 item (`ITM-20164`) had all 2 units already returned before its 2 injected repeated returns (which became excess), leaving 27 valid repeated items (`25 × 2 + 2 × 3 = 56` records). |
| **Excess Returns** | `10` injected records | `15` `EXCESS_RETURN` records | `+5` | 10 explicitly injected single-row excess records + 5 cumulative item-collision records across `PRD-006` and `PRD-009`. |
| **Orphan Returns** | `20` records | `20` `ORPHAN_RETURN` records | `0` | Exact 1:1 match. |
| **Duplicate Returns** | `8` records | `8` `DUPLICATE_RETURN` records | `0` | Exact 1:1 match. |

### 7.2 Detailed Line-by-Line Explanation

1. **Partial Returns (`195` $\rightarrow$ `191`):**
   - `returns_raw.csv` contains exactly `195` distinct, non-orphan return records where `quantity_returned < quantity_ordered`.
   - Phase 2 incremented its counter locally per generated row before cumulative item constraints were enforced.
   - Phase 3 enforced cumulative `SUM(quantity_returned) <= quantity_ordered` per `order_item_id` and flagged `4` of those `195` rows as `EXCESS_RETURN` because prior returns had already exhausted `quantity_ordered`:
     - `RET-50447` (`ITM-20117`, `PRD-009`, ordered `2`, prior `2` + attempted `1`)
     - `RET-50449` (`ITM-20123`, `PRD-006`, ordered `3`, prior `3` + attempted `1`)
     - `RET-50451` (`ITM-20164`, `PRD-006`, ordered `2`, prior `2` + attempted `1`)
     - `RET-50452` (`ITM-20164`, `PRD-006`, ordered `2`, prior `2` + attempted `1`)
   - Remaining valid partial return records: $195 - 4 = \mathbf{191}$.

2. **Repeated Returns (`28` scenarios $\rightarrow$ `27` items, `56` records):**
   - Phase 2 created `28` repeated-return scenarios: `22` on benchmark products (`PRD-001`–`PRD-005`, 2 records each) and `6` on non-benchmark products (`ITM-20059`, `ITM-20066`, `ITM-20096`, `ITM-20117`, `ITM-20123`, `ITM-20164`).
   - All `6` non-benchmark items already carried 1 baseline return record from the earlier catalog pass:
     - `ITM-20164` (`PRD-006`, ordered `2`): Its baseline return (`RET-50180`) already returned `2` units, so both injected repeated returns (`RET-50451`, `RET-50452`) became `EXCESS_RETURN`, leaving only 1 valid return on `ITM-20164` (`is_repeated_return = False`). This reduces valid repeated-return items from `28` to **`27`**.
     - `ITM-20059` (`PRD-010`, ordered `3`) and `ITM-20096` (`PRD-007`, ordered `3`): Both accommodated their baseline return (`1` unit) plus both injected split returns (`1 + 1` units) within `quantity_ordered = 3`, producing **`3`** valid return records each (`2 × 3 = 6` records).
     - The remaining `25` valid repeated-return items (`22` benchmark + `ITM-20066`, `ITM-20117`, `ITM-20123`) each retain **`2`** valid return records (`25 × 2 = 50` records).
   - Total valid repeated-return records: $50 + 6 = \mathbf{56}$.

3. **Excess Returns (`10` injected $\rightarrow$ `15` records):**
   - `10` records (`RET-50453` through `RET-50462` on `PRD-015`–`PRD-020`) were explicitly injected as excess anomalies in Phase 2.
   - `5` additional records exceeded `quantity_ordered` cumulatively due to item-level overlap between baseline returns and repeated-return generation on `PRD-006` and `PRD-009`:
     - The `4` partial records listed above (`RET-50447`, `RET-50449`, `RET-50451`, `RET-50452`), plus
     - `RET-50178` (`ITM-20066`, `PRD-006`, ordered `3`): Chronologically sorted after `RET-50443` (`2025-05-03`, qty `1`), attempting `3` units pushed cumulative returned quantity to $1 + 3 = 4 > 3$.
   - Total `EXCESS_RETURN` records isolated: $10 + 5 = \mathbf{15}$.

