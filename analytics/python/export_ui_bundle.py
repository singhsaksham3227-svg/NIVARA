# =============================================================================
# NIVARA Retail Product Returns & Refund Analysis
# Phase 5B, Stage 1: Read-Only UI JSON Bundle Exporter
#
# Reads verified Phase 3 outputs in analytics/data/cleaned/ (never modifying
# raw CSVs, cleaned CSVs, or etl_pipeline.py) and exports a validated JSON
# bundle for ClaimLens frontend consumption.
# =============================================================================

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("nivara.ui_exporter")

BENCHMARK_IDS = ["PRD-001", "PRD-002", "PRD-003", "PRD-004", "PRD-005"]


def _opt_str(val: Any) -> Optional[str]:
    """Converts empty/NaN values to None rather than misleading placeholders."""
    if pd.isna(val):
        return None
    text = str(val).strip()
    if not text or text.lower() in {"nan", "null", "none", "nat"}:
        return None
    return text


def _load_cleaned_sources(cleaned_dir: Path) -> Dict[str, Any]:
    """Loads all Phase 3 cleaned CSVs and JSON reports read-only."""
    required_files = [
        "orders_cleaned.csv",
        "order_items_cleaned.csv",
        "returns_cleaned.csv",
        "merged_returns_analysis.csv",
        "product_return_rates.csv",
        "category_return_rates.csv",
        "top_5_return_reasons.csv",
        "orphan_returns_audit.csv",
        "duplicate_returns_audit.csv",
        "excess_returns_audit.csv",
        "data_quality_report.json",
        "analytics_summary.json",
    ]
    for fname in required_files:
        fpath = cleaned_dir / fname
        if not fpath.exists():
            raise FileNotFoundError(f"Missing required Phase 3 cleaned artifact: {fpath}")

    with (cleaned_dir / "data_quality_report.json").open("r", encoding="utf-8") as f:
        dq_report = json.load(f)
    with (cleaned_dir / "analytics_summary.json").open("r", encoding="utf-8") as f:
        summary_json = json.load(f)

    return {
        "orders": pd.read_csv(cleaned_dir / "orders_cleaned.csv", dtype=str, keep_default_na=False),
        "order_items": pd.read_csv(cleaned_dir / "order_items_cleaned.csv", keep_default_na=False),
        "returns": pd.read_csv(cleaned_dir / "returns_cleaned.csv", keep_default_na=False),
        "merged": pd.read_csv(cleaned_dir / "merged_returns_analysis.csv", keep_default_na=False),
        "products": pd.read_csv(cleaned_dir / "product_return_rates.csv", keep_default_na=False),
        "categories": pd.read_csv(cleaned_dir / "category_return_rates.csv", keep_default_na=False),
        "top5": pd.read_csv(cleaned_dir / "top_5_return_reasons.csv", keep_default_na=False),
        "orphans": pd.read_csv(cleaned_dir / "orphan_returns_audit.csv", dtype=str, keep_default_na=False),
        "duplicates": pd.read_csv(cleaned_dir / "duplicate_returns_audit.csv", dtype=str, keep_default_na=False),
        "excess": pd.read_csv(cleaned_dir / "excess_returns_audit.csv", dtype=str, keep_default_na=False),
        "dq_report": dq_report,
        "summary_json": summary_json,
    }


