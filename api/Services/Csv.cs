using System.Globalization;
using System.Text;
using Api.Dtos;

namespace Api.Services;

// A column of a CSV file: its heading, and its value in a row.
public record CsvColumn<T>(string Heading, Func<T, object?> Value);

// Writes CSV files the way Excel and Google Sheets read them: UTF-8 with a byte order mark (without it,
// Excel shows £ as Â£), commas between values, CRLF line ends, and quotes round any value with a comma,
// quote or line break in it. Numbers have a full stop for the decimal point and no thousands commas, and
// times are yyyy-MM-dd HH:mm, so a spreadsheet reads them as numbers and dates.
public static class Csv
{
    // The most rows one file holds: an export of more is turned down, to narrow the filters first.
    public const int MaxRows = 50_000;

    public static byte[] Write<T>(IEnumerable<T> rows, IReadOnlyList<CsvColumn<T>> columns)
    {
        var csv = new StringBuilder();
        AppendLine(csv, columns.Select(c => Text(c.Heading)));
        foreach (var row in rows)
            AppendLine(csv, columns.Select(c => Format(c.Value(row))));
        return [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(csv.ToString())];
    }

    private static void AppendLine(StringBuilder csv, IEnumerable<string> values) =>
        csv.AppendJoin(',', values).Append("\r\n");

    private static string Format(object? value) => value switch
    {
        null => "",
        string text => Text(text),
        decimal money => money.ToString("0.00", CultureInfo.InvariantCulture),   // every decimal here is money
        DateTime time => time.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
        IFormattable other => other.ToString(null, CultureInfo.InvariantCulture),   // whole numbers, statuses
        _ => Text(value.ToString() ?? ""),
    };

    // A value written as text: quoted when it has a comma, quote or line break in it, and kept from being
    // run as a formula. A spreadsheet runs a value that starts with = + - or @ (a customer named
    // "=HYPERLINK(…)" would become a link to anywhere), so such a value gets an apostrophe in front.
    private static string Text(string text)
    {
        if (text.Length > 0 && "=+-@\t\r".Contains(text[0])) text = "'" + text;
        return text.AsSpan().IndexOfAny(",\"\r\n") >= 0 ? $"\"{text.Replace("\"", "\"\"")}\"" : text;
    }
}

// The columns of each list's CSV file: the list's own, in its order, without the row numbers. Money
// columns say £ in the heading, so their values can be plain numbers that add up.
public static class CsvColumns
{
    public static readonly CsvColumn<OrderSummaryDto>[] Orders =
    [
        new("Order", o => o.Id),
        new("Customer", o => o.Customer),
        new("Status", o => o.Status),
        new("Placed", o => o.PlacedAt),
        new("Lines", o => o.LineCount),
        new("Total (£)", o => o.Total),
    ];

    public static readonly CsvColumn<OrderItemDto>[] Items =
    [
        new("Order", i => i.OrderId),
        new("Customer", i => i.Customer),
        new("Product", i => i.Product),
        new("SKU", i => i.Sku),
        new("Status", i => i.Status),
        new("Placed", i => i.PlacedAt),
        new("Qty", i => i.Quantity),
        new("Unit price (£)", i => i.UnitPrice),
        new("Total (£)", i => i.Total),
    ];

    public static readonly CsvColumn<CustomerListDto>[] Customers =
    [
        new("Customer", c => c.Name),
        new("Email", c => c.Email),
        new("Phone", c => c.Phone),
        new("Orders", c => c.Orders),
        new("Units bought", c => c.Units),
        new("Revenue (£)", c => c.Revenue),
        new("Last ordered", c => c.LastOrderedAt),
    ];

    public static readonly CsvColumn<ProductListDto>[] Products =
    [
        new("SKU", p => p.Sku),
        new("Product", p => p.Name),
        new("Price (£)", p => p.Price),
        new("Orders", p => p.Orders),
        new("Units sold", p => p.Units),
        new("Revenue (£)", p => p.Revenue),
        new("Last ordered", p => p.LastOrderedAt),
    ];
}
