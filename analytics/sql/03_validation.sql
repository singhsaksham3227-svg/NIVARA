-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 03: Data Integrity & Benchmark Reconciliation Validation
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Row-Count Validation (Must Match Phase 3 Cleaned Outputs)
-- -----------------------------------------------------------------------------
SELECT 'ORDERS'      AS table_name, COUNT(*) AS actual_rows, 2800 AS expected_rows,
       CASE WHEN COUNT(*) = 2800 THEN 'PASS' ELSE 'FAIL' END AS status
FROM ORDERS
UNION ALL
SELECT 'ORDER_ITEMS' AS table_name, COUNT(*) AS actual_rows, 4946 AS expected_rows,
       CASE WHEN COUNT(*) = 4946 THEN 'PASS' ELSE 'FAIL' END AS status
FROM ORDER_ITEMS
UNION ALL
SELECT 'RETURNS'     AS table_name, COUNT(*) AS actual_rows,  447 AS expected_rows,
       CASE WHEN COUNT(*) = 447 THEN 'PASS' ELSE 'FAIL' END AS status
FROM RETURNS;

-- -----------------------------------------------------------------------------
-- 2. Referential Integrity & Parent-Consistency Checks (Expected: 0 violations)
-- -----------------------------------------------------------------------------
SELECT 'ORPHAN_ORDER_ITEMS' AS check_name, COUNT(*) AS violation_count
FROM ORDER_ITEMS oi
LEFT JOIN ORDERS o ON oi.order_id = o.order_id
WHERE o.order_id IS NULL
UNION ALL
SELECT 'ORPHAN_RETURNS_ITEM' AS check_name, COUNT(*) AS violation_count
FROM RETURNS r
LEFT JOIN ORDER_ITEMS oi ON r.order_item_id = oi.order_item_id
WHERE oi.order_item_id IS NULL
UNION ALL
SELECT 'RETURNS_PARENT_ORDER_MISMATCH' AS check_name, COUNT(*) AS violation_count
FROM RETURNS r
JOIN ORDER_ITEMS oi ON r.order_item_id = oi.order_item_id
WHERE r.order_id <> oi.order_id;

-- -----------------------------------------------------------------------------
-- 3. Cumulative Returned Quantity Boundary Check (Expected: 0 violations)
-- -----------------------------------------------------------------------------
WITH agg_returns AS (
    SELECT
        order_item_id,
        SUM(quantity_returned) AS total_qty_returned
    FROM RETURNS
    GROUP BY order_item_id
)
SELECT COUNT(*) AS items_exceeding_ordered_qty
FROM ORDER_ITEMS oi
JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
WHERE ar.total_qty_returned > oi.quantity_ordered;

-- -----------------------------------------------------------------------------
-- 4. Global Benchmark Reconciliation (Pre-Aggregated at order_item_id Grain)
-- Expected: 2,800 orders | 4,946 items | 12,045 ordered | 673 returned | 5.59% | $126,723.92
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
    (SELECT COUNT(*) FROM ORDERS)                                            AS total_orders,
    COUNT(oi.order_item_id)                                                  AS total_order_items,
    SUM(oi.quantity_ordered)                                                 AS total_units_ordered,
    SUM(NVL(ar.valid_qty_returned, 0))                                       AS valid_units_returned,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                                                        AS overall_qty_return_rate_pct,
    ROUND(SUM(oi.line_total), 2)                                             AS total_gross_sales_usd,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2)                            AS total_valid_refunds_usd
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id;

-- -----------------------------------------------------------------------------
-- 5. Five Mandatory Benchmark Products Reconciliation
-- Expected:
--   PRD-001: 500 ordered, 85 returned, 17.00%
--   PRD-002: 350 ordered, 28 returned,  8.00%
--   PRD-003: 400 ordered, 72 returned, 18.00%
--   PRD-004: 800 ordered, 32 returned,  4.00%
--   PRD-005: 600 ordered, 66 returned, 11.00%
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
    oi.product_id,
    oi.product_name,
    oi.category,
    SUM(oi.quantity_ordered)           AS ordered_units,
    SUM(NVL(ar.valid_qty_returned, 0)) AS returned_units,
    ROUND(
        SUM(NVL(ar.valid_qty_returned, 0)) * 100.0 /
        NULLIF(SUM(oi.quantity_ordered), 0),
        2
    )                                  AS return_rate_pct,
    ROUND(SUM(NVL(ar.valid_refund_amount, 0)), 2) AS valid_refund_usd
FROM ORDER_ITEMS oi
LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
WHERE oi.product_id IN ('PRD-001', 'PRD-002', 'PRD-003', 'PRD-004', 'PRD-005')
GROUP BY oi.product_id, oi.product_name, oi.category
ORDER BY oi.product_id;