def _validate_phase3_invariants(src: Dict[str, Any]) -> None:
    """Strictly validates all record counts, KPIs, and benchmarks before exporting."""
    orders_df = src["orders"]
    items_df = src["order_items"]
    returns_df = src["returns"]
    merged_df = src["merged"]
    products_df = src["products"]
    orphans_df = src["orphans"]
    dups_df = src["duplicates"]
    excess_df = src["excess"]
    dq = src["dq_report"]
    summary = src["summary_json"]

    # 1. Exact record counts
    assert len(orders_df) == 2800, f"Expected 2800 orders, got {len(orders_df)}"
    assert len(items_df) == 4946, f"Expected 4946 order items, got {len(items_df)}"
    assert len(returns_df) == 447, f"Expected 447 valid returns, got {len(returns_df)}"
    assert len(orphans_df) == 20, f"Expected 20 orphan returns, got {len(orphans_df)}"
    assert len(dups_df) == 8, f"Expected 8 duplicate returns, got {len(dups_df)}"
    assert len(excess_df) == 15, f"Expected 15 excess returns, got {len(excess_df)}"

    cls = dq["return_classification_breakdown"]
    assert cls["INVALID_RETURN"] == 0, f"Expected 0 invalid returns, got {cls['INVALID_RETURN']}"
    assert cls["total_reconciled"] == 490, f"Expected 490 reconciled returns, got {cls['total_reconciled']}"

    # 2. Global KPI assertions computed directly from cleaned CSVs
    units_ordered = int(items_df["quantity_ordered"].astype(int).sum())
    units_returned = int(returns_df["quantity_returned"].astype(int).sum())
    qty_rate = round(units_returned / units_ordered * 100.0, 2)
    returned_orders = int(returns_df["order_id"].nunique())
    order_incidence = round(returned_orders / len(orders_df) * 100.0, 2)
    gross_sales = round(float(items_df["line_total"].astype(float).sum()), 2)
    valid_refunds = round(float(returns_df["refund_amount"].astype(float).sum()), 2)

    assert units_ordered == 12045, f"Expected 12045 units ordered, got {units_ordered}"
    assert units_returned == 673, f"Expected 673 units returned, got {units_returned}"
    assert qty_rate == 5.59, f"Expected 5.59% quantity return rate, got {qty_rate}%"
    assert order_incidence == 13.14, f"Expected 13.14% order return incidence, got {order_incidence}%"
    assert gross_sales == 1641256.91, f"Expected $1641256.91 gross sales, got {gross_sales}"
    assert valid_refunds == 126723.92, f"Expected $126723.92 valid refunds, got {valid_refunds}"

    # Verify against analytics_summary.json
    sk = summary["kpis"]
    assert sk["total_units_ordered"] == units_ordered
    assert sk["total_valid_units_returned"] == units_returned
    assert sk["overall_quantity_return_rate_pct"] == qty_rate
    assert sk["order_return_incidence_pct"] == order_incidence
    assert sk["total_gross_sales_usd"] == gross_sales
    assert sk["total_valid_refund_amount_usd"] == valid_refunds

    # 3. Verify merged_returns_analysis has zero join multiplication
    assert merged_df["order_item_id"].is_unique, "Duplicate order_item_id in merged_returns_analysis.csv"

    # 4. Verify all 5 mandatory benchmark products against analytics_summary.json
    summary_bench = {b["product_id"]: b for b in summary["benchmark_products"]}
    assert set(summary_bench.keys()) == set(BENCHMARK_IDS), "Benchmark product list mismatch"
    for pid in BENCHMARK_IDS:
        prow = products_df[products_df["product_id"] == pid]
        assert len(prow) == 1, f"Missing or duplicate benchmark {pid} in product_return_rates.csv"
        sb = summary_bench[pid]
        assert int(prow.iloc[0]["total_quantity_ordered"]) == int(sb["total_quantity_ordered"])
        assert int(prow.iloc[0]["total_quantity_returned"]) == int(sb["total_quantity_returned"])
        assert round(float(prow.iloc[0]["quantity_return_rate_pct"]), 2) == round(
            float(sb["quantity_return_rate_pct"]), 2
        )

    logger.info("All Phase 3 invariants and benchmark assertions PASSED.")


