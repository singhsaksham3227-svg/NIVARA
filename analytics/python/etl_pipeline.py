# =============================================================================
# NIVARA Retail Product Returns & Refund Analysis
# Phase 3: Python Data Merging, Cleaning, Classification & ETL Pipeline
# =============================================================================

from __future__ import annotations

import hashlib
import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

# Configure structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("nivara.returns_etl")

# Expected raw schemas
EXPECTED_ORDERS_COLS = [
    "order_id",
    "customer_id",
    "customer_name",
    "customer_email",
    "order_date",
    "shipping_address",
    "shipping_city",
    "shipping_state",
    "shipping_country",
    "payment_method",
    "order_status",
    "total_order_amount",
]

EXPECTED_ORDER_ITEMS_COLS = [
    "order_item_id",
    "order_id",
    "product_id",
    "product_name",
    "category",
    "quantity_ordered",
    "unit_price",
    "line_total",
]

EXPECTED_RETURNS_COLS = [
    "return_id",
    "order_id",
    "order_item_id",
    "product_id",
    "return_date",
    "quantity_returned",
    "refund_amount",
    "return_reason",
    "return_status",
    "notes",
]

# Canonical normalization dictionaries
CANONICAL_PAYMENT_METHODS: Dict[str, str] = {
    "credit card": "Credit Card",
    "debit card": "Debit Card",
    "paypal": "PayPal",
    "apple pay": "Apple Pay",
    "google pay": "Google Pay",
    "bank transfer": "Bank Transfer",
}

CANONICAL_RETURN_REASONS: Dict[str, str] = {
    "defective component": "Defective Component",
    "arrived damaged": "Arrived Damaged",
    "wrong item shipped": "Wrong Item Shipped",
    "performance not as expected": "Performance Not as Expected",
    "customer remorse / not needed": "Customer Remorse / Not Needed",
    "missing parts or accessories": "Missing Parts or Accessories",
    "incompatible with existing setup": "Incompatible with Existing Setup",
}

CANONICAL_ORDER_STATUSES: Dict[str, str] = {
    "delivered": "Delivered",
    "shipped": "Shipped",
    "completed": "Completed",
    "cancelled": "Cancelled",
    "pending": "Pending",
}

CANONICAL_RETURN_STATUSES: Dict[str, str] = {
    "approved": "Approved",
    "processed": "Processed",
    "refunded": "Refunded",
    "rejected": "Rejected",
    "pending": "Pending",
}

DATE_FORMATS = ("%Y-%m-%d", "%d/%m/%Y", "%Y/%m/%d", "%m-%d-%Y", "%m/%d/%Y")


class AuditLogger:
    """Tracks every data-cleaning action and anomaly event for full traceability."""

    def __init__(self) -> None:
        self.events: List[Dict[str, Any]] = []
        self.counters: Dict[str, int] = {}

    def record(self, category: str, action: str, count: int = 1, details: str = "") -> None:
        self.counters[category] = self.counters.get(category, 0) + count
        if count > 0:
            self.events.append(
                {
                    "category": category,
                    "action": action,
                    "affected_rows": int(count),
                    "details": details,
                }
            )


def compute_file_sha256(file_path: Path) -> str:
    """Computes SHA-256 hash of a file to verify raw data immutability."""
    sha = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            sha.update(chunk)
    return sha.hexdigest()


def parse_mixed_date(value: Any) -> Tuple[Optional[str], bool]:
    """
    Parses dates from mixed formats into canonical ISO YYYY-MM-DD.
    Returns (iso_date_str_or_None, was_reformatted_or_non_iso).
    """
    if pd.isna(value):
        return None, False
    text = str(value).strip()
    if not text or text.lower() in {"nan", "null", "none", "nat"}:
        return None, False

    for idx, fmt in enumerate(DATE_FORMATS):
        try:
            dt = datetime.strptime(text, fmt)
            return dt.strftime("%Y-%m-%d"), idx > 0
        except ValueError:
            continue
    return None, False


def trim_series(series: pd.Series, audit: AuditLogger, label: str) -> pd.Series:
    """Trims leading/trailing whitespace from string series and logs modified count."""
    as_str = series.fillna("").astype(str)
    trimmed = as_str.str.strip()
    # Replace literal 'nan' or 'None' from string coercion
    trimmed = trimmed.replace({"nan": "", "None": "", "NULL": "", "null": ""})
    changed = int((as_str != trimmed).sum())
    if changed > 0:
        audit.record("whitespace_trimmed", f"Trimmed whitespace in {label}", changed)
    return trimmed


