# =============================================================================
# NIVARA Retail Product Returns & Refund Analysis
# Phase 3: Automated Verification & Unit Test Suite
# =============================================================================

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

from etl_pipeline import (
    AuditLogger,
    classify_and_clean_returns,
    clean_order_items,
    clean_orders,
    compute_file_sha256,
    merge_and_aggregate,
    run_etl_pipeline,
)

BENCHMARK_EXPECTATIONS = {
    "PRD-001": {"ordered": 500, "returned": 85, "rate_pct": 17.00},
    "PRD-002": {"ordered": 350, "returned": 28, "rate_pct": 8.00},
    "PRD-003": {"ordered": 400, "returned": 72, "rate_pct": 18.00},
    "PRD-004": {"ordered": 800, "returned": 32, "rate_pct": 4.00},
    "PRD-005": {"ordered": 600, "returned": 66, "rate_pct": 11.00},
}

EXPECTED_CLEANED_FILES = [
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


def _make_orders_df(rows: list[dict]) -> pd.DataFrame:
    base = {
        "order_id": "ORD-1",
        "customer_id": "CUST-1",
        "customer_name": "Test User",
        "customer_email": "test@example.com",
        "order_date": "2025-05-01",
        "shipping_address": "123 Main St",
        "shipping_city": "Seattle",
        "shipping_state": "WA",
        "shipping_country": "USA",
        "payment_method": "Credit Card",
        "order_status": "Delivered",
        "total_order_amount": "100.00",
    }
    return pd.DataFrame([{**base, **r} for r in rows])


def _make_items_df(rows: list[dict]) -> pd.DataFrame:
    base = {
        "order_item_id": "ITM-1",
        "order_id": "ORD-1",
        "product_id": "PRD-TEST",
        "product_name": "Test Product",
        "category": "Test Category",
        "quantity_ordered": "1",
        "unit_price": "50.00",
        "line_total": "50.00",
    }
    return pd.DataFrame([{**base, **r} for r in rows])


def _make_returns_df(rows: list[dict]) -> pd.DataFrame:
    base = {
        "return_id": "RET-1",
        "order_id": "ORD-1",
        "order_item_id": "ITM-1",
        "product_id": "PRD-TEST",
        "return_date": "2025-05-10",
        "quantity_returned": "1",
        "refund_amount": "50.00",
        "return_reason": "Defective Component",
        "return_status": "Approved",
        "notes": "",
    }
    return pd.DataFrame([{**base, **r} for r in rows])


class TestReturnAnalyticsEdgeCases(unittest.TestCase):
    """Automated unit tests covering all required edge cases and anomaly classifications."""

    def _run_in_memory(self, orders_rows, items_rows, returns_rows):
        audit = AuditLogger()
        o_clean = clean_orders(_make_orders_df(orders_rows), audit)
        i_clean = clean_order_items(_make_items_df(items_rows), o_clean, audit)
        r_clean, orphans, dups, excess, invalid = classify_and_clean_returns(
            _make_returns_df(returns_rows), o_clean, i_clean, audit
        )
        merged, prod_rates, cat_rates, top5, kpis = merge_and_aggregate(o_clean, i_clean, r_clean)
        return {
            "audit": audit,
            "orders": o_clean,
            "items": i_clean,
            "returns": r_clean,
            "orphans": orphans,
            "dups": dups,
            "excess": excess,
            "invalid": invalid,
            "merged": merged,
            "prod_rates": prod_rates,
            "cat_rates": cat_rates,
            "top5": top5,
            "kpis": kpis,
        }

    def test_return_without_matching_order(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "2"}],
            [{"return_id": "RET-ORPH", "order_id": "ORD-MISSING", "order_item_id": "ITM-1"}],
        )
        self.assertEqual(len(res["returns"]), 0)
        self.assertEqual(len(res["orphans"]), 1)
        self.assertEqual(res["orphans"].iloc[0]["audit_reason"], "UNMATCHED_ORDER_ID")
        self.assertEqual(res["kpis"]["total_valid_units_returned"], 0)

    def test_return_with_missing_order_item_id(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "2"}],
            [{"return_id": "RET-NULL-ITM", "order_id": "ORD-1", "order_item_id": ""}],
        )
        self.assertEqual(len(res["returns"]), 0)
        self.assertEqual(len(res["orphans"]), 1)
        self.assertEqual(res["orphans"].iloc[0]["audit_reason"], "MISSING_ORDER_ITEM_ID")

    def test_valid_partial_return(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "4"}],
            [{"return_id": "RET-1", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "1"}],
        )
        self.assertEqual(len(res["returns"]), 1)
        self.assertTrue(bool(res["returns"].iloc[0]["is_partial_return"]))
        self.assertEqual(res["prod_rates"].iloc[0]["quantity_return_rate_pct"], 25.0)

    def test_multiple_valid_returns_against_one_order_item_no_join_multiplication(self):
        """Ensures repeated valid returns do not duplicate ordered quantity (join multiplication prevention)."""
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "4"}],
            [
                {"return_id": "RET-1", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "1", "return_date": "2025-05-05"},
                {"return_id": "RET-2", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "2", "return_date": "2025-05-09"},
            ],
        )
        self.assertEqual(len(res["returns"]), 2)
        self.assertEqual(len(res["dups"]), 0)
        self.assertEqual(len(res["excess"]), 0)
        self.assertTrue(all(res["returns"]["is_repeated_return"]))
        # Critical check: ordered quantity must remain 4 (not 8!), returned = 3 -> 75.0%
        self.assertEqual(int(res["prod_rates"].iloc[0]["total_quantity_ordered"]), 4)
        self.assertEqual(int(res["prod_rates"].iloc[0]["total_quantity_returned"]), 3)
        self.assertEqual(float(res["prod_rates"].iloc[0]["quantity_return_rate_pct"]), 75.0)

    def test_duplicate_return_id(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "3"}],
            [
                {"return_id": "RET-DUP", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "1"},
                {"return_id": "RET-DUP", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "1"},
            ],
        )
        self.assertEqual(len(res["returns"]), 1)
        self.assertEqual(len(res["dups"]), 1)
        self.assertEqual(res["kpis"]["total_valid_units_returned"], 1)

    def test_cumulative_returned_exceeding_ordered_quantity(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}, {"order_id": "ORD-2"}],
            [
                {"order_item_id": "ITM-1", "order_id": "ORD-1", "product_id": "P-A", "quantity_ordered": "2"},
                {"order_item_id": "ITM-2", "order_id": "ORD-2", "product_id": "P-B", "quantity_ordered": "1"},
            ],
            [
                # Cumulative excess on ITM-1: 2 valid, then 1 excess
                {"return_id": "RET-1", "order_id": "ORD-1", "order_item_id": "ITM-1", "product_id": "P-A", "quantity_returned": "2", "return_date": "2025-05-05"},
                {"return_id": "RET-2", "order_id": "ORD-1", "order_item_id": "ITM-1", "product_id": "P-A", "quantity_returned": "1", "return_date": "2025-05-08"},
                # Single-row excess on ITM-2: ordered 1, attempted 4
                {"return_id": "RET-3", "order_id": "ORD-2", "order_item_id": "ITM-2", "product_id": "P-B", "quantity_returned": "4", "return_date": "2025-05-06"},
            ],
        )
        self.assertEqual(len(res["returns"]), 1)
        self.assertEqual(res["returns"].iloc[0]["return_id"], "RET-1")
        self.assertEqual(len(res["excess"]), 2)
        self.assertEqual(res["kpis"]["total_valid_units_returned"], 2)

    def test_zero_ordered_quantity(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "0"}],
            [{"return_id": "RET-1", "order_id": "ORD-1", "order_item_id": "ITM-1", "quantity_returned": "1"}],
        )
        self.assertEqual(len(res["returns"]), 0)
        self.assertEqual(len(res["excess"]), 1)
        self.assertEqual(res["excess"].iloc[0]["audit_reason"], "ZERO_OR_INVALID_ORDERED_QUANTITY")
        self.assertEqual(float(res["prod_rates"].iloc[0]["quantity_return_rate_pct"]), 0.0)

    def test_missing_or_malformed_dates(self):
        res = self._run_in_memory(
            [
                {"order_id": "ORD-1", "order_date": "14/03/2025"},
                {"order_id": "ORD-2", "order_date": "invalid-date"},
            ],
            [
                {"order_item_id": "ITM-1", "order_id": "ORD-1", "quantity_ordered": "2"},
                {"order_item_id": "ITM-2", "order_id": "ORD-2", "quantity_ordered": "2"},
            ],
            [
                {"return_id": "RET-VALID-MIXED", "order_id": "ORD-1", "order_item_id": "ITM-1", "return_date": "25/03/2025"},
                {"return_id": "RET-BAD-DATE", "order_id": "ORD-2", "order_item_id": "ITM-2", "return_date": "99/99/2025"},
                {"return_id": "RET-MISSING-DATE", "order_id": "ORD-2", "order_item_id": "ITM-2", "return_date": ""},
            ],
        )
        self.assertEqual(res["orders"].loc[res["orders"]["order_id"] == "ORD-1", "order_date"].iloc[0], "2025-03-14")
        self.assertTrue(pd.isna(res["orders"].loc[res["orders"]["order_id"] == "ORD-2", "order_date"].iloc[0]))
        self.assertEqual(len(res["returns"]), 1)
        self.assertEqual(res["returns"].iloc[0]["return_date"], "2025-03-25")
        self.assertEqual(len(res["invalid"]), 2)

    def test_missing_product_information(self):
        res = self._run_in_memory(
            [{"order_id": "ORD-1"}],
            [{"order_item_id": "ITM-1", "order_id": "ORD-1", "product_id": "", "product_name": "", "category": "", "quantity_ordered": "2"}],
            [{"return_id": "RET-1", "order_id": "ORD-1", "order_item_id": "ITM-1", "product_id": "", "quantity_returned": "1"}],
        )
        self.assertEqual(res["items"].iloc[0]["product_id"], "UNKNOWN-SKU")
        self.assertEqual(res["items"].iloc[0]["product_name"], "Unknown Product")
        self.assertEqual(res["items"].iloc[0]["category"], "Uncategorized")
        self.assertEqual(res["prod_rates"].iloc[0]["quantity_return_rate_pct"], 50.0)


