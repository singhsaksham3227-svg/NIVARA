-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 05: Reusable Analytical Views
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. VW_GLOBAL_RETURN_KPIS
-- Single-row executive summary across all orders, items, and valid returns.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_GLOBAL_RETURN_KPIS AS
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned,
        SUM(refund_amount)     AS valid_refund_amount
    FROM RETURNS
    GROUP BY order_item_id
),
item_summary AS (
    SELECT
        COUNT(DISTINCT oi.order_id)                                           AS orders_with_items,
        COUNT(oi.order_item_id)                                               AS total_order_items,
        SUM(oi.quantity_ordered)                                              AS total_units_ordered,
        SUM(NVL(ar.valid_qty_returned, 0))                                    AS valid_units_returned,
        COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                            THEN oi.order_id END)                             AS orders_with_valid_returns,
        ROUND(SUM(oi.line_total), 2)                                          AS total_gross_sales_usd,
        ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                         AS total_valid_refunds_usd
    FROM ORDER_ITEMS oi
    LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
)
SELECT
    (SELECT COUNT(*) FROM ORDERS)                                             AS total_orders,
    s.total_order_items,
    s.total_units_ordered,
    s.valid_units_returned,
    ROUND(
        s.valid_units_returned * 100.0 /
        NULLIF(s.total_units_ordered, 0),
        2
    )                                                                         AS overall_qty_return_rate_pct,
    s.orders_with_valid_returns,
    ROUND(
        s.orders_with_valid_returns * 100.0 /
        NULLIF((SELECT COUNT(*) FROM ORDERS), 0),
        2
    )                                                                         AS order_return_incidence_pct,
    s.total_gross_sales_usd,
    s.total_valid_refunds_usd,
    ROUND(
        s.total_valid_refunds_usd * 100.0 /
        NULLIF(s.total_gross_sales_usd, 0),
        2
    )                                                                         AS overall_refund_rate_pct
FROM item_summary s;

-- -----------------------------------------------------------------------------
-- 2. VW_PRODUCT_RETURN_ANALYSIS
-- Product-level KPI view with item-grain pre-aggregation and primary reason.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_PRODUCT_RETURN_ANALYSIS AS
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS valid_qty_returned,
        SUM(refund_amount)     AS valid_refund_amount,
        COUNT(return_id)       AS valid_return_events
    FROM RETURNS
    GROUP BY order_item_id
),
prod_top_reason AS (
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
    COUNT(DISTINCT oi.order_id)                                               AS total_orders_count,
    COUNT(oi.order_item_id)                                                   AS total_order_items,
    SUM(oi.quantity_ordered)                                                  AS total_quantity_ordered,
    COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                        THEN oi.order_id END)                                 AS returned_orders_count,
    SUM(NVL(ar.valid_qty_returned, 0))                                        AS total_quantity_returned,
    SUM(NVL(ar.valid_return_events, 0))                                       AS total_return_events,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                         AS quantity_return_rate_pct,
    ROUND(
        COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                            THEN oi.order_id END) * 100.0 /
        NULLIF(COUNT(DISTINCT oi.order_id), 0),
        2
    )                                                                         AS order_return_incidence_pct,
    ROUND(SUM(oi.line_total), 2)                                              AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                             AS total_refund_amount_usd,
    ROUND(
        SUM(NVL(ar.valid_refund_amount, 0)) * 100.0 /
        NULLIF(SUM(oi.line_total), 0),
        2
    )                                                                         AS refund_rate_pct,
    NVL(MAX(ptr.return_reason), 'None')                                       AS top_return_reason
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar      ON oi.order_item_id = ar.order_item_id
LEFT JOIN prod_top_reason ptr ON oi.product_id = ptr.product_id AND ptr.rn = 1
GROUP BY oi.product_id, oi.product_name, oi.category;

-- -----------------------------------------------------------------------------
-- 3. VW_CATEGORY_RETURN_ANALYSIS
-- Quantity-weighted category return & refund performance view.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_CATEGORY_RETURN_ANALYSIS AS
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
    COUNT(DISTINCT oi.product_id)                                             AS total_products,
    COUNT(DISTINCT oi.order_id)                                               AS total_orders_count,
    SUM(oi.quantity_ordered)                                                  AS total_quantity_ordered,
    COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                        THEN oi.order_id END)                                 AS returned_orders_count,
    SUM(NVL(ar.valid_qty_returned, 0))                                        AS total_quantity_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                         AS quantity_return_rate_pct,
    ROUND(
        COUNT(DISTINCT CASE WHEN NVL(ar.valid_qty_returned, 0) > 0
                            THEN oi.order_id END) * 100.0 /
        NULLIF(COUNT(DISTINCT oi.order_id), 0),
        2
    )                                                                         AS order_return_incidence_pct,
    ROUND(SUM(oi.line_total), 2)                                              AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                             AS total_refund_amount_usd,
    ROUND(
        SUM(NVL(ar.valid_refund_amount, 0)) * 100.0 /
        NULLIF(SUM(oi.line_total), 0),
        2
    )                                                                         AS refund_rate_pct
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
GROUP BY oi.category;