-- -----------------------------------------------------------------------------
-- 6. Automated PL/SQL Benchmark & Integrity Assertion Block
-- Raises ORA-20001..20005 if any loaded count or benchmark deviates.
-- -----------------------------------------------------------------------------
DECLARE
    v_orders          NUMBER;
    v_items           NUMBER;
    v_returns         NUMBER;
    v_units_ordered   NUMBER;
    v_units_returned  NUMBER;
    v_rate_pct        NUMBER;
    v_refunds_usd     NUMBER;
    v_excess_cnt      NUMBER;

    PROCEDURE assert_product(
        p_pid          VARCHAR2,
        p_exp_ordered  NUMBER,
        p_exp_returned NUMBER,
        p_exp_rate     NUMBER
    ) IS
        v_ord NUMBER;
        v_ret NUMBER;
        v_rt  NUMBER;
    BEGIN
        WITH agg_ret AS (
            SELECT order_item_id, SUM(quantity_returned) AS qty_ret
            FROM RETURNS
            GROUP BY order_item_id
        )
        SELECT
            SUM(oi.quantity_ordered),
            SUM(NVL(ar.qty_ret, 0)),
            ROUND(SUM(NVL(ar.qty_ret, 0)) * 100.0 / NULLIF(SUM(oi.quantity_ordered), 0), 2)
        INTO v_ord, v_ret, v_rt
        FROM ORDER_ITEMS oi
        LEFT JOIN agg_ret ar ON oi.order_item_id = ar.order_item_id
        WHERE oi.product_id = p_pid;

        IF NVL(v_ord, -1) <> p_exp_ordered
           OR NVL(v_ret, -1) <> p_exp_returned
           OR NVL(v_rt, -1) <> p_exp_rate THEN
            RAISE_APPLICATION_ERROR(
                -20005,
                'Benchmark mismatch for ' || p_pid ||
                ': got ordered=' || NVL(TO_CHAR(v_ord), 'NULL') ||
                ', returned=' || NVL(TO_CHAR(v_ret), 'NULL') ||
                ', rate=' || NVL(TO_CHAR(v_rt), 'NULL') || '%'
            );
        END IF;
    END;
BEGIN
    SELECT COUNT(*) INTO v_orders  FROM ORDERS;
    SELECT COUNT(*) INTO v_items   FROM ORDER_ITEMS;
    SELECT COUNT(*) INTO v_returns FROM RETURNS;

    IF v_orders <> 2800 OR v_items <> 4946 OR v_returns <> 447 THEN
        RAISE_APPLICATION_ERROR(
            -20001,
            'Table count mismatch: ORDERS=' || v_orders ||
            ', ORDER_ITEMS=' || v_items ||
            ', RETURNS=' || v_returns
        );
    END IF;

    WITH agg_ret AS (
        SELECT order_item_id, SUM(quantity_returned) AS qty_ret, SUM(refund_amount) AS ref_amt
        FROM RETURNS
        GROUP BY order_item_id
    )
    SELECT
        SUM(oi.quantity_ordered),
        SUM(NVL(ar.qty_ret, 0)),
        ROUND(SUM(NVL(ar.qty_ret, 0)) * 100.0 / NULLIF(SUM(oi.quantity_ordered), 0), 2),
        ROUND(SUM(NVL(ar.ref_amt, 0)), 2),
        SUM(CASE WHEN NVL(ar.qty_ret, 0) > oi.quantity_ordered THEN 1 ELSE 0 END)
    INTO v_units_ordered, v_units_returned, v_rate_pct, v_refunds_usd, v_excess_cnt
    FROM ORDER_ITEMS oi
    LEFT JOIN agg_ret ar ON oi.order_item_id = ar.order_item_id;

    IF NVL(v_excess_cnt, -1) <> 0 THEN
        RAISE_APPLICATION_ERROR(-20002, 'Detected ' || v_excess_cnt || ' order items where returned > ordered.');
    END IF;

    IF NVL(v_units_ordered, -1) <> 12045
       OR NVL(v_units_returned, -1) <> 673
       OR NVL(v_rate_pct, -1) <> 5.59
       OR NVL(v_refunds_usd, -1) <> 126723.92 THEN
        RAISE_APPLICATION_ERROR(
            -20003,
            'Global benchmark mismatch: ordered=' || NVL(TO_CHAR(v_units_ordered), 'NULL') ||
            ', returned=' || NVL(TO_CHAR(v_units_returned), 'NULL') ||
            ', rate=' || NVL(TO_CHAR(v_rate_pct), 'NULL') ||
            '%, refunds=' || NVL(TO_CHAR(v_refunds_usd), 'NULL')
        );
    END IF;

    assert_product('PRD-001', 500, 85, 17.00);
    assert_product('PRD-002', 350, 28,  8.00);
    assert_product('PRD-003', 400, 72, 18.00);
    assert_product('PRD-004', 800, 32,  4.00);
    assert_product('PRD-005', 600, 66, 11.00);

    DBMS_OUTPUT.PUT_LINE('ALL ORACLE SQL VALIDATION & BENCHMARK CHECKS PASSED.');
END;
/
