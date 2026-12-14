// =============================================================================
// NIVARA Retail Product Returns & Refund Analysis — Power Query M Scripts
// Compatible with Power BI Desktop (CSV connector, schema-typed for Star Model)
// Usage: Create a Text parameter named `pCleanedDataFolder` pointing to:
//   C:\Users\singh\.gemini\antigravity\scratch\NIVARA\analytics\data\cleaned
// =============================================================================

// -----------------------------------------------------------------------------
// 1. Parameter: pCleanedDataFolder
// -----------------------------------------------------------------------------
// "C:\Users\singh\.gemini\antigravity\scratch\NIVARA\analytics\data\cleaned" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]

// -----------------------------------------------------------------------------
// 2. ORDERS (2,800 rows)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pCleanedDataFolder & "\orders_cleaned.csv"),
        [Delimiter=",", Columns=12, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    ChangedTypes = Table.TransformColumnTypes(PromotedHeaders, {
        {"order_id", type text},
        {"customer_id", type text},
        {"customer_name", type text},
        {"customer_email", type text},
        {"order_date", type date},
        {"shipping_address", type text},
        {"shipping_city", type text},
        {"shipping_state", type text},
        {"shipping_country", type text},
        {"payment_method", type text},
        {"order_status", type text},
        {"total_order_amount", Currency.Type}
    })
in
    ChangedTypes;

// -----------------------------------------------------------------------------
// 3. ORDER_ITEMS (4,946 rows)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pCleanedDataFolder & "\order_items_cleaned.csv"),
        [Delimiter=",", Columns=8, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    ChangedTypes = Table.TransformColumnTypes(PromotedHeaders, {
        {"order_item_id", type text},
        {"order_id", type text},
        {"product_id", type text},
        {"product_name", type text},
        {"category", type text},
        {"quantity_ordered", Int64.Type},
        {"unit_price", Currency.Type},
        {"line_total", Currency.Type}
    }),
    AddedBenchmarkFlag = Table.AddColumn(
        ChangedTypes,
        "is_benchmark_sku",
        each List.Contains({"PRD-001", "PRD-002", "PRD-003", "PRD-004", "PRD-005"}, [product_id]),
        type logical
    )
in
    AddedBenchmarkFlag;

// -----------------------------------------------------------------------------
// 4. RETURNS (447 valid rows)
// -----------------------------------------------------------------------------
let
    Source = Csv.Document(
        File.Contents(pCleanedDataFolder & "\returns_cleaned.csv"),
        [Delimiter=",", Columns=13, Encoding=65001, QuoteStyle=QuoteStyle.Csv]
    ),
    PromotedHeaders = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    ChangedTypes = Table.TransformColumnTypes(PromotedHeaders, {
        {"return_id", type text},
        {"order_id", type text},
        {"order_item_id", type text},
        {"product_id", type text},
        {"return_date", type date},
        {"quantity_returned", Int64.Type},
        {"refund_amount", Currency.Type},
        {"return_reason", type text},
        {"return_status", type text},
        {"notes", type text},
        {"classification", type text},
        {"is_partial_return", type logical},
        {"is_repeated_return", type logical}
    })
in
    ChangedTypes;

// -----------------------------------------------------------------------------
// 5. DIM_CALENDAR (Covers full 2025-01-01 through 2026-01-31 spillover month)
// -----------------------------------------------------------------------------
let
    StartDate = #date(2025, 1, 1),
    EndDate = #date(2026, 1, 31),
    DayCount = Duration.Days(EndDate - StartDate) + 1,
    DateList = List.Dates(StartDate, DayCount, #duration(1, 0, 0, 0)),
    DateTable = Table.FromList(DateList, Splitter.SplitByNothing(), {"Date"}),
    TypedDate = Table.TransformColumnTypes(DateTable, {{"Date", type date}}),
    WithYear = Table.AddColumn(TypedDate, "Year", each Date.Year([Date]), Int64.Type),
    WithMonthNum = Table.AddColumn(WithYear, "MonthNumber", each Date.Month([Date]), Int64.Type),
    WithMonthYm = Table.AddColumn(WithMonthNum, "MonthYM", each Date.ToText([Date], "yyyy-MM"), type text),
    WithMonthLabel = Table.AddColumn(WithMonthYm, "MonthLabel", each Date.ToText([Date], "MMM yyyy"), type text),
    WithMonthSort = Table.AddColumn(WithMonthLabel, "MonthSortKey", each [Year] * 100 + [MonthNumber], Int64.Type)
in
    WithMonthSort;

// -----------------------------------------------------------------------------
// 6. Audit Tables (Orphan = 20, Duplicate = 8, Excess = 15)
// -----------------------------------------------------------------------------
let
    OrphanRaw = Csv.Document(File.Contents(pCleanedDataFolder & "\orphan_returns_audit.csv"), [Delimiter=",", Columns=12, Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    OrphanPromoted = Table.PromoteHeaders(OrphanRaw, [PromoteAllScalars=true]),
    OrphanTyped = Table.TransformColumnTypes(OrphanPromoted, {{"quantity_returned", Int64.Type}, {"refund_amount", Currency.Type}})
in
    OrphanTyped;

let
    DupRaw = Csv.Document(File.Contents(pCleanedDataFolder & "\duplicate_returns_audit.csv"), [Delimiter=",", Columns=12, Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    DupPromoted = Table.PromoteHeaders(DupRaw, [PromoteAllScalars=true]),
    DupTyped = Table.TransformColumnTypes(DupPromoted, {{"quantity_returned", Int64.Type}, {"refund_amount", Currency.Type}})
in
    DupTyped;

let
    ExcessRaw = Csv.Document(File.Contents(pCleanedDataFolder & "\excess_returns_audit.csv"), [Delimiter=",", Columns=15, Encoding=65001, QuoteStyle=QuoteStyle.Csv]),
    ExcessPromoted = Table.PromoteHeaders(ExcessRaw, [PromoteAllScalars=true]),
    ExcessTyped = Table.TransformColumnTypes(ExcessPromoted, {
        {"quantity_returned", Int64.Type},
        {"refund_amount", Currency.Type},
        {"quantity_ordered", Int64.Type},
        {"prior_valid_returned_qty", Int64.Type},
        {"excess_qty", Int64.Type}
    })
in
    ExcessTyped;