-- -----------------------------------------------------------------------------
-- 4. VW_RETURN_REASON_ANALYSIS
-- Ranked breakdown of all return reasons (event counts, units, refunds, shares).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_RETURN_REASON_ANALYSIS AS
SELECT
    ROW_NUMBER() OVER (
        ORDER BY SUM(quantity_returned) DESC, COUNT(return_id) DESC, return_reason ASC
    )                                                                             AS reason_rank,
    return_reason,
    COUNT(return_id)                                                              AS return_event_count,
    SUM(quantity_returned)                                                        AS total_units_returned,
    ROUND(SUM(refund_amount), 2)                                                  AS total_refund_amount_usd,
    ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2)            AS share_of_return_events_pct,
    ROUND(SUM(quantity_returned) * 100.0 / SUM(SUM(quantity_returned)) OVER (), 2) AS share_of_returned_units_pct
FROM RETURNS
GROUP BY return_reason;

-- -----------------------------------------------------------------------------
-- 5. VW_MONTHLY_RETURN_TRENDS
-- Calendar-month order volume, return events, returned units, and refunds.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_MONTHLY_RETURN_TRENDS AS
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
    COALESCE(mo.month_ym, mr.month_ym) AS month_ym,
    NVL(mo.orders_placed, 0)           AS orders_placed,
    NVL(mo.units_ordered, 0)           AS units_ordered,
    NVL(mr.return_events, 0)           AS return_events,
    NVL(mr.units_returned, 0)          AS units_returned,
    ROUND(
        NVL(mr.units_returned, 0) * 100.0 /
        NULLIF(NVL(mo.units_ordered, 0), 0),
        2
    )                                  AS monthly_return_to_order_ratio_pct,
    NVL(mo.gross_sales_usd, 0)         AS gross_sales_usd,
    NVL(mr.refund_amount_usd, 0)       AS refund_amount_usd,
    ROUND(
        NVL(mr.refund_amount_usd, 0) -
        LAG(NVL(mr.refund_amount_usd, 0), 1) OVER (
            ORDER BY COALESCE(mo.month_ym, mr.month_ym)
        ),
        2
    )                                  AS mom_refund_change_usd,
    SUM(NVL(mr.refund_amount_usd, 0)) OVER (
        ORDER BY COALESCE(mo.month_ym, mr.month_ym)
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    )                                  AS cumulative_refund_running_usd
FROM monthly_orders mo
FULL OUTER JOIN monthly_returns mr ON mo.month_ym = mr.month_ym;

-- -----------------------------------------------------------------------------
-- 6. VW_RETURN_STATUS_ANALYSIS
-- Return transaction counts, returned units, refunds, and shares by status.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_RETURN_STATUS_ANALYSIS AS
SELECT
    return_status,
    COUNT(return_id)                                                                AS return_events,
    SUM(quantity_returned)                                                          AS units_returned,
    ROUND(SUM(refund_amount), 2)                                                    AS total_refund_amount_usd,
    ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2)              AS share_of_events_pct,
    ROUND(SUM(quantity_returned) * 100.0 / SUM(SUM(quantity_returned)) OVER (), 2)  AS share_of_units_pct
FROM RETURNS
GROUP BY return_status;

-- -----------------------------------------------------------------------------
-- 7. VW_RETURN_PATTERN_ANALYSIS
-- Partial vs. full-line and single vs. repeated return matrix at event grain.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_RETURN_PATTERN_ANALYSIS AS
SELECT
    CASE WHEN UPPER(is_partial_return)  = 'TRUE' THEN 'PARTIAL_RETURN'  ELSE 'FULL_LINE_RETURN' END AS return_completeness,
    CASE WHEN UPPER(is_repeated_return) = 'TRUE' THEN 'REPEATED_RETURN' ELSE 'SINGLE_RETURN'    END AS return_frequency,
    COUNT(return_id)                                                                                AS return_events,
    SUM(quantity_returned)                                                                          AS units_returned,
    ROUND(SUM(refund_amount), 2)                                                                    AS total_refund_usd
FROM RETURNS
GROUP BY
    CASE WHEN UPPER(is_partial_return)  = 'TRUE' THEN 'PARTIAL_RETURN'  ELSE 'FULL_LINE_RETURN' END,
    CASE WHEN UPPER(is_repeated_return) = 'TRUE' THEN 'REPEATED_RETURN' ELSE 'SINGLE_RETURN'    END;
