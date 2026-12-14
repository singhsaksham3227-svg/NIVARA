# E-Commerce Product Returns Data Dictionary
## Dataset Specification & Schema Reference

---

## Table 1: `orders_raw.csv`

Represents header-level order transactions placed by e-commerce customers.

| Column Name | Logical Data Type | Oracle SQL Type | Nullable? | Key Type | Description & Business Rules | Example Values |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `order_id` | String | `VARCHAR2(32)` | No | PK | Unique identifier for the customer purchase order. Formatted as `ORD-XXXXX`. | `ORD-10001`, `ORD-12450` |
| `customer_id` | String | `VARCHAR2(32)` | No | - | Unique identifier of the purchasing customer account. | `CUST-1042`, `CUST-3211` |
| `customer_name` | String | `VARCHAR2(128)` | No | - | Customer's full name. Contains occasional leading/trailing whitespace to simulate real dirty data. | `"James Wilson"`, `"  Emma Thompson  "` |
| `customer_email` | String | `VARCHAR2(128)` | Yes | - | Customer's registered email address. May be blank/empty (~3% of records) to simulate guest checkouts. | `james.wilson@example.com`, `""` |
| `order_date` | Date / String | `VARCHAR2(32)` $\rightarrow$ `DATE` | No | - | Date on which the order was placed. Primarily ISO `YYYY-MM-DD`, with occasional dirty entries in `DD/MM/YYYY`. | `2025-03-14`, `14/03/2025` |
| `shipping_address` | String | `VARCHAR2(256)` | No | - | Delivery street address. | `412 Market Street`, `788 Pine Avenue` |
| `shipping_city` | String | `VARCHAR2(64)` | No | - | Destination delivery metropolitan area. | `Seattle`, `Austin`, `Chicago` |
| `shipping_state` | String | `VARCHAR2(8)` | No | - | Two-letter state postal abbreviation. | `WA`, `TX`, `IL`, `CA` |
| `shipping_country` | String | `VARCHAR2(16)` | No | - | ISO country identifier. Default: `USA`. | `USA` |
| `payment_method` | String | `VARCHAR2(32)` | No | - | Payment instrument utilized. Contains occasional lowercase/uppercase inconsistencies. | `Credit Card`, `credit card`, `PayPal`, `Apple Pay` |
| `order_status` | String | `VARCHAR2(32)` | No | - | Lifecycle fulfillment state. | `Delivered`, `Shipped`, `Completed` |
| `total_order_amount` | Decimal | `NUMBER(10,2)` | No | - | Total monetary purchase price across all line items in USD. Equal to the sum of line totals. | `199.99`, `748.98`, `1249.50` |

---

## Table 2: `order_items_raw.csv`

Represents itemized line entries within an order, linking specific product SKUs to order headers.

| Column Name | Logical Data Type | Oracle SQL Type | Nullable? | Key Type | Description & Business Rules | Example Values |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `order_item_id` | String | `VARCHAR2(32)` | No | PK | Globally unique line-item reference. Formatted as `ITM-XXXXX`. | `ITM-20001`, `ITM-24899` |
| `order_id` | String | `VARCHAR2(32)` | No | FK | References parent order in `orders_raw.csv`. | `ORD-10001`, `ORD-11500` |
| `product_id` | String | `VARCHAR2(32)` | No | - | Product catalog Stock Keeping Unit (SKU). | `PRD-001`, `PRD-002`, `PRD-014` |
| `product_name` | String | `VARCHAR2(128)` | No | - | Official display name of the catalog item. | `Apex Pro Noise-Cancelling Headphones` |
| `category` | String | `VARCHAR2(64)` | No | - | Product merchandise hierarchy classification. | `Audio & Accessories`, `Computing & Displays` |
| `quantity_ordered` | Integer | `NUMBER(5,0)` | No | - | Number of units purchased in this line item ($\ge 1$). | `1`, `2`, `3`, `4` |
| `unit_price` | Decimal | `NUMBER(10,2)` | No | - | Base retail price per single unit in USD. | `199.99`, `34.99`, `699.00` |
| `line_total` | Decimal | `NUMBER(10,2)` | No | - | Extended line value: $\text{quantity\_ordered} \times \text{unit\_price}$. | `199.99`, `399.98`, `1398.00` |

