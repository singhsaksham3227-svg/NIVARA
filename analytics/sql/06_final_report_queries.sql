-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 06: Executive Reporting Queries (Consuming Views)
-- =============================================================================

-- 1. Global Executive KPI Summary
SELECT * FROM VW_GLOBAL_RETURN_KPIS;

-- 2. Mandatory Benchmark Products Verification Report (PRD-001 through PRD-005)
SELECT
    product_id,
    product_name,
    category,
    total_quantity_ordered,
    total_quantity_returned,
    quantity_return_rate_pct,
    total_refund_amount_usd,
    top_return_reason
FROM VW_PRODUCT_RETURN_ANALYSIS
WHERE product_id IN ('PRD-001', 'PRD-002', 'PRD-003', 'PRD-004', 'PRD-005')
ORDER BY product_id;

-- 3. Full Product Return Rate Leaderboard (All 20 Products, Highest Rate First)
SELECT
    product_id,
    product_name,
    category,
    total_orders_count,
    total_quantity_ordered,
    total_quantity_returned,
    quantity_return_rate_pct,
    order_return_incidence_pct,
    total_gross_sales_usd,
    total_refund_amount_usd,
    refund_rate_pct,
    top_return_reason
FROM VW_PRODUCT_RETURN_ANALYSIS
ORDER BY quantity_return_rate_pct DESC, total_quantity_returned DESC, product_id ASC;

-- 4. Category-Level Quantity-Weighted Return Performance
SELECT
    category,
    total_products,
    total_orders_count,
    total_quantity_ordered,
    total_quantity_returned,
    quantity_return_rate_pct,
    order_return_incidence_pct,
    total_gross_sales_usd,
    total_refund_amount_usd,
    refund_rate_pct
FROM VW_CATEGORY_RETURN_ANALYSIS
ORDER BY quantity_return_rate_pct DESC, category ASC;

-- 5. Top 5 Return Reasons
SELECT
    reason_rank,
    return_reason,
    return_event_count,
    total_units_returned,
    total_refund_amount_usd,
    share_of_return_events_pct,
    share_of_returned_units_pct
FROM VW_RETURN_REASON_ANALYSIS
WHERE reason_rank <= 5
ORDER BY reason_rank;

-- 6. Monthly Return & Refund Trend Report
SELECT
    month_ym,
    orders_placed,
    units_ordered,
    return_events,
    units_returned,
    monthly_return_to_order_ratio_pct,
    gross_sales_usd,
    refund_amount_usd,
    mom_refund_change_usd,
    cumulative_refund_running_usd
FROM VW_MONTHLY_RETURN_TRENDS
ORDER BY month_ym;

-- 7. Return Status Distribution
SELECT
    return_status,
    return_events,
    units_returned,
    total_refund_amount_usd,
    share_of_events_pct,
    share_of_units_pct
FROM VW_RETURN_STATUS_ANALYSIS
ORDER BY return_events DESC, return_status ASC;

-- 8. Partial & Repeated Return Patterns
SELECT
    return_completeness,
    return_frequency,
    return_events,
    units_returned,
    total_refund_usd
FROM VW_RETURN_PATTERN_ANALYSIS
ORDER BY return_completeness, return_frequency;
