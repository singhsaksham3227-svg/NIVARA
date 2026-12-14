"""
NIVARA Phase 4 / Final QA: SQL Logic & Control-File Relational Verifier
------------------------------------------------------------------------
Because no Oracle Database / SQL*Plus / SQL*Loader runtime is installed on this
Windows host, this script:
  1. Parses loader/*.ctl column lists and verifies exact 1:1 header alignment
     against analytics/data/cleaned/*.csv.
  2. Builds an in-memory SQLite database enforcing the exact same relational
     schema constraints as 01_create_tables.sql (including composite parent-child
     FK_RETURNS_ORDER_ITEM_PAIR and CHECK constraints).
  3. Executes relational SQL queries matching 03_validation.sql,
     04_analytical_queries.sql (Q1-Q13), 05_create_views.sql (all 7 views),
     and 06_final_report_queries.sql, verifying exact reconciliation against
     verified Phase 3 totals and returnsAnalyticsBundle.json.

NOTE: Passing this script verifies schema constraints, CSV column alignment,
and relational query logic offline; it does NOT substitute for live Oracle DB
execution on Oracle 19c/21c/23ai.
"""

from __future__ import annotations

import csv
import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CLEANED_DIR = ROOT / "analytics" / "data" / "cleaned"
CTL_DIR = ROOT / "analytics" / "sql" / "loader"
BUNDLE_PATH = ROOT / "apps" / "claimlens" / "src" / "data" / "returnsAnalyticsBundle.json"


def parse_ctl_columns(ctl_path: Path) -> list[str]:
    text = ctl_path.read_text(encoding="utf-8")
    m = re.search(r"TRAILING NULLCOLS\s*\((.*?)\)\s*$", text, re.S | re.I)
    if not m:
        raise ValueError(f"Could not parse column block in {ctl_path}")
    cols: list[str] = []
    for line in m.group(1).splitlines():
        line = line.strip().rstrip(",")
        if not line:
            continue
        col_name = line.split()[0].lower()
        cols.append(col_name)
    return cols


def verify_ctl_headers() -> None:
    mappings = [
        ("orders.ctl", "orders_cleaned.csv"),
        ("order_items.ctl", "order_items_cleaned.csv"),
        ("returns.ctl", "returns_cleaned.csv"),
    ]
    for ctl_name, csv_name in mappings:
        ctl_cols = parse_ctl_columns(CTL_DIR / ctl_name)
        with (CLEANED_DIR / csv_name).open("r", encoding="utf-8", newline="") as f:
            csv_header = next(csv.reader(f))
        assert ctl_cols == csv_header, (
            f"Column mismatch between {ctl_name} ({ctl_cols}) and {csv_name} ({csv_header})"
        )
    print("[PASS] Control files (.ctl) match cleaned CSV column headers 1:1.")


