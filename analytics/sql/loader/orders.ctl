-- =============================================================================
-- SQL*Loader Control File: ORDERS
-- Source: analytics/data/cleaned/orders_cleaned.csv
-- Load Order: 1 of 3 (Must run BEFORE order_items.ctl and returns.ctl)
-- =============================================================================
OPTIONS (SKIP=1, ERRORS=0)
LOAD DATA
CHARACTERSET UTF8
INFILE '../../data/cleaned/orders_cleaned.csv'
BADFILE 'orders_load.bad'
DISCARDFILE 'orders_load.dsc'
APPEND
INTO TABLE ORDERS
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
    order_id           CHAR(32),
    customer_id        CHAR(32),
    customer_name      CHAR(128),
    customer_email     CHAR(128),
    order_date         DATE "YYYY-MM-DD",
    shipping_address   CHAR(256),
    shipping_city      CHAR(64),
    shipping_state     CHAR(16),
    shipping_country   CHAR(32),
    payment_method     CHAR(32),
    order_status       CHAR(32),
    total_order_amount DECIMAL EXTERNAL
)
