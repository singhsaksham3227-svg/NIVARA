-- =============================================================================
-- SQL*Loader Control File: RETURNS
-- Source: analytics/data/cleaned/returns_cleaned.csv
-- Load Order: 3 of 3 (Must run AFTER orders.ctl and order_items.ctl)
-- =============================================================================
OPTIONS (SKIP=1, ERRORS=0)
LOAD DATA
CHARACTERSET UTF8
INFILE '../../data/cleaned/returns_cleaned.csv'
BADFILE 'returns_load.bad'
DISCARDFILE 'returns_load.dsc'
APPEND
INTO TABLE RETURNS
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
    return_id          CHAR(32),
    order_id           CHAR(32),
    order_item_id      CHAR(32),
    product_id         CHAR(32),
    return_date        DATE "YYYY-MM-DD",
    quantity_returned  INTEGER EXTERNAL,
    refund_amount      DECIMAL EXTERNAL,
    return_reason      CHAR(64),
    return_status      CHAR(32),
    notes              CHAR(512),
    classification     CHAR(32),
    is_partial_return  CHAR(5),
    is_repeated_return CHAR(5)
)
