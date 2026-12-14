-- =============================================================================
-- SQL*Loader Control File: ORDER_ITEMS
-- Source: analytics/data/cleaned/order_items_cleaned.csv
-- Load Order: 2 of 3 (Must run AFTER orders.ctl and BEFORE returns.ctl)
-- =============================================================================
OPTIONS (SKIP=1, ERRORS=0)
LOAD DATA
CHARACTERSET UTF8
INFILE '../../data/cleaned/order_items_cleaned.csv'
BADFILE 'order_items_load.bad'
DISCARDFILE 'order_items_load.dsc'
APPEND
INTO TABLE ORDER_ITEMS
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
    order_item_id    CHAR(32),
    order_id         CHAR(32),
    product_id       CHAR(32),
    product_name     CHAR(128),
    category         CHAR(64),
    quantity_ordered INTEGER EXTERNAL,
    unit_price       DECIMAL EXTERNAL,
    line_total       DECIMAL EXTERNAL
)
