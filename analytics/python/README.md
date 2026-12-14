# NIVARA Retail Returns & Refund Analysis — Python ETL Pipeline

This module implements Phase 3 of the **Product Returns and Refund Analysis** extension: reading the normalized raw CSV datasets, cleaning and standardizing dirty fields, classifying return anomalies without silent deletion, preventing join multiplication via item-grain pre-aggregation, and verifying all mandatory benchmarks and edge cases.

---

## 1. Prerequisites & Python Installation (Windows)

If Python is not yet installed on your Windows machine (e.g., `python --version` or `py --version` triggers the Microsoft Store stub or fails):

### Option A: Install via Windows Package Manager (`winget`)
Run in PowerShell:
```powershell
winget install -e --id Python.Python.3.12 --scope machine
```
*(Restart your terminal after installation so the updated `PATH` takes effect.)*

### Option B: Install via Official Python Installer
1. Download Python 3.11+ from https://www.python.org/downloads/windows/
2. Run the installer and **check the box "Add python.exe to PATH"**.
3. Verify installation in a new terminal:
```powershell
python --version
```

---

## 2. Virtual Environment & Dependency Installation

Navigate to the `analytics/python` directory and install `pandas` and `numpy`:

```powershell
cd analytics\python

# Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install required libraries
pip install -r requirements.txt
```

*(Note: If PowerShell execution policy blocks `Activate.ps1`, invoke Python directly via `.\.venv\Scripts\python.exe`.)*

---

## 3. Running the ETL Pipeline & Verification Suite

### Execute ETL Pipeline Only
Reads `analytics/data/raw/*.csv` (read-only) and produces all 12 cleaned, aggregated, and audit outputs in `analytics/data/cleaned/`:

```powershell
python etl_pipeline.py
```

### Execute Automated Verification & Unit Tests
Runs all 9 edge-case unit tests (`TestReturnAnalyticsEdgeCases`), executes `etl_pipeline.py`, verifies all 5 mandatory benchmark products (`PRD-001` through `PRD-005`), checks record reconciliation, confirms zero join multiplication, and validates byte-for-byte reproducibility across consecutive runs:

```powershell
python verify_calculations.py
```

---

## 4. Pipeline Logic & Classification Rules

### Return Classification Precedence
1. **`DUPLICATE_RETURN`**: Subsequent occurrences of an already-seen `return_id`. First canonical record is retained for evaluation; duplicates are logged to `duplicate_returns_audit.csv`.
2. **`INVALID_RETURN`**: Missing `return_id`, missing/unparseable `return_date`, non-positive/non-numeric `quantity_returned`, or negative/non-numeric `refund_amount`. Retained in `data_quality_report.json`.
3. **`ORPHAN_RETURN`**: Missing `order_id` or `order_item_id`, unmatched foreign keys against `orders_cleaned` or `order_items_cleaned`, or mismatched `order_id` parent reference. Logged to `orphan_returns_audit.csv`.
4. **`EXCESS_RETURN`**: Valid FK and fields, but adding `quantity_returned` causes cumulative returns for that `order_item_id` to exceed `quantity_ordered` (or `quantity_ordered <= 0`). Logged to `excess_returns_audit.csv` and excluded from valid return counts.
5. **`VALID_RETURN`**: Passed all checks and fits within `quantity_ordered`. Includes valid partial returns and valid repeated returns (multiple distinct `return_id`s on the same `order_item_id` whose cumulative sum $\le$ `quantity_ordered`).

### Join Multiplication Prevention
Before joining with `order_items_cleaned`, `returns_cleaned` is strictly aggregated at the `order_item_id` grain (`SUM(quantity_returned)`, `SUM(refund_amount)`, `COUNT(return_id)`). All category-level return rates are calculated using quantity-weighted totals:

$$\text{Quantity Return Rate (\%)} = \frac{\sum \text{Valid Quantity Returned}}{\sum \text{Total Quantity Ordered}} \times 100$$

---

## 5. Generated Output Artifacts (`analytics/data/cleaned/`)

| File | Description |
| :--- | :--- |
| `orders_cleaned.csv` | Standardized order headers (`YYYY-MM-DD` dates, trimmed strings, normalized payment/status). |
| `order_items_cleaned.csv` | Standardized order line items with validated numeric types and missing-product guards. |
| `returns_cleaned.csv` | Valid return records (`VALID_RETURN`) with partial and repeated return flags. |
| `merged_returns_analysis.csv` | Item-grain merged table combining `order_items`, pre-aggregated returns, and `orders`. |
| `product_return_rates.csv` | Product-level ordered/returned quantities, return rates, refund totals, and top return reason. |
| `category_return_rates.csv` | Category-level quantity-weighted return rates, order incidence, and refund totals. |
| `top_5_return_reasons.csv` | Ranked top 5 return reasons by valid returned units and event counts. |
| `orphan_returns_audit.csv` | Isolated orphan returns with specific FK failure diagnostics. |
| `duplicate_returns_audit.csv` | Isolated duplicate `return_id` records discarded from metric aggregation. |
| `excess_returns_audit.csv` | Isolated excess-quantity returns with ordered/prior/attempted/excess unit breakdown. |
| `data_quality_report.json` | Complete audit trail, SHA-256 raw hashes, cleaning counters, and reconciliation totals. |
| `analytics_summary.json` | Executive KPI summary, benchmark product table, category rates, and top 5 reasons. |