---

## Table 3: `returns_raw.csv`

Represents post-sale return transactions submitted by customers or logged by returns logistics depots.

| Column Name | Logical Data Type | Oracle SQL Type | Nullable? | Key Type | Description & Business Rules | Example Values |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `return_id` | String | `VARCHAR2(32)` | No | PK / Non-Unique in Raw | Unique return transaction ID. Formatted as `RET-XXXXX`. Contains 8 duplicate records in raw data to simulate gateway retry duplicates. | `RET-50001`, `RET-ORPHAN-0001` |
| `order_id` | String | `VARCHAR2(32)` | Yes | FK / Unmatched | Order reference provided during return intake. Can be corrupted or non-existent in orphan test cases. | `ORD-10042`, `ORD-ORPHAN-FAKE-1` |
| `order_item_id` | String | `VARCHAR2(32)` | Yes | FK / Unmatched | Line-item reference linking return to exact product line. NULL or non-existent in orphan records. | `ITM-20042`, `ITM-ORPHAN-0001`, `""` |
| `product_id` | String | `VARCHAR2(32)` | No | - | Catalog SKU identified on return intake manifest. | `PRD-001`, `PRD-004`, `PRD-ORPH-001` |
| `return_date` | Date / String | `VARCHAR2(32)` $\rightarrow$ `DATE` | No | - | Timestamp when the return request was initiated. | `2025-04-02`, `2025-09-18` |
| `quantity_returned` | Integer | `NUMBER(5,0)` | No | - | Number of units submitted for return. May be $\le$ or $>$ ordered quantity depending on anomaly status. | `1`, `2`, `5` |
| `refund_amount` | Decimal | `NUMBER(10,2)` | No | - | Total refunded currency amount credited back in USD. | `199.99`, `349.50` |
| `return_reason` | String | `VARCHAR2(64)` | No | - | Customer-stated return justification. In raw data, contains casing variations (`Defective Component`, `defective component`, `DEFECTIVE COMPONENT`). | `Defective Component`, `Arrived Damaged`, `Wrong Item Shipped`, `Performance Not as Expected` |
| `return_status` | String | `VARCHAR2(32)` | No | - | Current disposition of the return claim. | `Approved`, `Processed`, `Refunded`, `Rejected` |
| `notes` | String | `VARCHAR2(512)` | Yes | - | Internal audit annotations or anomaly tags. | `"Duplicate transmission..."`, `"ORPHAN_EXCEPTION..."` |

---

## Data Cleaning & Transformation Rules (For Phase 3 ETL)

1. **Date Standardization**:
   - Parse all `order_date` and `return_date` values to unified ISO `YYYY-MM-DD` and Oracle `DATE`.
2. **Text Sanitation**:
   - Trim whitespace on `customer_name`, `category`, and `return_reason`.
   - Title-case all `return_reason` values (`defective component` $\rightarrow$ `Defective Component`).
   - Title-case all `payment_method` values (`credit card` $\rightarrow$ `Credit Card`).
3. **Deduplication**:
   - Detect identical `return_id` occurrences. Keep first instance; isolate subsequent duplicates into `duplicate_returns_audit.csv`.
4. **Orphan Separation**:
   - Left join `returns` against `order_items` on `returns.order_item_id = order_items.order_item_id`.
   - Any return where `order_items.order_item_id IS NULL` is isolated into `orphan_returns_audit.csv`.
5. **Excess Return Flagging**:
   - Sum valid returns by `order_item_id`.
   - If cumulative $\text{quantity\_returned} > \text{quantity\_ordered}$, flag as `EXCESS_RETURN_ANOMALY`.
