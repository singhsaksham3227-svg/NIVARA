"""
NIVARA Retail Product Returns & Refund Analysis — Analytics & Oracle Bridge API
-----------------------------------------------------------------------------
Lightweight, zero-external-dependency HTTP JSON API bridging:
  1. Phase 3 Python ETL verified CSV/JSON outputs (`--source verified`, default)
  2. Live Oracle Database analytical views from `analytics/sql/05_create_views.sql`
     (`--source oracle`, requires `oracledb` package + `ORACLE_USER`,
     `ORACLE_PASSWORD`, `ORACLE_DSN` environment variables; no credentials are
     ever hardcoded or logged).

Usage:
  python returns_api_server.py --port 8001 --source verified
  python returns_api_server.py --port 8001 --source oracle
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import parse_qs, urlparse

THIS_DIR = Path(__file__).resolve().parent
REPO_ROOT = THIS_DIR.parents[1]
CLEANED_DIR = REPO_ROOT / "analytics" / "data" / "cleaned"
BUNDLE_FILE = REPO_ROOT / "apps" / "claimlens" / "src" / "data" / "returnsAnalyticsBundle.json"

if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

import export_ui_bundle as exporter  # noqa: E402


class VerifiedCsvBackend:
    """Serves live-reconciled returns analytics built directly from cleaned CSVs."""

    provider_id = "python-verified-api"
    provider_label = "Phase 3 Python API (Verified CSVs)"

    def __init__(self, cleaned_dir: Path) -> None:
        self.cleaned_dir = cleaned_dir
        self._bundle = self._compute_live_bundle()

    def _compute_live_bundle(self) -> Dict[str, Any]:
        src = exporter._load_cleaned_sources(self.cleaned_dir)
        exporter._validate_phase3_invariants(src)
        kpis = src["summary_json"]["kpis"]
        products_df = src["products"]
        categories_df = src["categories"]
        returns_df = src["returns"]
        merged_df = src["merged"]
        top5_df = src["top5"]
        orders_df = src["orders"]
        items_df = src["order_items"]

        return {
            "metadata": {
                "schemaVersion": "1.0.0",
                "domain": "RETAIL_AND_ECOMMERCE_RETURNS",
                "sourcePipeline": src["dq_report"]["pipeline"],
                "exportedAt": src["dq_report"].get("generated_at") or exporter.datetime.now(exporter.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "rawInputHashesSha256": src["dq_report"]["raw_input_hashes_sha256"],
                "benchmarkProductIds": exporter.BENCHMARK_IDS,
            },
            "globalKPIs": {
                "totalOrders": int(kpis["total_orders"]),
                "totalOrderItems": int(kpis["total_order_items"]),
                "totalUnitsOrdered": int(kpis["total_units_ordered"]),
                "totalValidUnitsReturned": int(kpis["total_valid_units_returned"]),
                "overallQuantityReturnRatePct": float(kpis["overall_quantity_return_rate_pct"]),
                "ordersWithValidReturns": int(kpis["orders_with_valid_returns"]),
                "orderReturnIncidencePct": float(kpis["order_return_incidence_pct"]),
                "totalGrossSalesUsd": float(kpis["total_gross_sales_usd"]),
                "totalValidRefundAmountUsd": float(kpis["total_valid_refund_amount_usd"]),
                "overallRefundRatePct": float(kpis["overall_refund_rate_pct"]),
                "totalProducts": int(len(products_df)),
                "totalCategories": int(len(categories_df)),
            },
            "products": [
                {
                    "productId": str(row["product_id"]),
                    "productName": str(row["product_name"]),
                    "category": str(row["category"]),
                    "isBenchmark": str(row["product_id"]) in exporter.BENCHMARK_IDS,
                    "totalOrdersCount": int(row["total_orders_count"]),
                    "totalOrderItems": int(row["total_order_items"]),
                    "totalQuantityOrdered": int(row["total_quantity_ordered"]),
                    "returnedOrdersCount": int(row["returned_orders_count"]),
                    "totalQuantityReturned": int(row["total_quantity_returned"]),
                    "quantityReturnRatePct": round(float(row["quantity_return_rate_pct"]), 2),
                    "orderReturnIncidencePct": round(float(row["order_return_incidence_pct"]), 2),
                    "totalGrossSalesUsd": round(float(row["total_gross_sales_usd"]), 2),
                    "totalRefundAmountUsd": round(float(row["total_refund_amount_usd"]), 2),
                    "refundRatePct": round(float(row["refund_rate_pct"]), 2),
                    "topReturnReason": str(row["top_return_reason"]),
                }
                for _, row in products_df.iterrows()
            ],
            "categories": [
                {
                    "category": str(row["category"]),
                    "totalProducts": int(row["total_products"]),
                    "totalOrdersCount": int(row["total_orders_count"]),
                    "totalQuantityOrdered": int(row["total_quantity_ordered"]),
                    "returnedOrdersCount": int(row["returned_orders_count"]),
                    "totalQuantityReturned": int(row["total_quantity_returned"]),
                    "quantityReturnRatePct": round(float(row["quantity_return_rate_pct"]), 2),
                    "orderReturnIncidencePct": round(float(row["order_return_incidence_pct"]), 2),
                    "totalGrossSalesUsd": round(float(row["total_gross_sales_usd"]), 2),
                    "totalRefundAmountUsd": round(float(row["total_refund_amount_usd"]), 2),
                    "refundRatePct": round(float(row["refund_rate_pct"]), 2),
                }
                for _, row in categories_df.iterrows()
            ],
            "returnReasons": exporter._build_return_reasons(returns_df, top5_df),
            "monthlyTrends": exporter._build_monthly_trends(orders_df, items_df, returns_df),
            "returnStatus": exporter._build_return_status(returns_df),
            "returnPatterns": exporter._build_return_patterns(returns_df, merged_df),
            "dataQuality": exporter._build_audit_records(src),
        }

    def get_bundle(self) -> Dict[str, Any]:
        return self._bundle


class OracleViewsBackend:
    """
    Live Oracle Database adapter querying views from analytics/sql/05_create_views.sql.
    Requires `oracledb` and environment variables ORACLE_USER, ORACLE_PASSWORD, ORACLE_DSN.
    """

    provider_id = "oracle-views-api"
    provider_label = "Oracle Database Analytical Views"

    def __init__(self) -> None:
        try:
            import oracledb  # type: ignore
        except ImportError as exc:
            raise RuntimeError(
                "Oracle source requested, but the Python 'oracledb' package is not installed."
            ) from exc

        user = os.environ.get("ORACLE_USER")
        password = os.environ.get("ORACLE_PASSWORD")
        dsn = os.environ.get("ORACLE_DSN")
        if not user or not password or not dsn:
            raise RuntimeError(
                "Oracle source requested, but ORACLE_USER, ORACLE_PASSWORD, and ORACLE_DSN must be set."
            )

        self._oracledb = oracledb
        self._conn_args = {"user": user, "password": password, "dsn": dsn}
        # Also load audit metadata cleanly from cleaned files for anomaly tables not loaded into ORDERS/RETURNS
        self._dq_audit = VerifiedCsvBackend(CLEANED_DIR).get_bundle()

    def _query(self, sql: str) -> List[Dict[str, Any]]:
        with self._oracledb.connect(**self._conn_args) as conn:
            with conn.cursor() as cur:
                cur.execute(sql)
                cols = [d[0].lower() for d in cur.description]
                return [dict(zip(cols, row)) for row in cur.fetchall()]

    def get_bundle(self) -> Dict[str, Any]:
        g = self._query("SELECT * FROM VW_GLOBAL_RETURN_KPIS")[0]
        prod_rows = self._query("SELECT * FROM VW_PRODUCT_RETURN_ANALYSIS ORDER BY product_id")
        cat_rows = self._query(
            "SELECT * FROM VW_CATEGORY_RETURN_ANALYSIS ORDER BY quantity_return_rate_pct DESC, category ASC"
        )
        reason_rows = self._query("SELECT * FROM VW_RETURN_REASON_ANALYSIS ORDER BY reason_rank")
        month_rows = self._query("SELECT * FROM VW_MONTHLY_RETURN_TRENDS ORDER BY month_ym")
        status_rows = self._query(
            "SELECT * FROM VW_RETURN_STATUS_ANALYSIS ORDER BY return_events DESC, return_status ASC"
        )
        pattern_rows = self._query(
            "SELECT * FROM VW_RETURN_PATTERN_ANALYSIS ORDER BY return_completeness, return_frequency"
        )

        benchmark_set = set(exporter.BENCHMARK_IDS)
        return {
            "metadata": {
                **self._dq_audit["metadata"],
                "sourcePipeline": "Oracle Database Analytical Views (05_create_views.sql)",
            },
            "globalKPIs": {
                "totalOrders": int(g["total_orders"]),
                "totalOrderItems": int(g["total_order_items"]),
                "totalUnitsOrdered": int(g["total_units_ordered"]),
                "totalValidUnitsReturned": int(g["valid_units_returned"]),
                "overallQuantityReturnRatePct": float(g["overall_qty_return_rate_pct"]),
                "ordersWithValidReturns": int(g["orders_with_valid_returns"]),
                "orderReturnIncidencePct": float(g["order_return_incidence_pct"]),
                "totalGrossSalesUsd": float(g["total_gross_sales_usd"]),
                "totalValidRefundAmountUsd": float(g["total_valid_refunds_usd"]),
                "overallRefundRatePct": float(g["overall_refund_rate_pct"]),
                "totalProducts": len(prod_rows),
                "totalCategories": len(cat_rows),
            },
            "products": [
                {
                    "productId": r["product_id"],
                    "productName": r["product_name"],
                    "category": r["category"],
                    "isBenchmark": r["product_id"] in benchmark_set,
                    "totalOrdersCount": int(r["total_orders_count"]),
                    "totalOrderItems": int(r["total_order_items"]),
                    "totalQuantityOrdered": int(r["total_quantity_ordered"]),
                    "returnedOrdersCount": int(r["returned_orders_count"]),
                    "totalQuantityReturned": int(r["total_quantity_returned"]),
                    "quantityReturnRatePct": float(r["quantity_return_rate_pct"]),
                    "orderReturnIncidencePct": float(r["order_return_incidence_pct"]),
                    "totalGrossSalesUsd": float(r["total_gross_sales_usd"]),
                    "totalRefundAmountUsd": float(r["total_refund_amount_usd"]),
                    "refundRatePct": float(r["refund_rate_pct"]),
                    "topReturnReason": r["top_return_reason"],
                }
                for r in prod_rows
            ],
            "categories": [
                {
                    "category": r["category"],
                    "totalProducts": int(r["total_products"]),
                    "totalOrdersCount": int(r["total_orders_count"]),
                    "totalQuantityOrdered": int(r["total_quantity_ordered"]),
                    "returnedOrdersCount": int(r["returned_orders_count"]),
                    "totalQuantityReturned": int(r["total_quantity_returned"]),
                    "quantityReturnRatePct": float(r["quantity_return_rate_pct"]),
                    "orderReturnIncidencePct": float(r["order_return_incidence_pct"]),
                    "totalGrossSalesUsd": float(r["total_gross_sales_usd"]),
                    "totalRefundAmountUsd": float(r["total_refund_amount_usd"]),
                    "refundRatePct": float(r["refund_rate_pct"]),
                }
                for r in cat_rows
            ],
            "returnReasons": [
                {
                    "rank": int(r["reason_rank"]),
                    "isTop5": int(r["reason_rank"]) <= 5,
                    "returnReason": r["return_reason"],
                    "returnEventCount": int(r["return_event_count"]),
                    "totalUnitsReturned": int(r["total_units_returned"]),
                    "totalRefundAmountUsd": float(r["total_refund_amount_usd"]),
                    "shareOfReturnEventsPct": float(r["share_of_return_events_pct"]),
                    "shareOfReturnedUnitsPct": float(r["share_of_returned_units_pct"]),
                }
                for r in reason_rows
            ],
            "monthlyTrends": [
                {
                    "monthYm": r["month_ym"],
                    "ordersPlaced": int(r["orders_placed"]),
                    "unitsOrdered": int(r["units_ordered"]),
                    "returnEvents": int(r["return_events"]),
                    "unitsReturned": int(r["units_returned"]),
                    "monthlyReturnToOrderRatioPct": (
                        float(r["monthly_return_to_order_ratio_pct"])
                        if r["monthly_return_to_order_ratio_pct"] is not None
                        else None
                    ),
                    "grossSalesUsd": float(r["gross_sales_usd"]),
                    "refundAmountUsd": float(r["refund_amount_usd"]),
                    "momRefundChangeUsd": (
                        float(r["mom_refund_change_usd"])
                        if r["mom_refund_change_usd"] is not None
                        else None
                    ),
                    "cumulativeRefundRunningUsd": float(r["cumulative_refund_running_usd"]),
                }
                for r in month_rows
            ],
            "returnStatus": [
                {
                    "returnStatus": r["return_status"],
                    "returnEvents": int(r["return_events"]),
                    "unitsReturned": int(r["units_returned"]),
                    "totalRefundAmountUsd": float(r["total_refund_amount_usd"]),
                    "shareOfEventsPct": float(r["share_of_events_pct"]),
                    "shareOfUnitsPct": float(r["share_of_units_pct"]),
                }
                for r in status_rows
            ],
            "returnPatterns": {
                **self._dq_audit["returnPatterns"],
                "matrix": [
                    {
                        "returnCompleteness": r["return_completeness"],
                        "returnFrequency": r["return_frequency"],
                        "returnEvents": int(r["return_events"]),
                        "unitsReturned": int(r["units_returned"]),
                        "totalRefundUsd": float(r["total_refund_usd"]),
                    }
                    for r in pattern_rows
                ],
            },
            "dataQuality": self._dq_audit["dataQuality"],
        }


def make_handler(backend: Any) -> type[BaseHTTPRequestHandler]:
    class ReturnsApiHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _send_json(self, status: int, payload: Any) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(HTTPStatus.NO_CONTENT)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            qs = parse_qs(parsed.query)
            bundle = backend.get_bundle()

            if parsed.path == "/api/returns/health":
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "status": "ok",
                        "providerId": backend.provider_id,
                        "providerLabel": backend.provider_label,
                        "schemaVersion": bundle["metadata"]["schemaVersion"],
                    },
                )
                return

            if parsed.path == "/api/returns/bundle":
                self._send_json(HTTPStatus.OK, bundle)
                return
            if parsed.path == "/api/returns/metadata":
                self._send_json(HTTPStatus.OK, bundle["metadata"])
                return
            if parsed.path == "/api/returns/kpis":
                self._send_json(HTTPStatus.OK, bundle["globalKPIs"])
                return
            if parsed.path == "/api/returns/products":
                rows = bundle["products"]
                cat = qs.get("category", [None])[0]
                bench = qs.get("benchmarkOnly", ["false"])[0].lower() == "true"
                if cat and cat != "ALL":
                    rows = [p for p in rows if p["category"] == cat]
                if bench:
                    rows = [p for p in rows if p["isBenchmark"]]
                self._send_json(HTTPStatus.OK, rows)
                return
            if parsed.path == "/api/returns/categories":
                self._send_json(HTTPStatus.OK, bundle["categories"])
                return
            if parsed.path == "/api/returns/reasons":
                rows = bundle["returnReasons"]
                top_n = qs.get("topN", [None])[0]
                if top_n and top_n.isdigit() and int(top_n) > 0:
                    rows = rows[: int(top_n)]
                self._send_json(HTTPStatus.OK, rows)
                return
            if parsed.path == "/api/returns/monthly":
                rows = bundle["monthlyTrends"]
                year = qs.get("year", [None])[0]
                if year and year != "ALL":
                    rows = [m for m in rows if m["monthYm"].startswith(year)]
                self._send_json(HTTPStatus.OK, rows)
                return
            if parsed.path == "/api/returns/status":
                self._send_json(HTTPStatus.OK, bundle["returnStatus"])
                return
            if parsed.path == "/api/returns/patterns":
                self._send_json(HTTPStatus.OK, bundle["returnPatterns"])
                return
            if parsed.path == "/api/returns/data-quality":
                self._send_json(HTTPStatus.OK, bundle["dataQuality"])
                return

            self._send_json(HTTPStatus.NOT_FOUND, {"error": f"Unknown endpoint: {parsed.path}"})

    return ReturnsApiHandler


def main() -> None:
    parser = argparse.ArgumentParser(description="NIVARA Returns & Refunds API Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8001)
    parser.add_argument("--source", choices=["verified", "oracle"], default="verified")
    args = parser.parse_args()

    backend: Any = (
        OracleViewsBackend() if args.source == "oracle" else VerifiedCsvBackend(CLEANED_DIR)
    )
    server = ThreadingHTTPServer((args.host, args.port), make_handler(backend))
    print(f"[NIVARA] Serving {backend.provider_label} at http://{args.host}:{args.port}/api/returns")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