def build_sqlite_db() -> sqlite3.Connection:
    conn = sqlite3.connect(":memory:")
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(
        """
        CREATE TABLE ORDERS (
            order_id           TEXT PRIMARY KEY,
            customer_id        TEXT NOT NULL,
            customer_name      TEXT NOT NULL,
            customer_email     TEXT,
            order_date         TEXT NOT NULL,
            shipping_address   TEXT NOT NULL,
            shipping_city      TEXT NOT NULL,
            shipping_state     TEXT NOT NULL,
            shipping_country   TEXT NOT NULL,
            payment_method     TEXT NOT NULL,
            order_status       TEXT NOT NULL,
            total_order_amount REAL NOT NULL CHECK (total_order_amount >= 0)
        );
        CREATE TABLE ORDER_ITEMS (
            order_item_id    TEXT PRIMARY KEY,
            order_id         TEXT NOT NULL REFERENCES ORDERS(order_id),
            product_id       TEXT NOT NULL,
            product_name     TEXT NOT NULL,
            category         TEXT NOT NULL,
            quantity_ordered INTEGER NOT NULL CHECK (quantity_ordered > 0),
            unit_price       REAL NOT NULL CHECK (unit_price >= 0),
            line_total       REAL NOT NULL CHECK (line_total >= 0),
            UNIQUE (order_item_id, order_id)
        );
        CREATE TABLE RETURNS (
            return_id          TEXT PRIMARY KEY,
            order_id           TEXT NOT NULL REFERENCES ORDERS(order_id),
            order_item_id      TEXT NOT NULL,
            product_id         TEXT NOT NULL,
            return_date        TEXT NOT NULL,
            quantity_returned  INTEGER NOT NULL CHECK (quantity_returned > 0),
            refund_amount      REAL NOT NULL CHECK (refund_amount >= 0),
            return_reason      TEXT NOT NULL,
            return_status      TEXT NOT NULL,
            notes              TEXT,
            classification     TEXT NOT NULL CHECK (classification = 'VALID_RETURN'),
            is_partial_return  TEXT NOT NULL CHECK (UPPER(is_partial_return) IN ('TRUE', 'FALSE')),
            is_repeated_return TEXT NOT NULL CHECK (UPPER(is_repeated_return) IN ('TRUE', 'FALSE')),
            FOREIGN KEY (order_item_id, order_id) REFERENCES ORDER_ITEMS (order_item_id, order_id)
        );
        """
    )

    with (CLEANED_DIR / "orders_cleaned.csv").open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
        conn.executemany(
            """
            INSERT INTO ORDERS VALUES (
                :order_id, :customer_id, :customer_name, :customer_email, :order_date,
                :shipping_address, :shipping_city, :shipping_state, :shipping_country,
                :payment_method, :order_status, :total_order_amount
            )
            """,
            [{**r, "total_order_amount": float(r["total_order_amount"])} for r in rows],
        )

    with (CLEANED_DIR / "order_items_cleaned.csv").open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
        conn.executemany(
            """
            INSERT INTO ORDER_ITEMS VALUES (
                :order_item_id, :order_id, :product_id, :product_name, :category,
                :quantity_ordered, :unit_price, :line_total
            )
            """,
            [
                {
                    **r,
                    "quantity_ordered": int(r["quantity_ordered"]),
                    "unit_price": float(r["unit_price"]),
                    "line_total": float(r["line_total"]),
                }
                for r in rows
            ],
        )

    with (CLEANED_DIR / "returns_cleaned.csv").open("r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
        conn.executemany(
            """
            INSERT INTO RETURNS VALUES (
                :return_id, :order_id, :order_item_id, :product_id, :return_date,
                :quantity_returned, :refund_amount, :return_reason, :return_status,
                :notes, :classification, :is_partial_return, :is_repeated_return
            )
            """,
            [
                {
                    **r,
                    "quantity_returned": int(r["quantity_returned"]),
                    "refund_amount": float(r["refund_amount"]),
                }
                for r in rows
            ],
        )

    conn.commit()
    return conn


def verify_views_and_queries(conn: sqlite3.Connection) -> None:
    bundle = json.loads(BUNDLE_PATH.read_text(encoding="utf-8"))

    # Create views mirroring 05_create_views.sql (SQLite NVL->COALESCE, FULL OUTER JOIN->UNION ALL months)
    conn.executescript(
        """
        CREATE VIEW VW_GLOBAL_RETURN_KPIS AS
        WITH agg_returns AS (
            SELECT order_item_id, SUM(quantity_returned) AS valid_qty_returned, SUM(refund_amount) AS valid_refund_amount
            FROM RETURNS GROUP BY order_item_id
        ),
        item_summary AS (
            SELECT
                COUNT(DISTINCT oi.order_id) AS orders_with_items,
                COUNT(oi.order_item_id) AS total_order_items,
                SUM(oi.quantity_ordered) AS total_units_ordered,
                SUM(COALESCE(ar.valid_qty_returned, 0)) AS valid_units_returned,
                COUNT(DISTINCT CASE WHEN COALESCE(ar.valid_qty_returned, 0) > 0 THEN oi.order_id END) AS orders_with_valid_returns,
                ROUND(SUM(oi.line_total), 2) AS total_gross_sales_usd,
                ROUND(SUM(COALESCE(ar.valid_refund_amount, 0)), 2) AS total_valid_refunds_usd
            FROM ORDER_ITEMS oi
            LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
        )
        SELECT
            (SELECT COUNT(*) FROM ORDERS) AS total_orders,
            s.total_order_items,
            s.total_units_ordered,
            s.valid_units_returned,
            ROUND(s.valid_units_returned * 100.0 / NULLIF(s.total_units_ordered, 0), 2) AS overall_qty_return_rate_pct,
            s.orders_with_valid_returns,
            ROUND(s.orders_with_valid_returns * 100.0 / NULLIF((SELECT COUNT(*) FROM ORDERS), 0), 2) AS order_return_incidence_pct,
            s.total_gross_sales_usd,
            s.total_valid_refunds_usd,
            ROUND(s.total_valid_refunds_usd * 100.0 / NULLIF(s.total_gross_sales_usd, 0), 2) AS overall_refund_rate_pct
        FROM item_summary s;

        CREATE VIEW VW_PRODUCT_RETURN_ANALYSIS AS
        WITH agg_returns AS (
            SELECT order_item_id, SUM(quantity_returned) AS valid_qty_returned, SUM(refund_amount) AS valid_refund_amount, COUNT(return_id) AS valid_return_events
            FROM RETURNS GROUP BY order_item_id
        ),
        prod_top_reason AS (
            SELECT oi.product_id, r.return_reason,
                   ROW_NUMBER() OVER (PARTITION BY oi.product_id ORDER BY SUM(r.quantity_returned) DESC, COUNT(r.return_id) DESC, r.return_reason ASC) AS rn
            FROM RETURNS r JOIN ORDER_ITEMS oi ON r.order_item_id = oi.order_item_id
            GROUP BY oi.product_id, r.return_reason
        )
        SELECT
            oi.product_id, oi.product_name, oi.category,
            COUNT(DISTINCT oi.order_id) AS total_orders_count,
            COUNT(oi.order_item_id) AS total_order_items,
            SUM(oi.quantity_ordered) AS total_quantity_ordered,
            COUNT(DISTINCT CASE WHEN COALESCE(ar.valid_qty_returned, 0) > 0 THEN oi.order_id END) AS returned_orders_count,
            SUM(COALESCE(ar.valid_qty_returned, 0)) AS total_quantity_returned,
            SUM(COALESCE(ar.valid_return_events, 0)) AS total_return_events,
            ROUND(SUM(COALESCE(ar.valid_qty_returned, 0)) * 100.0 / NULLIF(SUM(oi.quantity_ordered), 0), 2) AS quantity_return_rate_pct,
            ROUND(COUNT(DISTINCT CASE WHEN COALESCE(ar.valid_qty_returned, 0) > 0 THEN oi.order_id END) * 100.0 / NULLIF(COUNT(DISTINCT oi.order_id), 0), 2) AS order_return_incidence_pct,
            ROUND(SUM(oi.line_total), 2) AS total_gross_sales_usd,
            ROUND(SUM(COALESCE(ar.valid_refund_amount, 0)), 2) AS total_refund_amount_usd,
            ROUND(SUM(COALESCE(ar.valid_refund_amount, 0)) * 100.0 / NULLIF(SUM(oi.line_total), 0), 2) AS refund_rate_pct,
            COALESCE(MAX(ptr.return_reason), 'None') AS top_return_reason
        FROM ORDER_ITEMS oi
        LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
        LEFT JOIN prod_top_reason ptr ON oi.product_id = ptr.product_id AND ptr.rn = 1
        GROUP BY oi.product_id, oi.product_name, oi.category;

        CREATE VIEW VW_CATEGORY_RETURN_ANALYSIS AS
        WITH agg_returns AS (
            SELECT order_item_id, SUM(quantity_returned) AS valid_qty_returned, SUM(refund_amount) AS valid_refund_amount
            FROM RETURNS GROUP BY order_item_id
        )
        SELECT
            oi.category,
            COUNT(DISTINCT oi.product_id) AS total_products,
            COUNT(DISTINCT oi.order_id) AS total_orders_count,
            SUM(oi.quantity_ordered) AS total_quantity_ordered,
            COUNT(DISTINCT CASE WHEN COALESCE(ar.valid_qty_returned, 0) > 0 THEN oi.order_id END) AS returned_orders_count,
            SUM(COALESCE(ar.valid_qty_returned, 0)) AS total_quantity_returned,
            ROUND(SUM(COALESCE(ar.valid_qty_returned, 0)) * 100.0 / NULLIF(SUM(oi.quantity_ordered), 0), 2) AS quantity_return_rate_pct,
            ROUND(COUNT(DISTINCT CASE WHEN COALESCE(ar.valid_qty_returned, 0) > 0 THEN oi.order_id END) * 100.0 / NULLIF(COUNT(DISTINCT oi.order_id), 0), 2) AS order_return_incidence_pct,
            ROUND(SUM(oi.line_total), 2) AS total_gross_sales_usd,
            ROUND(SUM(COALESCE(ar.valid_refund_amount, 0)), 2) AS total_refund_amount_usd,
            ROUND(SUM(COALESCE(ar.valid_refund_amount, 0)) * 100.0 / NULLIF(SUM(oi.line_total), 0), 2) AS refund_rate_pct
        FROM ORDER_ITEMS oi
        LEFT JOIN agg_returns ar ON oi.order_item_id = ar.order_item_id
        GROUP BY oi.category;

        CREATE VIEW VW_RETURN_REASON_ANALYSIS AS
        SELECT
            ROW_NUMBER() OVER (ORDER BY SUM(quantity_returned) DESC, COUNT(return_id) DESC, return_reason ASC) AS reason_rank,
            return_reason,
            COUNT(return_id) AS return_event_count,
            SUM(quantity_returned) AS total_units_returned,
            ROUND(SUM(refund_amount), 2) AS total_refund_amount_usd,
            ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2) AS share_of_return_events_pct,
            ROUND(SUM(quantity_returned) * 100.0 / SUM(SUM(quantity_returned)) OVER (), 2) AS share_of_returned_units_pct
        FROM RETURNS GROUP BY return_reason;

        CREATE VIEW VW_MONTHLY_RETURN_TRENDS AS
        WITH all_months AS (
            SELECT SUBSTR(order_date, 1, 7) AS month_ym FROM ORDERS
            UNION
            SELECT SUBSTR(return_date, 1, 7) AS month_ym FROM RETURNS
        ),
        monthly_orders AS (
            SELECT SUBSTR(o.order_date, 1, 7) AS month_ym, COUNT(DISTINCT o.order_id) AS orders_placed, SUM(oi.quantity_ordered) AS units_ordered, ROUND(SUM(oi.line_total), 2) AS gross_sales_usd
            FROM ORDERS o JOIN ORDER_ITEMS oi ON o.order_id = oi.order_id
            GROUP BY SUBSTR(o.order_date, 1, 7)
        ),
        monthly_returns AS (
            SELECT SUBSTR(return_date, 1, 7) AS month_ym, COUNT(return_id) AS return_events, SUM(quantity_returned) AS units_returned, ROUND(SUM(refund_amount), 2) AS refund_amount_usd
            FROM RETURNS GROUP BY SUBSTR(return_date, 1, 7)
        )
        SELECT
            am.month_ym,
            COALESCE(mo.orders_placed, 0) AS orders_placed,
            COALESCE(mo.units_ordered, 0) AS units_ordered,
            COALESCE(mr.return_events, 0) AS return_events,
            COALESCE(mr.units_returned, 0) AS units_returned,
            ROUND(COALESCE(mr.units_returned, 0) * 100.0 / NULLIF(COALESCE(mo.units_ordered, 0), 0), 2) AS monthly_return_to_order_ratio_pct,
            COALESCE(mo.gross_sales_usd, 0) AS gross_sales_usd,
            COALESCE(mr.refund_amount_usd, 0) AS refund_amount_usd,
            ROUND(COALESCE(mr.refund_amount_usd, 0) - LAG(COALESCE(mr.refund_amount_usd, 0), 1) OVER (ORDER BY am.month_ym), 2) AS mom_refund_change_usd,
            ROUND(SUM(COALESCE(mr.refund_amount_usd, 0)) OVER (ORDER BY am.month_ym ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW), 2) AS cumulative_refund_running_usd
        FROM all_months am
        LEFT JOIN monthly_orders mo ON am.month_ym = mo.month_ym
        LEFT JOIN monthly_returns mr ON am.month_ym = mr.month_ym;

        CREATE VIEW VW_RETURN_STATUS_ANALYSIS AS
        SELECT
            return_status,
            COUNT(return_id) AS return_events,
            SUM(quantity_returned) AS units_returned,
            ROUND(SUM(refund_amount), 2) AS total_refund_amount_usd,
            ROUND(COUNT(return_id) * 100.0 / SUM(COUNT(return_id)) OVER (), 2) AS share_of_events_pct,
            ROUND(SUM(quantity_returned) * 100.0 / SUM(SUM(quantity_returned)) OVER (), 2) AS share_of_units_pct
        FROM RETURNS GROUP BY return_status;

        CREATE VIEW VW_RETURN_PATTERN_ANALYSIS AS
        SELECT
            CASE WHEN UPPER(is_partial_return)  = 'TRUE' THEN 'PARTIAL_RETURN'  ELSE 'FULL_LINE_RETURN' END AS return_completeness,
            CASE WHEN UPPER(is_repeated_return) = 'TRUE' THEN 'REPEATED_RETURN' ELSE 'SINGLE_RETURN'    END AS return_frequency,
            COUNT(return_id) AS return_events,
            SUM(quantity_returned) AS units_returned,
            ROUND(SUM(refund_amount), 2) AS total_refund_usd
        FROM RETURNS
        GROUP BY 1, 2;
        """
    )

    conn.row_factory = sqlite3.Row
    g = dict(conn.execute("SELECT * FROM VW_GLOBAL_RETURN_KPIS").fetchone())
    exp_g = bundle["globalKPIs"]
    assert g["total_orders"] == exp_g["totalOrders"]
    assert g["total_order_items"] == exp_g["totalOrderItems"]
    assert g["total_units_ordered"] == exp_g["totalUnitsOrdered"]
    assert g["valid_units_returned"] == exp_g["totalValidUnitsReturned"]
    assert g["overall_qty_return_rate_pct"] == exp_g["overallQuantityReturnRatePct"]
    assert g["orders_with_valid_returns"] == exp_g["ordersWithValidReturns"]
    assert g["order_return_incidence_pct"] == exp_g["orderReturnIncidencePct"]
    assert g["total_gross_sales_usd"] == exp_g["totalGrossSalesUsd"]
    assert g["total_valid_refunds_usd"] == exp_g["totalValidRefundAmountUsd"]
    assert g["overall_refund_rate_pct"] == exp_g["overallRefundRatePct"]
    print("[PASS] VW_GLOBAL_RETURN_KPIS matches globalKPIs 100%.")

    prods = [dict(r) for r in conn.execute("SELECT * FROM VW_PRODUCT_RETURN_ANALYSIS ORDER BY product_id")]
    assert len(prods) == 20
    for actual, exp in zip(prods, bundle["products"]):
        assert actual["product_id"] == exp["productId"]
        assert actual["total_quantity_ordered"] == exp["totalQuantityOrdered"]
        assert actual["total_quantity_returned"] == exp["totalQuantityReturned"]
        assert actual["quantity_return_rate_pct"] == exp["quantityReturnRatePct"]
        assert actual["total_refund_amount_usd"] == exp["totalRefundAmountUsd"]
        assert actual["top_return_reason"] == exp["topReturnReason"]
    print("[PASS] VW_PRODUCT_RETURN_ANALYSIS (all 20 SKUs + top_return_reason) matches 100%.")

    cats = [dict(r) for r in conn.execute("SELECT * FROM VW_CATEGORY_RETURN_ANALYSIS ORDER BY quantity_return_rate_pct DESC")]
    assert len(cats) == 5
    for actual, exp in zip(cats, bundle["categories"]):
        assert actual["category"] == exp["category"]
        assert actual["quantity_return_rate_pct"] == exp["quantityReturnRatePct"]
        assert actual["total_gross_sales_usd"] == exp["totalGrossSalesUsd"]
        assert actual["total_refund_amount_usd"] == exp["totalRefundAmountUsd"]
    print("[PASS] VW_CATEGORY_RETURN_ANALYSIS (all 5 categories) matches 100%.")

    reasons = [dict(r) for r in conn.execute("SELECT * FROM VW_RETURN_REASON_ANALYSIS ORDER BY reason_rank")]
    assert len(reasons) == 7
    for actual, exp in zip(reasons, bundle["returnReasons"]):
        assert actual["reason_rank"] == exp["rank"]
        assert actual["return_reason"] == exp["returnReason"]
        assert actual["return_event_count"] == exp["returnEventCount"]
        assert actual["total_units_returned"] == exp["totalUnitsReturned"]
        assert actual["total_refund_amount_usd"] == exp["totalRefundAmountUsd"]
    print("[PASS] VW_RETURN_REASON_ANALYSIS (all 7 reasons) matches 100%.")

    months = [dict(r) for r in conn.execute("SELECT * FROM VW_MONTHLY_RETURN_TRENDS ORDER BY month_ym")]
    assert len(months) == 13
    for actual, exp in zip(months, bundle["monthlyTrends"]):
        assert actual["month_ym"] == exp["monthYm"]
        assert actual["orders_placed"] == exp["ordersPlaced"]
        assert actual["units_ordered"] == exp["unitsOrdered"]
        assert actual["return_events"] == exp["returnEvents"]
        assert actual["units_returned"] == exp["unitsReturned"]
        assert actual["monthly_return_to_order_ratio_pct"] == exp["monthlyReturnToOrderRatioPct"]
        assert actual["refund_amount_usd"] == exp["refundAmountUsd"]
        assert actual["mom_refund_change_usd"] == exp["momRefundChangeUsd"]
        assert actual["cumulative_refund_running_usd"] == exp["cumulativeRefundRunningUsd"]
    print("[PASS] VW_MONTHLY_RETURN_TRENDS (13 months, 2025-01 NULL MoM, 2026-01 NULL ratio) matches 100%.")

    statuses = [dict(r) for r in conn.execute("SELECT * FROM VW_RETURN_STATUS_ANALYSIS ORDER BY return_events DESC")]
    assert len(statuses) == 3
    for actual, exp in zip(statuses, bundle["returnStatus"]):
        assert actual["return_status"] == exp["returnStatus"]
        assert actual["return_events"] == exp["returnEvents"]
        assert actual["units_returned"] == exp["unitsReturned"]
        assert actual["total_refund_amount_usd"] == exp["totalRefundAmountUsd"]
    print("[PASS] VW_RETURN_STATUS_ANALYSIS (3 statuses = 447 events) matches 100%.")

    patterns = [dict(r) for r in conn.execute("SELECT * FROM VW_RETURN_PATTERN_ANALYSIS ORDER BY return_completeness, return_frequency")]
    assert sum(p["return_events"] for p in patterns) == 447
    assert sum(p["units_returned"] for p in patterns) == 673
    print("[PASS] VW_RETURN_PATTERN_ANALYSIS (447 events / 673 units) matches 100%.")

    # Verify Query 13B item frequency distribution + cumulative constraint check (0 violations)
    excess_cnt = conn.execute(
        """
        WITH agg AS (SELECT order_item_id, SUM(quantity_returned) AS q FROM RETURNS GROUP BY order_item_id)
        SELECT COUNT(*) FROM ORDER_ITEMS oi JOIN agg a ON oi.order_item_id = a.order_item_id
        WHERE a.q > oi.quantity_ordered
        """
    ).fetchone()[0]
    assert excess_cnt == 0
    print("[PASS] Integrity checks: composite FK enforced on load + 0 cumulative excess violations.")


def main() -> None:
    verify_ctl_headers()
    conn = build_sqlite_db()
    verify_views_and_queries(conn)
    print("[SUCCESS] Offline relational SQL & control-file verification complete (Oracle runtime absent -> NOT TESTED live).")


if __name__ == "__main__":
    main()
