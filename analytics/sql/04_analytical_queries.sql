-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 04: Core Analytical SQL Queries (1 through 13)
-- Note: All item/product/category joins pre-aggregate RETURNS at order_item_id
--       grain to guarantee zero join multiplication.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Query 1: Total Orders and Total Order Items
-- -----------------------------------------------------------------------------
SELECT
    (SELECT COUNT(*) FROM ORDERS)      AS total_orders,
    (SELECT COUNT(*) FROM ORDER_ITEMS) AS total_order_items,
    ROUND(
        (SELECT COUNT(*) FROM ORDER_ITEMS) * 1.0 /
        NULLIF((SELECT COUNT(*) FROM ORDERS), 0),
        2
    ) AS avg_items_per_order
FROM DUAL;

-- -----------------------------------------------------------------------------
-- Query 2: Total Units Ordered and Total Valid Units Returned
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT
    SUM(oi.quantity_ordered)           AS total_units_ordered,
    SUM(NVL(ar.valid_qty_returned, 0)) AS total_valid_units_returned
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id;

-- -----------------------------------------------------------------------------
-- Query 3: Overall Quantity Return Rate (%)
-- Formula: (Valid Quantity Returned / Total Quantity Ordered) * 100
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT
    SUM(oi.quantity_ordered)           AS total_units_ordered,
    SUM(NVL(ar.valid_qty_returned, 0)) AS total_valid_units_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    ) AS overall_quantity_return_rate_pct
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id;

-- -----------------------------------------------------------------------------
-- Query 4: Order Return Incidence (%)
-- Distinct orders experiencing >= 1 valid return / Total distinct orders
-- -----------------------------------------------------------------------------
WITH returned_orders AS (
    SELECT DISTINCT order_id
    FROM RETURNS
)
SELECT
    COUNT(DISTINCT o.order_id)  AS total_orders,
    COUNT(DISTINCT ro.order_id) AS orders_with_valid_returns,
    ROUND(
        COUNT(DISTINCT ro.order_id) * 100.0 /
        NULLIF(COUNT(DISTINCT o.order_id), 0),
        2
    ) AS order_return_incidence_pct
FROM ORDERS o
LEFT JOIN returned_orders ro ON o.order_id = ro.order_id;

-- -----------------------------------------------------------------------------
-- Query 5: Gross Sales and Total Valid Refunds (USD)
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(refund_amount) AS valid_refund_amount
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT
    ROUND(SUM(oi.line_total), 2)                     AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)    AS total_valid_refunds_usd,
    ROUND(
        SUM(NVL(ar.valid_refund_amount, 0)) * 100.0 /
        NULLIF(SUM(oi.line_total), 0),
        2
    ) AS overall_refund_rate_pct
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id;

-- -----------------------------------------------------------------------------
-- Query 6: Product-Wise Return Rates (All 20 Products)
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned,
        SUM(refund_amount)     AS valid_refund_amount
    FROM RETURNS
    GROUP BY order_item_id
),
prod_reason_ranked AS (
    SELECT
        oi.product_id,
        r.return_reason,
        ROW_NUMBER() OVER (
            PARTITION BY oi.product_id
            ORDER BY SUM(r.quantity_returned) DESC, COUNT(r.return_id) DESC, r.return_reason ASC
        ) AS rn
    FROM RETURNS r
    JOIN ORDER_ITEMS oi ON r.order_item_id = oi.order_item_id
    GROUP BY oi.product_id, r.return_reason
)
SELECT
    oi.product_id,
    oi.product_name,
    oi.category,
    COUNT(DISTINCT oi.order_id)                                              AS total_orders_count,
    COUNT(oi.order_item_id)                                                  AS total_order_items,
    SUM(oi.quantity_ordered)                                                 AS total_quantity_ordered,
    COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                        THEN oi.order_id END)                                AS returned_orders_count,
    SUM(NVL(ar.valid_qty_returned, 0))                                       AS total_quantity_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                        AS quantity_return_rate_pct,
    ROUND(
        COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                            THEN oi.order_id END) * 100.0 /
        NULLIF(COUNT(DISTINCT oi.order_id), 0),
        2
    )                                                                        AS order_return_incidence_pct,
    ROUND(SUM(oi.line_total), 2)                                             AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                            AS total_refund_amount_usd,
    ROUND(
        SUM(NVL(ar.valid_refund_amount, 0)) * 100.0 /
        NULLIF(SUM(oi.line_total), 0),
        2
    )                                                                        AS refund_rate_pct,
    NVL(MAX(pr.return_reason), 'None')                                       AS top_return_reason
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
LEFT JOIN prod_reason_ranked pr ON oi.product_id = pr.product_id AND pr.rn = 1
GROUP BY oi.product_id, oi.product_name, oi.category
ORDER BY oi.product_id;

