-- =============================================================================
-- NIVARA Retail Product Returns & Refund Analysis
-- Phase 4, Script 01: Normalized Oracle Database Schema DDL
-- Compatible with Oracle Database 19c / 21c / 23ai
-- =============================================================================

-- Safe idempotent teardown of child-to-parent tables
BEGIN
    FOR t IN (
        SELECT table_name
        FROM user_tables
        WHERE table_name IN ('RETURNS', 'ORDER_ITEMS', 'ORDERS')
    ) LOOP
        EXECUTE IMMEDIATE 'DROP TABLE ' || t.table_name || ' CASCADE CONSTRAINTS PURGE';
    END LOOP;
END;
/

-- =============================================================================
-- 1. ORDERS (Header-Level Order Transactions)
-- Source: analytics/data/cleaned/orders_cleaned.csv (2,800 rows)
-- =============================================================================
CREATE TABLE ORDERS (
    order_id           VARCHAR2(32)   NOT NULL,
    customer_id        VARCHAR2(32)   NOT NULL,
    customer_name      VARCHAR2(128)  NOT NULL,
    customer_email     VARCHAR2(128)      NULL,
    order_date         DATE           NOT NULL,
    shipping_address   VARCHAR2(256)  NOT NULL,
    shipping_city      VARCHAR2(64)   NOT NULL,
    shipping_state     VARCHAR2(16)   NOT NULL,
    shipping_country   VARCHAR2(32)   NOT NULL,
    payment_method     VARCHAR2(32)   NOT NULL,
    order_status       VARCHAR2(32)   NOT NULL,
    total_order_amount NUMBER(12, 2)  NOT NULL,
    CONSTRAINT PK_ORDERS PRIMARY KEY (order_id),
    CONSTRAINT CHK_ORDERS_TOTAL_AMT CHECK (total_order_amount >= 0)
);

CREATE INDEX IDX_ORDERS_ORDER_DATE ON ORDERS (order_date);
CREATE INDEX IDX_ORDERS_CUSTOMER_ID ON ORDERS (customer_id);

-- =============================================================================
-- 2. ORDER_ITEMS (Line-Item Grain — Supports Multi-Product Orders)
-- Source: analytics/data/cleaned/order_items_cleaned.csv (4,946 rows)
-- =============================================================================
CREATE TABLE ORDER_ITEMS (
    order_item_id    VARCHAR2(32)   NOT NULL,
    order_id         VARCHAR2(32)   NOT NULL,
    product_id       VARCHAR2(32)   NOT NULL,
    product_name     VARCHAR2(128)  NOT NULL,
    category         VARCHAR2(64)   NOT NULL,
    quantity_ordered NUMBER(6, 0)   NOT NULL,
    unit_price       NUMBER(10, 2)  NOT NULL,
    line_total       NUMBER(12, 2)  NOT NULL,
    CONSTRAINT PK_ORDER_ITEMS PRIMARY KEY (order_item_id),
    CONSTRAINT UQ_ORDER_ITEMS_ITEM_ORDER UNIQUE (order_item_id, order_id),
    CONSTRAINT FK_ORDER_ITEMS_ORDER FOREIGN KEY (order_id)
        REFERENCES ORDERS (order_id),
    CONSTRAINT CHK_ORDER_ITEMS_QTY CHECK (quantity_ordered > 0),
    CONSTRAINT CHK_ORDER_ITEMS_PRICE CHECK (unit_price >= 0),
    CONSTRAINT CHK_ORDER_ITEMS_LINE_TOTAL CHECK (line_total >= 0)
);

CREATE INDEX IDX_ORDER_ITEMS_ORDER_ID   ON ORDER_ITEMS (order_id);
CREATE INDEX IDX_ORDER_ITEMS_PRODUCT_ID ON ORDER_ITEMS (product_id);
CREATE INDEX IDX_ORDER_ITEMS_CATEGORY   ON ORDER_ITEMS (category);

-- =============================================================================
-- 3. RETURNS (Validated Return Transactions Linked to ORDER_ITEMS)
-- Source: analytics/data/cleaned/returns_cleaned.csv (447 valid rows)
-- Note: Orphan, duplicate, and excess return anomalies are quarantined by
--       Phase 3 Python ETL into analytics/data/cleaned/*_audit.csv.
-- =============================================================================
CREATE TABLE RETURNS (
    return_id          VARCHAR2(32)   NOT NULL,
    order_id           VARCHAR2(32)   NOT NULL,
    order_item_id      VARCHAR2(32)   NOT NULL,
    product_id         VARCHAR2(32)   NOT NULL,
    return_date        DATE           NOT NULL,
    quantity_returned  NUMBER(6, 0)   NOT NULL,
    refund_amount      NUMBER(12, 2)  NOT NULL,
    return_reason      VARCHAR2(64)   NOT NULL,
    return_status      VARCHAR2(32)   NOT NULL,
    notes              VARCHAR2(512)      NULL,
    classification     VARCHAR2(32)   NOT NULL,
    is_partial_return  VARCHAR2(5)    NOT NULL,
    is_repeated_return VARCHAR2(5)    NOT NULL,
    CONSTRAINT PK_RETURNS PRIMARY KEY (return_id),
    CONSTRAINT FK_RETURNS_ORDER FOREIGN KEY (order_id)
        REFERENCES ORDERS (order_id),
    CONSTRAINT FK_RETURNS_ORDER_ITEM_PAIR FOREIGN KEY (order_item_id, order_id)
        REFERENCES ORDER_ITEMS (order_item_id, order_id),
    CONSTRAINT CHK_RETURNS_QTY CHECK (quantity_returned > 0),
    CONSTRAINT CHK_RETURNS_REFUND CHECK (refund_amount >= 0),
    CONSTRAINT CHK_RETURNS_CLASS CHECK (classification = 'VALID_RETURN'),
    CONSTRAINT CHK_RETURNS_PARTIAL CHECK (UPPER(is_partial_return) IN ('TRUE', 'FALSE')),
    CONSTRAINT CHK_RETURNS_REPEATED CHECK (UPPER(is_repeated_return) IN ('TRUE', 'FALSE'))
);

CREATE INDEX IDX_RETURNS_ITEM_ORDER  ON RETURNS (order_item_id, order_id);
CREATE INDEX IDX_RETURNS_ORDER_ID    ON RETURNS (order_id);
CREATE INDEX IDX_RETURNS_RETURN_DATE   ON RETURNS (return_date);
CREATE INDEX IDX_RETURNS_REASON        ON RETURNS (return_reason);
CREATE INDEX IDX_RETURNS_STATUS        ON RETURNS (return_status);

COMMIT;