def normalize_canonical(
    series: pd.Series,
    mapping: Dict[str, str],
    default_missing: str,
    audit: AuditLogger,
    label: str,
) -> pd.Series:
    """Normalizes string values against a canonical lookup dictionary with smart title fallback."""
    cleaned = trim_series(series, audit, label)

    def _map_val(val: str) -> str:
        if not val:
            return default_missing
        lower = val.lower()
        if lower in mapping:
            return mapping[lower]
        return val.title()

    normalized = cleaned.apply(_map_val)
    missing_cnt = int((cleaned == "").sum())
    if missing_cnt > 0:
        audit.record(
            "missing_value_filled",
            f"Filled missing {label} with '{default_missing}'",
            missing_cnt,
        )
    case_changed = int(((cleaned != "") & (cleaned != normalized)).sum())
    if case_changed > 0:
        audit.record("casing_normalized", f"Normalized casing in {label}", case_changed)
    return normalized


def validate_schema(df: pd.DataFrame, expected_cols: List[str], table_name: str) -> None:
    """Validates that required columns exist in the ingested raw dataframe."""
    missing = [col for col in expected_cols if col not in df.columns]
    if missing:
        raise ValueError(f"Schema validation failed for {table_name}: missing columns {missing}")
    logger.info("Schema validated for %s (%d rows, %d columns)", table_name, len(df), len(df.columns))


def ingest_raw_datasets(
    raw_dir: Path,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, Dict[str, str]]:
    """Reads all three raw CSV files as strings first to preserve exact raw fidelity."""
    orders_path = raw_dir / "orders_raw.csv"
    items_path = raw_dir / "order_items_raw.csv"
    returns_path = raw_dir / "returns_raw.csv"

    for p in (orders_path, items_path, returns_path):
        if not p.exists():
            raise FileNotFoundError(f"Required raw input file not found: {p}")

    hashes = {
        "orders_raw.csv": compute_file_sha256(orders_path),
        "order_items_raw.csv": compute_file_sha256(items_path),
        "returns_raw.csv": compute_file_sha256(returns_path),
    }

    orders_raw = pd.read_csv(orders_path, dtype=str, keep_default_na=False)
    items_raw = pd.read_csv(items_path, dtype=str, keep_default_na=False)
    returns_raw = pd.read_csv(returns_path, dtype=str, keep_default_na=False)

    validate_schema(orders_raw, EXPECTED_ORDERS_COLS, "orders_raw.csv")
    validate_schema(items_raw, EXPECTED_ORDER_ITEMS_COLS, "order_items_raw.csv")
    validate_schema(returns_raw, EXPECTED_RETURNS_COLS, "returns_raw.csv")

    return orders_raw, items_raw, returns_raw, hashes


def clean_orders(orders_raw: pd.DataFrame, audit: AuditLogger) -> pd.DataFrame:
    """Cleans and standardizes the ORDERS dataframe."""
    df = orders_raw.copy()

    for col in [
        "order_id",
        "customer_id",
        "customer_name",
        "customer_email",
        "shipping_address",
        "shipping_city",
        "shipping_state",
        "shipping_country",
    ]:
        df[col] = trim_series(df[col], audit, f"orders.{col}")

    # Missing customer email tracking (kept empty string, logged explicitly)
    missing_emails = int((df["customer_email"] == "").sum())
    if missing_emails > 0:
        audit.record(
            "missing_value_detected",
            "Missing customer_email in orders (retained as empty for guest checkout)",
            missing_emails,
        )

    # Mixed date parsing
    parsed_dates = df["order_date"].apply(parse_mixed_date)
    df["order_date"] = [p[0] for p in parsed_dates]
    reformatted_dates = sum(1 for p in parsed_dates if p[1])
    invalid_dates = int(df["order_date"].isna().sum())
    if reformatted_dates > 0:
        audit.record(
            "date_format_standardized",
            "Converted non-ISO order_date values to YYYY-MM-DD",
            reformatted_dates,
        )
    if invalid_dates > 0:
        audit.record(
            "invalid_date_detected",
            "Unparseable or missing order_date values set to NULL",
            invalid_dates,
        )

    df["payment_method"] = normalize_canonical(
        df["payment_method"], CANONICAL_PAYMENT_METHODS, "Unknown", audit, "orders.payment_method"
    )
    df["order_status"] = normalize_canonical(
        df["order_status"], CANONICAL_ORDER_STATUSES, "Unknown", audit, "orders.order_status"
    )

    df["total_order_amount"] = pd.to_numeric(df["total_order_amount"], errors="coerce")
    invalid_amounts = int(df["total_order_amount"].isna().sum())
    if invalid_amounts > 0:
        audit.record("invalid_numeric_detected", "Non-numeric total_order_amount in orders", invalid_amounts)
    df["total_order_amount"] = df["total_order_amount"].fillna(0.0).round(2)

    # Deduplicate order_id if ever repeated
    dup_orders = int(df.duplicated(subset=["order_id"], keep="first").sum())
    if dup_orders > 0:
        audit.record("duplicate_order_id", "Removed duplicate order_id rows in orders", dup_orders)
        df = df.drop_duplicates(subset=["order_id"], keep="first")

    df = df.sort_values("order_id").reset_index(drop=True)
    return df