def verify_production_etl_outputs() -> None:
    """
    Runs end-to-end verification on actual cleaned outputs generated from raw CSVs.
    Fails with AssertionError if any benchmark product, reconciliation, or reproducibility check fails.
    """
    repo_analytics = Path(__file__).resolve().parent.parent
    raw_dir = repo_analytics / "data" / "raw"
    cleaned_dir = repo_analytics / "data" / "cleaned"

    print("\n=== 1. Running ETL Pipeline & Verifying Output Artifacts ===")
    run_etl_pipeline(raw_dir, cleaned_dir)

    for fname in EXPECTED_CLEANED_FILES:
        fpath = cleaned_dir / fname
        assert fpath.exists(), f"Missing expected output file: {fpath}"

    print("[PASS] All 12 expected output files exist in analytics/data/cleaned/")

    # Load generated artifacts
    prod_df = pd.read_csv(cleaned_dir / "product_return_rates.csv")
    cat_df = pd.read_csv(cleaned_dir / "category_return_rates.csv")
    top5_df = pd.read_csv(cleaned_dir / "top_5_return_reasons.csv")
    merged_df = pd.read_csv(cleaned_dir / "merged_returns_analysis.csv")
    returns_raw_df = pd.read_csv(raw_dir / "returns_raw.csv", dtype=str, keep_default_na=False)

    with (cleaned_dir / "data_quality_report.json").open("r", encoding="utf-8") as f:
        dq_report = json.load(f)

    # 2. Verify Benchmark Products
    print("\n=== 2. Verifying Mandatory Benchmark Products ===")
    for pid, expected in BENCHMARK_EXPECTATIONS.items():
        row = prod_df[prod_df["product_id"] == pid]
        assert len(row) == 1, f"Benchmark product {pid} missing or duplicated in product_return_rates.csv"
        actual_ordered = int(row.iloc[0]["total_quantity_ordered"])
        actual_returned = int(row.iloc[0]["total_quantity_returned"])
        actual_rate = round(float(row.iloc[0]["quantity_return_rate_pct"]), 2)

        assert actual_ordered == expected["ordered"], (
            f"{pid} ordered mismatch: expected {expected['ordered']}, got {actual_ordered}"
        )
        assert actual_returned == expected["returned"], (
            f"{pid} returned mismatch: expected {expected['returned']}, got {actual_returned}"
        )
        assert actual_rate == expected["rate_pct"], (
            f"{pid} return rate mismatch: expected {expected['rate_pct']}%, got {actual_rate}%"
        )
        print(
            f"[PASS] {pid}: Ordered={actual_ordered}, Returned={actual_returned}, Return Rate={actual_rate:.2f}%"
        )

    # 3. Verify Full Record Reconciliation
    print("\n=== 3. Verifying Record Reconciliation & Anomaly Isolation ===")
    cls = dq_report["return_classification_breakdown"]
    assert cls["total_reconciled"] == len(returns_raw_df), (
        f"Reconciliation mismatch: reconciled={cls['total_reconciled']} vs raw={len(returns_raw_df)}"
    )
    assert cls["ORPHAN_RETURN"] >= 15, f"Expected >= 15 orphans, got {cls['ORPHAN_RETURN']}"
    assert cls["DUPLICATE_RETURN"] >= 1, f"Expected >= 1 duplicate, got {cls['DUPLICATE_RETURN']}"
    assert cls["EXCESS_RETURN"] >= 1, f"Expected >= 1 excess return, got {cls['EXCESS_RETURN']}"
    assert dq_report["valid_return_subtypes"]["valid_partial_returns"] >= 40
    assert dq_report["valid_return_subtypes"]["valid_repeated_return_items"] >= 20
    print(f"[PASS] Reconciled {cls['total_reconciled']} / {len(returns_raw_df)} raw return records.")

    # 4. Verify Quantity-Weighted Category Aggregation (No Mean of Percentages)
    print("\n=== 4. Verifying Quantity-Weighted Category Calculations & No Join Multiplication ===")
    assert merged_df["order_item_id"].is_unique, "Join multiplication detected in merged_returns_analysis.csv!"
    for _, crow in cat_df.iterrows():
        expected_cat_rate = round(
            (crow["total_quantity_returned"] / crow["total_quantity_ordered"]) * 100.0, 2
        )
        assert round(float(crow["quantity_return_rate_pct"]), 2) == expected_cat_rate, (
            f"Category {crow['category']} rate is not quantity-weighted!"
        )
    assert len(top5_df) == 5, f"Expected Top 5 reasons, got {len(top5_df)}"
    print("[PASS] Zero join multiplication; category rates strictly quantity-weighted; Top 5 reasons verified.")

    # 5. Verify Reproducibility across two consecutive runs
    print("\n=== 5. Verifying Pipeline Idempotency / Reproducibility ===")
    with tempfile.TemporaryDirectory() as tmp1, tempfile.TemporaryDirectory() as tmp2:
        run_etl_pipeline(raw_dir, Path(tmp1))
        run_etl_pipeline(raw_dir, Path(tmp2))
        for fname in EXPECTED_CLEANED_FILES:
            h1 = compute_file_sha256(Path(tmp1) / fname)
            h2 = compute_file_sha256(Path(tmp2) / fname)
            assert h1 == h2, f"Non-deterministic output detected in {fname}"
    print("[PASS] Consecutive pipeline runs produced byte-for-byte identical outputs.")


def main() -> int:
    print("=================================================================")
    print("NIVARA PHASE 3: PYTHON ETL VERIFICATION & AUTOMATED TEST SUITE")
    print("=================================================================")

    # Run Unit Tests first
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestReturnAnalyticsEdgeCases)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)
    if not result.wasSuccessful():
        print("\n[FAIL] Automated unit tests failed.")
        return 1

    # Run Production Raw -> Cleaned Verification
    try:
        verify_production_etl_outputs()
    except Exception as exc:
        print(f"\n[FAIL] Production verification failed: {exc}")
        return 1

    print("\n[SUCCESS] All unit tests, benchmark assertions, and reproducibility checks PASSED.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