-- -----------------------------------------------------------------------------
-- Query 7: Category-Wise Quantity-Weighted Return Rates
-- Strictly uses SUM(returned) / SUM(ordered), never AVG(product_rate)
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned,
        SUM(refund_amount)     AS valid_refund_amount
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT
    oi.category,
    COUNT(DISTINCT oi.product_id)                                            AS total_products,
    COUNT(DISTINCT oi.order_id)                                              AS total_orders_count,
    SUM(oi.quantity_ordered)                                                 AS total_quantity_ordered,
    COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                        THEN oi.order_id END)                                AS returned_orders_count,
    SUM(NVL(ar.valid_qty_returned, 0))                                       AS total_quantity_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                        AS quantity_return_rate_pct,
    ROUND(
        COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                            THEN oi.order_id END) * 100.0 /
        NULLIF(COUNT(DISTINCT oi.order_id), 0),
        2
    )                                                                        AS order_return_incidence_pct,
    ROUND(SUM(oi.line_total), 2)                                             AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                            AS total_refund_amount_usd,
    ROUND(
        SUM(NVL(ar.valid_refund_amount, 0)) * 100.0 /
        NULLIF(SUM(oi.line_total), 0),
        2
    )                                                                        AS refund_rate_pct
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
GROUP BY oi.category
ORDER BY quantity_return_rate_pct DESC, oi.category ASC;

-- -----------------------------------------------------------------------------
-- Query 8: Top 5 Return Reasons (Ranked by Units Returned & Event Count)
-- -----------------------------------------------------------------------------
SELECT
    ROW_NUMBER() OVER (
        ORDER BY SUM(quantity_returned) DESC, COUNT(return_id) DESC, return_reason ASC
    )                                                                        AS reason_rank,
    return_reason,
    COUNT(return_id)                                                         AS return_event_count,
    SUM(quantity_returned)                                                   AS total_units_returned,
    ROUND(SUM(refund_amount), 2)                                             AS total_refund_amount_usd,
    ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2)       AS share_of_return_events_pct,
    ROUND(SUM(quantity_returned) * 100.0 / SUM(SUM(quantity_returned)) OVER (), 2) AS share_of_returned_units_pct
FROM RETURNS
GROUP BY return_reason
ORDER BY total_units_returned DESC, return_event_count DESC, return_reason ASC
FETCH FIRST 5 ROWS ONLY;

-- -----------------------------------------------------------------------------
-- Query 9: Highest-Return Products (Top 10 Ranked by Quantity Return Rate)
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned,
        SUM(refund_amount)     AS valid_refund_amount
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT
    DENSE_RANK() OVER (
        ORDER BY ROUND(SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 / NULLIF(SUM(oi.quantity_ordered), 0), 2) DESC
    )                                                                        AS return_rate_rank,
    oi.product_id,
    oi.product_name,
    oi.category,
    SUM(oi.quantity_ordered)                                                 AS total_quantity_ordered,
    SUM(NVL(ar.valid_qty_returned, 0))                                       AS total_quantity_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                        AS quantity_return_rate_pct,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                            AS total_refund_amount_usd
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
GROUP BY oi.product_id, oi.product_name, oi.category
ORDER BY quantity_return_rate_pct DESC, total_quantity_returned DESC
FETCH FIRST 10 ROWS ONLY;

-- -----------------------------------------------------------------------------
-- Query 10: Monthly Return Trends (Orders vs. Returns by Calendar Month)
-- Separately aggregates orders/units by order_date and returns by return_date
-- -----------------------------------------------------------------------------
WITH monthly_orders AS (
    SELECT
        TO_CHAR(o.order_date, 'YYYY-MM') AS month_ym,
        COUNT(DISTINCT o.order_id)       AS orders_placed,
        SUM(oi.quantity_ordered)         AS units_ordered,
        ROUND(SUM(oi.line_total), 2)     AS gross_sales_usd
    FROM ORDERS o
    JOIN ORDER_ITEMS oi ON o.order_id = oi.order_id
    GROUP BY TO_CHAR(o.order_date, 'YYYY-MM')
),
monthly_returns AS (
    SELECT
        TO_CHAR(return_date, 'YYYY-MM') AS month_ym,
        COUNT(return_id)                AS return_events,
        SUM(quantity_returned)          AS units_returned,
        ROUND(SUM(refund_amount), 2)    AS refund_amount_usd
    FROM RETURNS
    GROUP BY TO_CHAR(return_date, 'YYYY-MM')
)
SELECT
    COALESCE(mo.month_ym, mr.month_ym)       AS month_ym,
    NVL(mo.orders_placed, 0)                 AS orders_placed,
    NVL(mo.units_ordered, 0)                 AS units_ordered,
    NVL(mr.return_events, 0)                 AS return_events,
    NVL(mr.units_returned, 0)                AS units_returned,
    ROUND(
        NVL(mr.units_returned, 0) * 100.0 /
        NULLIF(NVL(mo.units_ordered, 0), 0),
        2
    )                                        AS monthly_return_to_order_ratio_pct,
    NVL(mo.gross_sales_usd, 0)               AS gross_sales_usd,
    NVL(mr.refund_amount_usd, 0)             AS refund_amount_usd