def clean_order_items(
    items_raw: pd.DataFrame, orders_clean: pd.DataFrame, audit: AuditLogger
) -> pd.DataFrame:
    """Cleans and standardizes ORDER_ITEMS, checking foreign keys and missing product info."""
    df = items_raw.copy()

    for col in ["order_item_id", "order_id", "product_id", "product_name", "category"]:
        df[col] = trim_series(df[col], audit, f"order_items.{col}")

    missing_prod_id = int((df["product_id"] == "").sum())
    if missing_prod_id > 0:
        audit.record("missing_value_filled", "Filled missing product_id with 'UNKNOWN-SKU'", missing_prod_id)
        df.loc[df["product_id"] == "", "product_id"] = "UNKNOWN-SKU"

    missing_prod_name = int((df["product_name"] == "").sum())
    if missing_prod_name > 0:
        audit.record("missing_value_filled", "Filled missing product_name with 'Unknown Product'", missing_prod_name)
        df.loc[df["product_name"] == "", "product_name"] = "Unknown Product"

    missing_cat = int((df["category"] == "").sum())
    if missing_cat > 0:
        audit.record("missing_value_filled", "Filled missing category with 'Uncategorized'", missing_cat)
        df.loc[df["category"] == "", "category"] = "Uncategorized"

    df["quantity_ordered"] = pd.to_numeric(df["quantity_ordered"], errors="coerce")
    invalid_qty = int((df["quantity_ordered"].isna() | (df["quantity_ordered"] <= 0)).sum())
    if invalid_qty > 0:
        audit.record(
            "invalid_quantity_ordered",
            "Detected zero, negative, or non-numeric quantity_ordered in order_items",
            invalid_qty,
        )
    df["quantity_ordered"] = df["quantity_ordered"].fillna(0).astype(int)

    df["unit_price"] = pd.to_numeric(df["unit_price"], errors="coerce").fillna(0.0).round(2)
    df["line_total"] = pd.to_numeric(df["line_total"], errors="coerce").fillna(0.0).round(2)

    valid_order_ids = set(orders_clean["order_id"])
    fk_orphan_items = int((~df["order_id"].isin(valid_order_ids)).sum())
    if fk_orphan_items > 0:
        audit.record(
            "order_item_fk_violation",
            "Order items referencing missing parent order_id",
            fk_orphan_items,
        )

    dup_items = int(df.duplicated(subset=["order_item_id"], keep="first").sum())
    if dup_items > 0:
        audit.record("duplicate_order_item_id", "Removed duplicate order_item_id rows in order_items", dup_items)
        df = df.drop_duplicates(subset=["order_item_id"], keep="first")

    df = df.sort_values("order_item_id").reset_index(drop=True)
    return df