def _build_return_reasons(returns_df: pd.DataFrame, top5_df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Computes all 7 return reasons from returns_cleaned.csv and reconciles Top 5."""
    df = returns_df.copy()
    df["quantity_returned"] = df["quantity_returned"].astype(int)
    df["refund_amount"] = df["refund_amount"].astype(float)

    grouped = (
        df.groupby("return_reason", as_index=False)
        .agg(
            return_event_count=("return_id", "count"),
            total_units_returned=("quantity_returned", "sum"),
            total_refund_amount_usd=("refund_amount", "sum"),
        )
        .sort_values(
            ["total_units_returned", "return_event_count", "return_reason"],
            ascending=[False, False, True],
        )
        .reset_index(drop=True)
    )

    total_events = int(grouped["return_event_count"].sum())
    total_units = int(grouped["total_units_returned"].sum())

    # Verify Top 5 reconciliation against top_5_return_reasons.csv
    assert len(grouped) == 7, f"Expected 7 distinct return reasons, got {len(grouped)}"
    for i in range(5):
        assert grouped.iloc[i]["return_reason"] == top5_df.iloc[i]["return_reason"], (
            f"Top 5 mismatch at rank {i + 1}"
        )

    records: List[Dict[str, Any]] = []
    for idx, row in grouped.iterrows():
        rank = idx + 1
        events = int(row["return_event_count"])
        units = int(row["total_units_returned"])
        records.append(
            {
                "rank": rank,
                "isTop5": rank <= 5,
                "returnReason": str(row["return_reason"]),
                "returnEventCount": events,
                "totalUnitsReturned": units,
                "totalRefundAmountUsd": round(float(row["total_refund_amount_usd"]), 2),
                "shareOfReturnEventsPct": round(events / total_events * 100.0, 2) if total_events else 0.0,
                "shareOfReturnedUnitsPct": round(units / total_units * 100.0, 2) if total_units else 0.0,
            }
        )
    return records


def _build_monthly_trends(
    orders_df: pd.DataFrame, items_df: pd.DataFrame, returns_df: pd.DataFrame
) -> List[Dict[str, Any]]:
    """
    Computes monthly orders, returns, and refunds from 2025-01 to 2026-01.
    Preserves null for monthlyReturnToOrderRatioPct when unitsOrdered == 0 (e.g., 2026-01).
    """
    ord_items = items_df.merge(orders_df[["order_id", "order_date"]], on="order_id", how="left")
    ord_items["month_ym"] = ord_items["order_date"].str.slice(0, 7)
    ord_items["quantity_ordered"] = ord_items["quantity_ordered"].astype(int)
    ord_items["line_total"] = ord_items["line_total"].astype(float)

    monthly_ord = (
        ord_items.groupby("month_ym", as_index=False)
        .agg(
            orders_placed=("order_id", "nunique"),
            units_ordered=("quantity_ordered", "sum"),
            gross_sales_usd=("line_total", "sum"),
        )
    )

    ret = returns_df.copy()
    ret["month_ym"] = ret["return_date"].str.slice(0, 7)
    ret["quantity_returned"] = ret["quantity_returned"].astype(int)
    ret["refund_amount"] = ret["refund_amount"].astype(float)

    monthly_ret = (
        ret.groupby("month_ym", as_index=False)
        .agg(
            return_events=("return_id", "count"),
            units_returned=("quantity_returned", "sum"),
            refund_amount_usd=("refund_amount", "sum"),
        )
    )

    combined = monthly_ord.merge(monthly_ret, on="month_ym", how="outer").sort_values("month_ym").reset_index(drop=True)

    trends: List[Dict[str, Any]] = []
    running_refund = 0.0
    prev_refund: Optional[float] = None

    for _, row in combined.iterrows():
        orders_placed = 0 if pd.isna(row["orders_placed"]) else int(row["orders_placed"])
        units_ordered = 0 if pd.isna(row["units_ordered"]) else int(row["units_ordered"])
        gross_sales = 0.0 if pd.isna(row["gross_sales_usd"]) else round(float(row["gross_sales_usd"]), 2)
        return_events = 0 if pd.isna(row["return_events"]) else int(row["return_events"])
        units_returned = 0 if pd.isna(row["units_returned"]) else int(row["units_returned"])
        refund_usd = 0.0 if pd.isna(row["refund_amount_usd"]) else round(float(row["refund_amount_usd"]), 2)

        running_refund = round(running_refund + refund_usd, 2)
        ratio_pct: Optional[float] = (
            round(units_returned / units_ordered * 100.0, 2) if units_ordered > 0 else None
        )
        mom_delta: Optional[float] = (
            round(refund_usd - prev_refund, 2) if prev_refund is not None else None
        )
        prev_refund = refund_usd

        trends.append(
            {
                "monthYm": str(row["month_ym"]),
                "ordersPlaced": orders_placed,
                "unitsOrdered": units_ordered,
                "returnEvents": return_events,
                "unitsReturned": units_returned,
                "monthlyReturnToOrderRatioPct": ratio_pct,
                "grossSalesUsd": gross_sales,
                "refundAmountUsd": refund_usd,
                "momRefundChangeUsd": mom_delta,
                "cumulativeRefundRunningUsd": running_refund,
            }
        )

    assert len(trends) == 13, f"Expected 13 months (2025-01..2026-01), got {len(trends)}"
    assert trends[0]["monthYm"] == "2025-01" and trends[-1]["monthYm"] == "2026-01"
    assert trends[-1]["monthlyReturnToOrderRatioPct"] is None, "2026-01 ratio must be null when unitsOrdered is 0"
    assert round(running_refund, 2) == 126723.92, f"Cumulative refund mismatch: {running_refund}"
    return trends


def _build_return_status(returns_df: pd.DataFrame) -> List[Dict[str, Any]]:
    """Computes return status distribution from returns_cleaned.csv."""
    df = returns_df.copy()
    df["quantity_returned"] = df["quantity_returned"].astype(int)
    df["refund_amount"] = df["refund_amount"].astype(float)

    grouped = (
        df.groupby("return_status", as_index=False)
        .agg(
            return_events=("return_id", "count"),
            units_returned=("quantity_returned", "sum"),
            total_refund_amount_usd=("refund_amount", "sum"),
        )
        .sort_values(["return_events", "return_status"], ascending=[False, True])
        .reset_index(drop=True)
    )

    total_events = int(grouped["return_events"].sum())
    total_units = int(grouped["units_returned"].sum())

    return [
        {
            "returnStatus": str(row["return_status"]),
            "returnEvents": int(row["return_events"]),
            "unitsReturned": int(row["units_returned"]),
            "totalRefundAmountUsd": round(float(row["total_refund_amount_usd"]), 2),
            "shareOfEventsPct": round(int(row["return_events"]) / total_events * 100.0, 2) if total_events else 0.0,
            "shareOfUnitsPct": round(int(row["units_returned"]) / total_units * 100.0, 2) if total_units else 0.0,
        }
        for _, row in grouped.iterrows()
    ]


def _build_return_patterns(returns_df: pd.DataFrame, merged_df: pd.DataFrame) -> Dict[str, Any]:
    """Computes partial and repeated return breakdowns matching Oracle Query 13."""
    r = returns_df.copy()
    r["quantity_returned"] = r["quantity_returned"].astype(int)
    r["refund_amount"] = r["refund_amount"].astype(float)
    r["is_partial"] = r["is_partial_return"].astype(str).str.upper() == "TRUE"
    r["is_repeated"] = r["is_repeated_return"].astype(str).str.upper() == "TRUE"

    r["completeness"] = r["is_partial"].map({True: "PARTIAL_RETURN", False: "FULL_LINE_RETURN"})
    r["frequency"] = r["is_repeated"].map({True: "REPEATED_RETURN", False: "SINGLE_RETURN"})

    matrix_df = (
        r.groupby(["completeness", "frequency"], as_index=False)
        .agg(
            return_events=("return_id", "count"),
            units_returned=("quantity_returned", "sum"),
            total_refund_usd=("refund_amount", "sum"),
        )
        .sort_values(["completeness", "frequency"])
    )

    m = merged_df.copy()
    m["valid_return_events"] = m["valid_return_events"].astype(int)
    m["quantity_ordered"] = m["quantity_ordered"].astype(int)
    m["valid_qty_returned"] = m["valid_qty_returned"].astype(int)
    m["valid_refund_amount"] = m["valid_refund_amount"].astype(float)

    returned_items = m[m["valid_return_events"] > 0]
    freq_df = (
        returned_items.groupby("valid_return_events", as_index=False)
        .agg(
            order_items_count=("order_item_id", "count"),
            total_units_ordered_on_items=("quantity_ordered", "sum"),
            total_units_returned=("valid_qty_returned", "sum"),
            total_refund_usd=("valid_refund_amount", "sum"),
        )
        .sort_values("valid_return_events")
    )

    partial_events = int(r["is_partial"].sum())
    repeated_events = int(r["is_repeated"].sum())
    repeated_items = int((returned_items["valid_return_events"] > 1).sum())

    return {
        "summary": {
            "totalValidReturnEvents": int(len(r)),
            "partialReturnEvents": partial_events,
            "fullLineReturnEvents": int(len(r) - partial_events),
            "repeatedReturnEvents": repeated_events,
            "singleReturnEvents": int(len(r) - repeated_events),
            "repeatedReturnItems": repeated_items,
            "totalValidUnitsReturned": int(r["quantity_returned"].sum()),
        },
        "matrix": [
            {
                "returnCompleteness": str(row["completeness"]),
                "returnFrequency": str(row["frequency"]),
                "returnEvents": int(row["return_events"]),
                "unitsReturned": int(row["units_returned"]),
                "totalRefundUsd": round(float(row["total_refund_usd"]), 2),
            }
            for _, row in matrix_df.iterrows()
        ],
        "itemFrequencyDistribution": [
            {
                "returnEventsPerItem": int(row["valid_return_events"]),
                "orderItemsCount": int(row["order_items_count"]),
                "totalUnitsOrderedOnItems": int(row["total_units_ordered_on_items"]),
                "totalUnitsReturned": int(row["total_units_returned"]),
                "totalRefundUsd": round(float(row["total_refund_usd"]), 2),
            }
            for _, row in freq_df.iterrows()
        ],
    }


def _build_audit_records(src: Dict[str, Any]) -> Dict[str, Any]:
    """Serializes all 43 audit exception records and data quality report metadata."""
    dq = src["dq_report"]
    orphans_df = src["orphans"]
    dups_df = src["duplicates"]
    excess_df = src["excess"]

    orphan_breakdown_df = (
        orphans_df.groupby("audit_reason", as_index=False)
        .agg(count=("return_id", "count"))
        .sort_values(["count", "audit_reason"], ascending=[False, True])
    )

    orphan_records = [
        {
            "returnId": str(row["return_id"]),
            "orderId": _opt_str(row["order_id"]),
            "orderItemId": _opt_str(row["order_item_id"]),
            "productId": _opt_str(row["product_id"]),
            "returnDate": str(row["return_date"]),
            "quantityReturned": int(row["quantity_returned"]),
            "refundAmountUsd": round(float(row["refund_amount"]), 2),
            "returnReason": str(row["return_reason"]),
            "returnStatus": str(row["return_status"]),
            "classification": str(row["classification"]),
            "auditReason": str(row["audit_reason"]),
            "notes": _opt_str(row["notes"]),
        }
        for _, row in orphans_df.iterrows()
    ]

    duplicate_records = [
        {
            "returnId": str(row["return_id"]),
            "orderId": _opt_str(row["order_id"]),
            "orderItemId": _opt_str(row["order_item_id"]),
            "productId": _opt_str(row["product_id"]),
            "returnDate": str(row["return_date"]),
            "quantityReturned": int(row["quantity_returned"]),
            "refundAmountUsd": round(float(row["refund_amount"]), 2),
            "returnReason": str(row["return_reason"]),
            "returnStatus": str(row["return_status"]),
            "classification": str(row["classification"]),
            "auditReason": str(row["audit_reason"]),
            "notes": _opt_str(row["notes"]),
        }
        for _, row in dups_df.iterrows()
    ]

    excess_records = [
        {
            "returnId": str(row["return_id"]),
            "orderId": _opt_str(row["order_id"]),
            "orderItemId": _opt_str(row["order_item_id"]),
            "productId": _opt_str(row["product_id"]),
            "returnDate": str(row["return_date"]),
            "quantityReturned": int(row["quantity_returned"]),
            "refundAmountUsd": round(float(row["refund_amount"]), 2),
            "returnReason": str(row["return_reason"]),
            "returnStatus": str(row["return_status"]),
            "classification": str(row["classification"]),
            "auditReason": str(row["audit_reason"]),
            "notes": _opt_str(row["notes"]),
            "quantityOrdered": int(row["quantity_ordered"]),
            "priorValidReturnedQty": int(row["prior_valid_returned_qty"]),
            "excessQty": int(row["excess_qty"]),
        }
        for _, row in excess_df.iterrows()
    ]

    cls = dq["return_classification_breakdown"]
    total_raw = int(cls["total_reconciled"])
    valid_cnt = int(cls["VALID_RETURN"])

    return {
        "reconciliation": {
            "totalRawReturns": total_raw,
            "validReturns": valid_cnt,
            "orphanReturns": int(cls["ORPHAN_RETURN"]),
            "duplicateReturns": int(cls["DUPLICATE_RETURN"]),
            "excessReturns": int(cls["EXCESS_RETURN"]),
            "invalidReturns": int(cls["INVALID_RETURN"]),
            "validRetentionRatePct": round(valid_cnt / total_raw * 100.0, 2) if total_raw else 0.0,
        },
        "cleaningCounters": {str(k): int(v) for k, v in dq["cleaning_counters"].items()},
        "cleaningAuditLog": [
            {
                "category": str(ev["category"]),
                "action": str(ev["action"]),
                "affectedRows": int(ev["affected_rows"]),
                "details": _opt_str(ev.get("details", "")),
            }
            for ev in dq["cleaning_audit_log"]
        ],
        "orphanReasonBreakdown": [
            {"auditReason": str(row["audit_reason"]), "count": int(row["count"])}
            for _, row in orphan_breakdown_df.iterrows()
        ],
        "orphanRecords": orphan_records,
        "duplicateRecords": duplicate_records,
        "excessRecords": excess_records,
    }


def export_bundle(cleaned_dir: Path, output_path: Path) -> Dict[str, Any]:
    """Builds, validates, and serializes returnsAnalyticsBundle.json."""
    logger.info("Loading cleaned analytics artifacts from %s", cleaned_dir)
    src = _load_cleaned_sources(cleaned_dir)
    _validate_phase3_invariants(src)

    kpis = src["summary_json"]["kpis"]
    products_df = src["products"]
    categories_df = src["categories"]
    returns_df = src["returns"]
    merged_df = src["merged"]
    top5_df = src["top5"]
    orders_df = src["orders"]
    items_df = src["order_items"]

    bundle: Dict[str, Any] = {
        "metadata": {
            "schemaVersion": "1.0.0",
            "domain": "RETAIL_AND_ECOMMERCE_RETURNS",
            "sourcePipeline": src["dq_report"]["pipeline"],
            "exportedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "rawInputHashesSha256": src["dq_report"]["raw_input_hashes_sha256"],
            "benchmarkProductIds": BENCHMARK_IDS,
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
                "isBenchmark": str(row["product_id"]) in BENCHMARK_IDS,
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
        "returnReasons": _build_return_reasons(returns_df, top5_df),
        "monthlyTrends": _build_monthly_trends(orders_df, items_df, returns_df),
        "returnStatus": _build_return_status(returns_df),
        "returnPatterns": _build_return_patterns(returns_df, merged_df),
        "dataQuality": _build_audit_records(src),
    }

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as f:
        json.dump(bundle, f, indent=2)

    logger.info("Successfully exported validated UI bundle to %s", output_path)
    return bundle


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent.parent
    cleaned_dir = repo_root / "analytics" / "data" / "cleaned"
    output_path = repo_root / "apps" / "claimlens" / "src" / "data" / "returnsAnalyticsBundle.json"
    bundle = export_bundle(cleaned_dir, output_path)

    print("\n=== UI BUNDLE EXPORT SUMMARY ===")
    print(f"Products:        {len(bundle['products'])}")
    print(f"Categories:      {len(bundle['categories'])}")
    print(f"Return Reasons:  {len(bundle['returnReasons'])}")
    print(f"Monthly Trends:  {len(bundle['monthlyTrends'])} ({bundle['monthlyTrends'][0]['monthYm']}..{bundle['monthlyTrends'][-1]['monthYm']})")
    print(f"Return Statuses: {len(bundle['returnStatus'])}")
    print(f"Orphan Audits:   {len(bundle['dataQuality']['orphanRecords'])}")
    print(f"Duplicate Audits:{len(bundle['dataQuality']['duplicateRecords'])}")
    print(f"Excess Audits:   {len(bundle['dataQuality']['excessRecords'])}")


if __name__ == "__main__":
    main()