FROM monthly_orders mo
FULL OUTER JOIN monthly_returns mr ON mo.month_ym = mr.month_ym
ORDER BY month_ym;

-- -----------------------------------------------------------------------------
-- Query 11: Monthly Refund Trends (Cumulative & Month-over-Month Delta)
-- -----------------------------------------------------------------------------
WITH monthly_refunds AS (
    SELECT
        TO_CHAR(return_date, 'YYYY-MM') AS month_ym,
        COUNT(return_id)                AS return_events,
        SUM(quantity_returned)          AS units_returned,
        ROUND(SUM(refund_amount), 2)    AS monthly_refund_usd
    FROM RETURNS
    GROUP BY TO_CHAR(return_date, 'YYYY-MM')
)
SELECT
    month_ym,
    return_events,
    units_returned,
    monthly_refund_usd,
    ROUND(monthly_refund_usd / NULLIF(return_events, 0), 2) AS avg_refund_per_event_usd,
    SUM(monthly_refund_usd) OVER (
        ORDER BY month_ym
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    )                                                       AS cumulative_refund_running_usd,
    ROUND(
        monthly_refund_usd - LAG(monthly_refund_usd, 1) OVER (ORDER BY month_ym),
        2
    )                                                       AS mom_refund_change_usd
FROM monthly_refunds
ORDER BY month_ym;

-- -----------------------------------------------------------------------------
-- Query 12: Return Status Distribution
-- -----------------------------------------------------------------------------
SELECT
    return_status,
    COUNT(return_id)                                                  AS return_events,
    SUM(quantity_returned)                                            AS units_returned,
    ROUND(SUM(refund_amount), 2)                                      AS total_refund_amount_usd,
    ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2) AS pct_of_events
FROM RETURNS
GROUP BY return_status
ORDER BY return_events DESC, return_status ASC;

-- -----------------------------------------------------------------------------
-- Query 13: Partial and Repeated Return Analysis
-- -----------------------------------------------------------------------------
-- 13A. Return Event-Level Breakdown (Partial vs. Full, Single vs. Repeated)
SELECT
    CASE WHEN UPPER(is_partial_return)  = 'TRUE' THEN 'PARTIAL_RETURN'  ELSE 'FULL_LINE_RETURN' END AS return_completeness,
    CASE WHEN UPPER(is_repeated_return) = 'TRUE' THEN 'REPEATED_RETURN' ELSE 'SINGLE_RETURN'    END AS return_frequency,
    COUNT(return_id)                                                                                AS return_events,
    SUM(quantity_returned)                                                                          AS units_returned,
    ROUND(SUM(refund_amount), 2)                                                                    AS total_refund_usd
FROM RETURNS
GROUP BY
    CASE WHEN UPPER(is_partial_return)  = 'TRUE' THEN 'PARTIAL_RETURN'  ELSE 'FULL_LINE_RETURN' END,
    CASE WHEN UPPER(is_repeated_return) = 'TRUE' THEN 'REPEATED_RETURN' ELSE 'SINGLE_RETURN'    END
ORDER BY return_completeness, return_frequency;

-- 13B. Order-Item Grain Repeated Return Distribution (Items with 1, 2, or 3 Valid Returns)
WITH item_return_counts AS (
    SELECT
        r.order_item_id,
        oi.quantity_ordered,
        COUNT(r.return_id)       AS valid_return_events,
        SUM(r.quantity_returned) AS total_units_returned,
        ROUND(SUM(r.refund_amount), 2) AS total_refund_usd
    FROM RETURNS r
    JOIN ORDER_ITEMS oi ON r.order_item_id = oi.order_item_id
    GROUP BY r.order_item_id, oi.quantity_ordered
)
SELECT
    valid_return_events               AS return_events_per_item,
    COUNT(order_item_id)              AS order_items_count,
    SUM(quantity_ordered)             AS total_units_ordered_on_items,
    SUM(total_units_returned)         AS total_units_returned,
    ROUND(SUM(total_refund_usd), 2)   AS total_refund_usd
FROM item_return_counts
GROUP BY valid_return_events
ORDER BY valid_return_events;
