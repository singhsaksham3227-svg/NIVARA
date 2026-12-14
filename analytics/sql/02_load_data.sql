-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 02: Reproducible Data Loading Guide & Post-Load Validation
-- =============================================================================
--
-- LOADING ORDER (Strict Foreign-Key Dependency Sequence):
--   Step 1: ORDERS      <- analytics/data/cleaned/orders_cleaned.csv      (2,800 rows)
--   Step 2: ORDER_ITEMS <- analytics/data/cleaned/order_items_cleaned.csv (4,946 rows)
--   Step 3: RETURNS     <- analytics/data/cleaned/returns_cleaned.csv     (  447 rows)
--
-- =============================================================================
-- OPTIONAL CLEAN-SLATE RESET (Uncomment only if reloading existing tables)
-- =============================================================================
-- DELETE FROM RETURNS;
-- DELETE FROM ORDER_ITEMS;
-- DELETE FROM ORDERS;
-- COMMIT;
-- =============================================================================

-- Ensure ISO date interpretation for interactive/SQLcl session loads
ALTER SESSION SET NLS_DATE_FORMAT = 'YYYY-MM-DD';

-- =============================================================================
-- OPTION A: Command-Line Loading via SQL*Loader (sqlldr)
-- Run from: C:\Users\singh\.gemini\antigravity\scratch\NIVARA\analytics\sql\loader
-- =============================================================================
-- sqlldr userid=USER/PASS@//HOST:1521/SERVICE control=orders.ctl      log=orders_load.log
-- sqlldr userid=USER/PASS@//HOST:1521/SERVICE control=order_items.ctl log=order_items_load.log
-- sqlldr userid=USER/PASS@//HOST:1521/SERVICE control=returns.ctl     log=returns_load.log
--
-- (Inspect *.log, *.bad, and *.dsc files after loading; zero rejected rows expected.)
-- =============================================================================

-- =============================================================================
-- OPTION B: Command-Line Loading via Oracle SQLcl (Native CSV LOAD command)
-- Run from: C:\Users\singh\.gemini\antigravity\scratch\NIVARA\analytics\sql
-- =============================================================================
-- SET LOADFORMAT CSV DELIMITER , ENCLOSURE " HEADER ON DATE_FORMAT YYYY-MM-DD
-- LOAD ORDERS      ../data/cleaned/orders_cleaned.csv
-- LOAD ORDER_ITEMS ../data/cleaned/order_items_cleaned.csv
-- LOAD RETURNS     ../data/cleaned/returns_cleaned.csv
-- COMMIT;
-- =============================================================================

-- =============================================================================
-- OPTION C: Oracle SQL Developer GUI Import (Import Data Wizard)
-- =============================================================================
-- 1. Right-click table ORDERS -> Import Data...
--    - File: analytics\data\cleaned\orders_cleaned.csv
--    - Format: csv, Encoding: UTF-8, Header: checked, Left/Right Enclosure: "
--    - Column Definition: Match by Name; for ORDER_DATE specify Format: YYYY-MM-DD
-- 2. Repeat for ORDER_ITEMS <- analytics\data\cleaned\order_items_cleaned.csv
-- 3. Repeat for RETURNS     <- analytics\data\cleaned\returns_cleaned.csv
--    (Specify Format: YYYY-MM-DD for RETURN_DATE; leave NOTES nullable)
-- =============================================================================

-- Post-Load Row-Count Verification
SELECT 'ORDERS'      AS table_name, COUNT(*) AS loaded_rows, 2800 AS expected_rows FROM ORDERS
UNION ALL
SELECT 'ORDER_ITEMS' AS table_name, COUNT(*) AS loaded_rows, 4946 AS expected_rows FROM ORDER_ITEMS
UNION ALL
SELECT 'RETURNS'     AS table_name, COUNT(*) AS loaded_rows,  447 AS expected_rows FROM RETURNS;

-- Refresh CBO Statistics after bulk load
BEGIN
    DBMS_STATS.GATHER_TABLE_STATS(OWNNAME => USER, TABNAME => 'ORDERS');
    DBMS_STATS.GATHER_TABLE_STATS(OWNNAME => USER, TABNAME => 'ORDER_ITEMS');
    DBMS_STATS.GATHER_TABLE_STATS(OWNNAME => USER, TABNAME => 'RETURNS');
END;
/