def classify_and_clean_returns(
    returns_raw: pd.DataFrame,
    orders_clean: pd.DataFrame,
    items_clean: pd.DataFrame,
    audit: AuditLogger,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    """
    Cleans RETURNS and classifies every single raw record into one of:
      - VALID_RETURN
      - DUPLICATE_RETURN
      - INVALID_RETURN
      - ORPHAN_RETURN
      - EXCESS_RETURN

    Never silently discards invalid or anomalous records.
    """
    df = returns_raw.copy()

    for col in ["return_id", "order_id", "order_item_id", "product_id", "notes"]:
        df[col] = trim_series(df[col], audit, f"returns.{col}")

    df["return_reason"] = normalize_canonical(
        df["return_reason"], CANONICAL_RETURN_REASONS, "Unspecified Reason", audit, "returns.return_reason"
    )
    df["return_status"] = normalize_canonical(
        df["return_status"], CANONICAL_RETURN_STATUSES, "Unknown", audit, "returns.return_status"
    )

    # Parse return_date
    parsed_ret_dates = df["return_date"].apply(parse_mixed_date)
    df["return_date_clean"] = [p[0] for p in parsed_ret_dates]
    reformatted_dates = sum(1 for p in parsed_ret_dates if p[1])
    if reformatted_dates > 0:
        audit.record(
            "date_format_standardized",
            "Converted non-ISO return_date values to YYYY-MM-DD",
            reformatted_dates,
        )

    # Parse numerics safely
    df["qty_num"] = pd.to_numeric(df["quantity_returned"], errors="coerce")
    df["refund_num"] = pd.to_numeric(df["refund_amount"], errors="coerce")

    # Fast lookup structures
    valid_order_ids = set(orders_clean["order_id"])
    item_lookup: Dict[str, Tuple[str, int, str]] = {
        row.order_item_id: (row.order_id, int(row.quantity_ordered), row.product_id)
        for row in items_clean.itertuples(index=False)
    }

    seen_return_ids: set[str] = set()
    duplicate_rows: List[Dict[str, Any]] = []
    invalid_rows: List[Dict[str, Any]] = []
    orphan_rows: List[Dict[str, Any]] = []
    candidate_rows: List[Dict[str, Any]] = []

    # Step 1: Classify Duplicates, Invalid fields, and Orphans
    for idx, row in df.iterrows():
        rec = row.to_dict()
        ret_id = rec["return_id"]

        # 1A. Duplicate return_id check
        if ret_id and ret_id in seen_return_ids:
            rec["classification"] = "DUPLICATE_RETURN"
            rec["audit_reason"] = f"Duplicate return_id '{ret_id}' (subsequent occurrence discarded from metrics)"
            duplicate_rows.append(rec)
            continue
        if ret_id:
            seen_return_ids.add(ret_id)

        # 1B. Invalid fields check (missing id, malformed/missing date, qty <= 0, refund < 0)
        invalid_reasons = []
        if not ret_id:
            invalid_reasons.append("MISSING_RETURN_ID")
        if pd.isna(rec["return_date_clean"]) or not str(rec["return_date_clean"]).strip():
            invalid_reasons.append("INVALID_OR_MISSING_RETURN_DATE")
        if pd.isna(rec["qty_num"]) or rec["qty_num"] <= 0 or float(rec["qty_num"]) != int(rec["qty_num"]):
            invalid_reasons.append("INVALID_QUANTITY_RETURNED")
        if pd.isna(rec["refund_num"]) or rec["refund_num"] < 0:
            invalid_reasons.append("INVALID_REFUND_AMOUNT")

        if invalid_reasons:
            rec["classification"] = "INVALID_RETURN"
            rec["audit_reason"] = "; ".join(invalid_reasons)
            invalid_rows.append(rec)
            continue

        # 1C. Orphan foreign-key check (must resolve both order_id and order_item_id)
        ord_id = rec["order_id"]
        itm_id = rec["order_item_id"]
        orphan_reason = None
        if not ord_id:
            orphan_reason = "MISSING_ORDER_ID"
        elif not itm_id:
            orphan_reason = "MISSING_ORDER_ITEM_ID"
        elif ord_id not in valid_order_ids:
            orphan_reason = "UNMATCHED_ORDER_ID"
        elif itm_id not in item_lookup:
            orphan_reason = "UNMATCHED_ORDER_ITEM_ID"
        elif item_lookup[itm_id][0] != ord_id:
            orphan_reason = "ORDER_ITEM_PARENT_MISMATCH"

        if orphan_reason:
            rec["classification"] = "ORPHAN_RETURN"
            rec["audit_reason"] = orphan_reason
            orphan_rows.append(rec)
            continue

        # Passed structural, numeric, and FK checks -> candidate for cumulative quantity check
        rec["return_date"] = rec["return_date_clean"]
        rec["quantity_returned"] = int(rec["qty_num"])
        rec["refund_amount"] = round(float(rec["refund_num"]), 2)
        candidate_rows.append(rec)

    # Step 2: Cumulative Quantity Check per order_item_id (Valid Repeated vs Excess)
    # Sort deterministically by (order_item_id, return_date, return_id)
    candidate_rows.sort(key=lambda r: (r["order_item_id"], r["return_date"], r["return_id"]))

    cumulative_qty_map: Dict[str, int] = {}
    item_valid_count: Dict[str, int] = {}
    valid_rows_prelim: List[Dict[str, Any]] = []
    excess_rows: List[Dict[str, Any]] = []

    for rec in candidate_rows:
        itm_id = rec["order_item_id"]
        qty_ordered = item_lookup[itm_id][1]
        prior_qty = cumulative_qty_map.get(itm_id, 0)
        attempted_qty = rec["quantity_returned"]

        if qty_ordered <= 0:
            rec["classification"] = "EXCESS_RETURN"
            rec["quantity_ordered"] = qty_ordered
            rec["prior_valid_returned_qty"] = prior_qty
            rec["excess_qty"] = attempted_qty
            rec["audit_reason"] = "ZERO_OR_INVALID_ORDERED_QUANTITY"
            excess_rows.append(rec)
            continue

        if prior_qty + attempted_qty <= qty_ordered:
            cumulative_qty_map[itm_id] = prior_qty + attempted_qty
            item_valid_count[itm_id] = item_valid_count.get(itm_id, 0) + 1
            rec["classification"] = "VALID_RETURN"
            rec["is_partial_return"] = attempted_qty < qty_ordered
            valid_rows_prelim.append(rec)
        else:
            excess_units = (prior_qty + attempted_qty) - qty_ordered
            rec["classification"] = "EXCESS_RETURN"
            rec["quantity_ordered"] = qty_ordered
            rec["prior_valid_returned_qty"] = prior_qty
            rec["excess_qty"] = excess_units
            rec["audit_reason"] = (
                f"CUMULATIVE_EXCEEDS_ORDERED (ordered={qty_ordered}, prior={prior_qty}, attempted={attempted_qty})"
            )
            excess_rows.append(rec)

    # Tag repeated returns (valid returns on an order_item_id that has >1 distinct valid return_id)
    for rec in valid_rows_prelim:
        rec["is_repeated_return"] = item_valid_count[rec["order_item_id"]] > 1

    # Record audit metrics
    audit.record("duplicate_returns_isolated", "Isolated duplicate return_id records", len(duplicate_rows))
    audit.record("invalid_returns_isolated", "Isolated invalid return records", len(invalid_rows))
    audit.record("orphan_returns_isolated", "Isolated orphan return records", len(orphan_rows))
    audit.record("excess_returns_isolated", "Isolated excess return records", len(excess_rows))
    audit.record("valid_returns_retained", "Retained valid return records", len(valid_rows_prelim))

    clean_cols = [
        "return_id",
        "order_id",
        "order_item_id",
        "product_id",
        "return_date",
        "quantity_returned",
        "refund_amount",
        "return_reason",
        "return_status",
        "notes",
        "classification",
        "is_partial_return",
        "is_repeated_return",
    ]
    returns_clean_df = (
        pd.DataFrame(valid_rows_prelim)[clean_cols]
        .sort_values("return_id")
        .reset_index(drop=True)
        if valid_rows_prelim
        else pd.DataFrame(columns=clean_cols)
    )

    audit_cols = [
        "return_id",
        "order_id",
        "order_item_id",
        "product_id",
        "return_date",
        "quantity_returned",
        "refund_amount",
        "return_reason",
        "return_status",
        "classification",
        "audit_reason",
        "notes",
    ]

    def _to_audit_df(rows: List[Dict[str, Any]], extra_cols: Optional[List[str]] = None) -> pd.DataFrame:
        cols = audit_cols + (extra_cols or [])
        if not rows:
            return pd.DataFrame(columns=cols)
        out = pd.DataFrame(rows)
        for c in cols:
            if c not in out.columns:
                out[c] = ""
        return out[cols].sort_values("return_id").reset_index(drop=True)

    orphan_df = _to_audit_df(orphan_rows)
    duplicate_df = _to_audit_df(duplicate_rows)
    excess_df = _to_audit_df(excess_rows, ["quantity_ordered", "prior_valid_returned_qty", "excess_qty"])
    invalid_df = _to_audit_df(invalid_rows)

    return returns_clean_df, orphan_df, duplicate_df, excess_df, invalid_df


def merge_and_aggregate(
    orders_clean: pd.DataFrame,
    items_clean: pd.DataFrame,
    returns_clean: pd.DataFrame,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, pd.DataFrame, Dict[str, Any]]:
    """
    Aggregates valid returns at order_item_id grain BEFORE joining to prevent join multiplication.
    Computes product-level, category-level (quantity-weighted), and top-5 return reason metrics.
    """
    # 1. Pre-aggregate valid returns strictly at the order_item_id level
    if len(returns_clean) > 0:
        item_return_agg = (
            returns_clean.groupby("order_item_id", as_index=False)
            .agg(
                valid_qty_returned=("quantity_returned", "sum"),
                valid_refund_amount=("refund_amount", "sum"),
                valid_return_events=("return_id", "count"),
                return_reasons=("return_reason", lambda s: " | ".join(sorted(set(s)))),
                first_return_date=("return_date", "min"),
                last_return_date=("return_date", "max"),
            )
        )
    else:
        item_return_agg = pd.DataFrame(
            columns=[
                "order_item_id",
                "valid_qty_returned",
                "valid_refund_amount",
                "valid_return_events",
                "return_reasons",
                "first_return_date",
                "last_return_date",
            ]
        )

    # 2. Safe 1-to-1 Left Join onto ORDER_ITEMS
    merged = items_clean.merge(item_return_agg, on="order_item_id", how="left")
    merged["valid_qty_returned"] = merged["valid_qty_returned"].fillna(0).astype(int)
    merged["valid_refund_amount"] = merged["valid_refund_amount"].fillna(0.0).round(2)
    merged["valid_return_events"] = merged["valid_return_events"].fillna(0).astype(int)
    merged["return_reasons"] = merged["return_reasons"].fillna("")
    merged["first_return_date"] = merged["first_return_date"].fillna("")
    merged["last_return_date"] = merged["last_return_date"].fillna("")

    # 3. Left Join Order-level fields from ORDERS
    order_cols = orders_clean[
        ["order_id", "customer_id", "order_date", "shipping_state", "payment_method", "order_status"]
    ]
    merged = merged.merge(order_cols, on="order_id", how="left")

    # Line-level classification flags
    merged["has_valid_return"] = merged["valid_qty_returned"] > 0
    merged["is_partial_return"] = (merged["valid_qty_returned"] > 0) & (
        merged["valid_qty_returned"] < merged["quantity_ordered"]
    )
    merged["is_repeated_return"] = merged["valid_return_events"] > 1
    merged["item_return_rate_pct"] = np.where(
        merged["quantity_ordered"] > 0,
        (merged["valid_qty_returned"] / merged["quantity_ordered"] * 100.0).round(2),
        0.0,
    )

    merged = merged.sort_values("order_item_id").reset_index(drop=True)

    # 4. Product-Level Return Rates (Quantity-Weighted + Order Incidence)
    # Identify primary top reason per product from valid returns joined to item product_id
    if len(returns_clean) > 0:
        ret_with_prod = returns_clean.merge(
            items_clean[["order_item_id", "product_id", "category"]],
            on="order_item_id",
            how="left",
            suffixes=("_ret", ""),
        )
        prod_reason_counts = (
            ret_with_prod.groupby(["product_id", "return_reason"], as_index=False)
            .agg(reason_units=("quantity_returned", "sum"), reason_cnt=("return_id", "count"))
            .sort_values(["product_id", "reason_units", "reason_cnt", "return_reason"], ascending=[True, False, False, True])
        )
        top_reason_by_prod = prod_reason_counts.drop_duplicates(subset=["product_id"], keep="first")[
            ["product_id", "return_reason"]
        ].rename(columns={"return_reason": "top_return_reason"})
    else:
        top_reason_by_prod = pd.DataFrame(columns=["product_id", "top_return_reason"])

    merged["returned_order_id"] = np.where(merged["has_valid_return"], merged["order_id"], np.nan)

    product_rates = (
        merged.groupby(["product_id", "product_name", "category"], as_index=False)
        .agg(
            total_orders_count=("order_id", "nunique"),
            total_order_items=("order_item_id", "count"),
            total_quantity_ordered=("quantity_ordered", "sum"),
            returned_orders_count=("returned_order_id", "nunique"),
            total_quantity_returned=("valid_qty_returned", "sum"),
            total_gross_sales_usd=("line_total", "sum"),
            total_refund_amount_usd=("valid_refund_amount", "sum"),
        )
    )

    product_rates = product_rates.merge(top_reason_by_prod, on="product_id", how="left")
    product_rates["top_return_reason"] = product_rates["top_return_reason"].fillna("None")
    product_rates["quantity_return_rate_pct"] = np.where(
        product_rates["total_quantity_ordered"] > 0,
        (product_rates["total_quantity_returned"] / product_rates["total_quantity_ordered"] * 100.0).round(2),
        0.0,
    )
    product_rates["order_return_incidence_pct"] = np.where(
        product_rates["total_orders_count"] > 0,
        (product_rates["returned_orders_count"] / product_rates["total_orders_count"] * 100.0).round(2),
        0.0,
    )
    product_rates["refund_rate_pct"] = np.where(
        product_rates["total_gross_sales_usd"] > 0,
        (product_rates["total_refund_amount_usd"] / product_rates["total_gross_sales_usd"] * 100.0).round(2),
        0.0,
    )
    product_rates["total_gross_sales_usd"] = product_rates["total_gross_sales_usd"].round(2)
    product_rates["total_refund_amount_usd"] = product_rates["total_refund_amount_usd"].round(2)
    product_rates = product_rates.sort_values("product_id").reset_index(drop=True)

    # 5. Category-Level Return Rates (Strictly Quantity-Weighted Aggregation)
    category_rates = (
        merged.groupby("category", as_index=False)
        .agg(
            total_products=("product_id", "nunique"),
            total_orders_count=("order_id", "nunique"),
            total_quantity_ordered=("quantity_ordered", "sum"),
            returned_orders_count=("returned_order_id", "nunique"),
            total_quantity_returned=("valid_qty_returned", "sum"),
            total_gross_sales_usd=("line_total", "sum"),
            total_refund_amount_usd=("valid_refund_amount", "sum"),
        )
    )
    category_rates["quantity_return_rate_pct"] = np.where(
        category_rates["total_quantity_ordered"] > 0,
        (category_rates["total_quantity_returned"] / category_rates["total_quantity_ordered"] * 100.0).round(2),
        0.0,
    )
    category_rates["order_return_incidence_pct"] = np.where(
        category_rates["total_orders_count"] > 0,
        (category_rates["returned_orders_count"] / category_rates["total_orders_count"] * 100.0).round(2),
        0.0,
    )
    category_rates["refund_rate_pct"] = np.where(
        category_rates["total_gross_sales_usd"] > 0,
        (category_rates["total_refund_amount_usd"] / category_rates["total_gross_sales_usd"] * 100.0).round(2),
        0.0,
    )
    category_rates["total_gross_sales_usd"] = category_rates["total_gross_sales_usd"].round(2)
    category_rates["total_refund_amount_usd"] = category_rates["total_refund_amount_usd"].round(2)
    category_rates = category_rates.sort_values(
        ["quantity_return_rate_pct", "category"], ascending=[False, True]
    ).reset_index(drop=True)

    # Drop temporary helper column from merged export
    merged = merged.drop(columns=["returned_order_id"])

    # 6. Top 5 Return Reasons (Valid Returns Only)
    if len(returns_clean) > 0:
        reason_agg = (
            returns_clean.groupby("return_reason", as_index=False)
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
        total_events = int(reason_agg["return_event_count"].sum())
        total_units = int(reason_agg["total_units_returned"].sum())
        reason_agg["share_of_return_events_pct"] = np.where(
            total_events > 0, (reason_agg["return_event_count"] / total_events * 100.0).round(2), 0.0
        )
        reason_agg["share_of_returned_units_pct"] = np.where(
            total_units > 0, (reason_agg["total_units_returned"] / total_units * 100.0).round(2), 0.0
        )
        reason_agg["total_refund_amount_usd"] = reason_agg["total_refund_amount_usd"].round(2)
        top_5_reasons = reason_agg.head(5).copy()
        top_5_reasons.insert(0, "rank", range(1, len(top_5_reasons) + 1))
    else:
        top_5_reasons = pd.DataFrame(
            columns=[
                "rank",
                "return_reason",
                "return_event_count",
                "total_units_returned",
                "total_refund_amount_usd",
                "share_of_return_events_pct",
                "share_of_returned_units_pct",
            ]
        )

    # 7. Global Order-Level & Quantity-Level Summary KPIs
    total_orders = int(orders_clean["order_id"].nunique())
    returned_orders = int(merged.loc[merged["has_valid_return"], "order_id"].nunique())
    total_qty_ordered = int(merged["quantity_ordered"].sum())
    total_qty_returned = int(merged["valid_qty_returned"].sum())
    total_gross_sales = round(float(merged["line_total"].sum()), 2)
    total_refund_usd = round(float(merged["valid_refund_amount"].sum()), 2)

    kpis = {
        "total_orders": total_orders,
        "total_order_items": int(len(merged)),
        "total_units_ordered": total_qty_ordered,
        "total_valid_units_returned": total_qty_returned,
        "overall_quantity_return_rate_pct": round(
            (total_qty_returned / total_qty_ordered * 100.0) if total_qty_ordered > 0 else 0.0, 2
        ),
        "orders_with_valid_returns": returned_orders,
        "order_return_incidence_pct": round(
            (returned_orders / total_orders * 100.0) if total_orders > 0 else 0.0, 2
        ),
        "total_gross_sales_usd": total_gross_sales,
        "total_valid_refund_amount_usd": total_refund_usd,
        "overall_refund_rate_pct": round(
            (total_refund_usd / total_gross_sales * 100.0) if total_gross_sales > 0 else 0.0, 2
        ),
    }

    return merged, product_rates, category_rates, top_5_reasons, kpis


def run_etl_pipeline(raw_dir: Path, cleaned_dir: Path) -> Dict[str, Any]:
    """Executes the complete end-to-end ETL pipeline and exports all 12 cleaned & audit outputs."""
    cleaned_dir.mkdir(parents=True, exist_ok=True)
    audit = AuditLogger()

    logger.info("Phase 3 ETL starting. Reading raw datasets from %s", raw_dir)
    orders_raw, items_raw, returns_raw, raw_hashes = ingest_raw_datasets(raw_dir)

    orders_clean = clean_orders(orders_raw, audit)
    items_clean = clean_order_items(items_raw, orders_clean, audit)
    returns_clean, orphan_df, duplicate_df, excess_df, invalid_df = classify_and_clean_returns(
        returns_raw, orders_clean, items_clean, audit
    )

    merged_df, product_rates_df, category_rates_df, top_5_df, kpis = merge_and_aggregate(
        orders_clean, items_clean, returns_clean
    )

    # Verify raw files were never modified during processing
    for fname, initial_hash in raw_hashes.items():
        current_hash = compute_file_sha256(raw_dir / fname)
        if current_hash != initial_hash:
            raise RuntimeError(f"Raw data integrity violation: {fname} changed during execution!")

    # Write CSV outputs deterministically
    orders_clean.to_csv(cleaned_dir / "orders_cleaned.csv", index=False)
    items_clean.to_csv(cleaned_dir / "order_items_cleaned.csv", index=False)
    returns_clean.to_csv(cleaned_dir / "returns_cleaned.csv", index=False)
    merged_df.to_csv(cleaned_dir / "merged_returns_analysis.csv", index=False)
    product_rates_df.to_csv(cleaned_dir / "product_return_rates.csv", index=False)
    category_rates_df.to_csv(cleaned_dir / "category_return_rates.csv", index=False)
    top_5_df.to_csv(cleaned_dir / "top_5_return_reasons.csv", index=False)
    orphan_df.to_csv(cleaned_dir / "orphan_returns_audit.csv", index=False)
    duplicate_df.to_csv(cleaned_dir / "duplicate_returns_audit.csv", index=False)
    excess_df.to_csv(cleaned_dir / "excess_returns_audit.csv", index=False)

    # Build data_quality_report.json
    quality_report = {
        "pipeline": "NIVARA Retail Returns ETL v1.0",
        "raw_input_hashes_sha256": raw_hashes,
        "raw_record_counts": {
            "orders_raw": int(len(orders_raw)),
            "order_items_raw": int(len(items_raw)),
            "returns_raw": int(len(returns_raw)),
        },
        "cleaned_record_counts": {
            "orders_cleaned": int(len(orders_clean)),
            "order_items_cleaned": int(len(items_clean)),
            "returns_cleaned_valid": int(len(returns_clean)),
            "merged_order_item_rows": int(len(merged_df)),
        },
        "return_classification_breakdown": {
            "VALID_RETURN": int(len(returns_clean)),
            "ORPHAN_RETURN": int(len(orphan_df)),
            "DUPLICATE_RETURN": int(len(duplicate_df)),
            "EXCESS_RETURN": int(len(excess_df)),
            "INVALID_RETURN": int(len(invalid_df)),
            "total_reconciled": int(
                len(returns_clean) + len(orphan_df) + len(duplicate_df) + len(excess_df) + len(invalid_df)
            ),
        },
        "valid_return_subtypes": {
            "valid_partial_returns": int(returns_clean["is_partial_return"].sum()) if len(returns_clean) else 0,
            "valid_repeated_return_records": int(returns_clean["is_repeated_return"].sum()) if len(returns_clean) else 0,
            "valid_repeated_return_items": int(merged_df["is_repeated_return"].sum()) if len(merged_df) else 0,
        },
        "cleaning_counters": audit.counters,
        "cleaning_audit_log": audit.events,
        "invalid_returns_records": invalid_df.to_dict(orient="records") if len(invalid_df) else [],
    }

    with (cleaned_dir / "data_quality_report.json").open("w", encoding="utf-8") as f:
        json.dump(quality_report, f, indent=2)

    # Build analytics_summary.json
    benchmark_ids = ["PRD-001", "PRD-002", "PRD-003", "PRD-004", "PRD-005"]
    benchmark_df = product_rates_df[product_rates_df["product_id"].isin(benchmark_ids)]

    analytics_summary = {
        "kpis": kpis,
        "anomaly_summary": {
            "orphan_returns_count": int(len(orphan_df)),
            "duplicate_returns_count": int(len(duplicate_df)),
            "excess_returns_count": int(len(excess_df)),
            "invalid_returns_count": int(len(invalid_df)),
        },
        "benchmark_products": benchmark_df.to_dict(orient="records"),
        "category_return_rates": category_rates_df.to_dict(orient="records"),
        "top_5_return_reasons": top_5_df.to_dict(orient="records"),
    }

    with (cleaned_dir / "analytics_summary.json").open("w", encoding="utf-8") as f:
        json.dump(analytics_summary, f, indent=2)

    logger.info("ETL complete. All 12 output artifacts written to %s", cleaned_dir)
    logger.info(
        "Summary: %d orders | %d items | %d valid returns | %d orphans | %d duplicates | %d excess | %d invalid",
        len(orders_clean),
        len(items_clean),
        len(returns_clean),
        len(orphan_df),
        len(duplicate_df),
        len(excess_df),
        len(invalid_df),
    )

    return {
        "quality_report": quality_report,
        "analytics_summary": analytics_summary,
    }


def main() -> None:
    repo_analytics = Path(__file__).resolve().parent.parent
    raw_dir = repo_analytics / "data" / "raw"
    cleaned_dir = repo_analytics / "data" / "cleaned"
    run_etl_pipeline(raw_dir, cleaned_dir)


if __name__ == "__main__":
    main()
