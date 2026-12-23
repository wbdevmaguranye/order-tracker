using Api.Entities;
using Microsoft.AspNetCore.Mvc;

namespace Api.Dtos;

// NextStatuses: what the status may change to now, for the list's bulk change.
public record OrderSummaryDto(int Id, string Customer, OrderStatus Status, DateTime PlacedAt, decimal Total, int LineCount)
{
    public IReadOnlyList<OrderStatus> NextStatuses => OrderStatusRules.NextFrom(Status);
}

// An order as "select all matching" needs it: enough to send a bulk change (its id, and the status it's
// in now), and to tell which changes it's open to.
public record OrderStatusRowDto(int Id, OrderStatus Status)
{
    public IReadOnlyList<OrderStatus> NextStatuses => OrderStatusRules.NextFrom(Status);
}

// Id: to change or remove the line. ProductId and Sku: to link a line to the product's other sales, and
// for picking.
public record OrderLineDto(int Id, int ProductId, string Product, string Sku, int Quantity, decimal UnitPrice);

public record OrderStatusChangeDto(int Id, OrderStatus From, OrderStatus To, DateTime ChangedAt, string? Note);

// A change to the order's address or tracking, as text. From null: it was added; To null: removed.
public record OrderEditDto(int Id, OrderEditField Field, string? From, string? To, DateTime ChangedAt);

// History: the recorded status changes, oldest first. Changes made before history was kept aren't in
// it, so it can have gaps (the page shows them). Edits: the changes to its address and tracking, oldest
// first. NextStatuses: what the status may change to now. CustomerId: to fetch the customer's details and
// other orders. ShippingAddress: null until it's given.
public record OrderDetailDto(
    int Id, int CustomerId, string Customer, OrderStatus Status, DateTime PlacedAt, string? Note,
    Address? ShippingAddress, string? Carrier, string? TrackingNumber,
    List<OrderLineDto> Lines, List<OrderStatusChangeDto> History, List<OrderEditDto> Edits)
{
    public decimal Total => Lines.Sum(l => l.Quantity * l.UnitPrice);
    public IReadOnlyList<OrderStatus> NextStatuses => OrderStatusRules.NextFrom(Status);

    // What the page may edit now (OrderStatusRules), so it offers only what will be accepted.
    public bool CanEditAddress => OrderStatusRules.CanEditAddress(Status, ShippingAddress is not null);
    public bool CanEditTracking => OrderStatusRules.CanEditTracking(Status);
    public bool CanEditLines => OrderStatusRules.CanEditLines(Status);
}

// A line to add to an order: a product, at today's price, and how many.
public record AddLineRequest(int ProductId, int Quantity)
{
    public const int MaxQuantity = 10_000;

    public string? Validate() => CheckQuantity(Quantity);

    public static string? CheckQuantity(int quantity) =>
        quantity is < 1 or > MaxQuantity ? $"The quantity must be from 1 to {MaxQuantity:N0}." : null;
}

// What became of adding a line. UnknownProduct: no product has that id.
public enum AddLineResult { Added, NotFound, NotAllowed, Moved, UnknownProduct }

// A new quantity for a line. The line keeps the price it was added at.
public record ChangeLineRequest(int Quantity)
{
    public string? Validate() => AddLineRequest.CheckQuantity(Quantity);
}

// What became of changing or removing a line. LineNotFound: the order has no such line (someone removed
// it). LastLine: it's the order's only line, and an order needs one (cancel it instead).
public enum LineEditResult { Changed, NotFound, LineNotFound, NotAllowed, Moved, LastLine }

// From: the status the user saw. If the order has moved on since, the change is refused rather than
// applied to a status they never saw. Note: optional, kept in the history (up to 500 characters).
// Carrier, TrackingNumber: optional, and only with To = Shipped (the bulk change has none).
public record UpdateStatusRequest(
    OrderStatus From, OrderStatus To, string? Note, string? Carrier = null, string? TrackingNumber = null)
{
    public string? ValidateTracking() =>
        (Input.Clean(Carrier) ?? Input.Clean(TrackingNumber)) is not null && To != OrderStatus.Shipped
            ? "A carrier and tracking number go with marking an order as shipped."
            : new TrackingRequest(Carrier, TrackingNumber).Validate();
}

// A shipping address as sent to be saved: checked (Validate), then tidied into an Address (ToAddress).
public record AddressRequest(string? Name, string? Line1, string? Line2, string? City, string? Postcode, string? Country)
{
    public string? Validate()
    {
        string[] missing =
        [
            .. new[] { ("first line", Line1), ("town or city", City), ("postcode", Postcode), ("country", Country) }
                .Where(f => Input.Clean(f.Item2) is null)
                .Select(f => f.Item1),
        ];
        if (missing.Length > 0)
            return $"The address needs a {string.Join(", ", missing[..^1])}{(missing.Length > 1 ? " and " : "")}{missing[^1]}.";

        return Input.TooLong("The name", Name, Address.NameMaxLength)
            ?? Input.TooLong("The first line", Line1, Address.LineMaxLength)
            ?? Input.TooLong("The second line", Line2, Address.LineMaxLength)
            ?? Input.TooLong("The town or city", City, Address.CityMaxLength)
            ?? Input.TooLong("The postcode", Postcode, Address.PostcodeMaxLength)
            ?? Input.TooLong("The country", Country, Address.CountryMaxLength);
    }

    // Call after Validate: the required parts are there. Postcodes are kept in capitals.
    public Address ToAddress() => new(
        Input.Clean(Name), Input.Clean(Line1)!, Input.Clean(Line2), Input.Clean(City)!,
        Input.Clean(Postcode)!.ToUpperInvariant(), Input.Clean(Country)!);
}

// Who delivers the order and their tracking number. Both blank: there's none.
public record TrackingRequest(string? Carrier, string? TrackingNumber)
{
    public string? Validate() =>
        Input.TooLong("The carrier", Carrier, Order.CarrierMaxLength)
        ?? Input.TooLong("The tracking number", TrackingNumber, Order.TrackingNumberMaxLength);
}

// Typed text as it's kept: trimmed, and null when there's nothing but spaces.
public static class Input
{
    public static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    public static string? TooLong(string what, string? text, int max) =>
        Clean(text)?.Length > max ? $"{what} can be up to {max} characters." : null;
}

// What became of an edit to an order. NotAllowed: its status doesn't allow it (OrderStatusRules);
// Moved: someone changed the order's status while it was being edited.
public enum OrderEditResult { Changed, NotFound, NotAllowed, Moved }

public enum StatusChangeResult { Changed, NotFound, Moved, NotAllowed, NoteTooLong }

// The same change for many orders (the order list's bulk change). Each order comes with the status the
// user saw it in, as From does for one order. The note, if any, goes into each order's history.
public record BulkStatusChangeRequest(List<OrderSeenAs> Orders, OrderStatus To, string? Note)
{
    public const int MaxOrders = 100;

    // What's wrong with the request as a whole, if anything: checked before any order is changed.
    public string? Validate() =>
        Orders is not { Count: > 0 } ? "Choose at least one order." :
        Orders.Count > MaxOrders ? $"At most {MaxOrders} orders can be changed at once." :
        Orders.DistinctBy(o => o.Id).Count() != Orders.Count ? "An order is in the list twice." :
        Note?.Trim().Length > OrderStatusChange.NoteMaxLength ? $"A note can be up to {OrderStatusChange.NoteMaxLength} characters." :
        null;
}

public record OrderSeenAs(int Id, OrderStatus From);

// Changed: the orders now in the new status. Skipped: the ones left as they were, and why (Moved: someone
// changed it after the user chose it; NotFound: it no longer exists).
public record BulkStatusChangeDto(List<int> Changed, List<SkippedOrderDto> Skipped);
public record SkippedOrderDto(int Id, StatusChangeResult Reason);

public record PlaceOrderLine(int ProductId, int Quantity);

// A new order: who it's for, what's in it (each product once, at today's price), and where it goes, if
// that's known yet: it can be added later, until the order ships.
public record PlaceOrderRequest(int CustomerId, List<PlaceOrderLine>? Lines, AddressRequest? ShippingAddress = null)
{
    public const int MaxLines = 100;

    public string? Validate()
    {
        if (Lines is not { Count: > 0 } || Lines.Any(l => l is null)) return "An order needs at least one line.";
        if (Lines.Count > MaxLines) return $"An order can have up to {MaxLines} lines.";
        if (Lines.DistinctBy(l => l.ProductId).Count() < Lines.Count)
            return "Each product can be on a new order once: give it the whole quantity.";
        return Lines.Select(l => AddLineRequest.CheckQuantity(l.Quantity)).FirstOrDefault(p => p is not null)
            ?? ShippingAddress?.Validate();
    }
}

// The filters of the order list and its totals, read from the query string. A list takes several values
// by repeating its key: ?status=New&status=Cancelled&order=11003&order=9887&customer=344.
// from, to: days placed (yyyy-MM-dd), both included. A filter that is left out doesn't filter.
public record OrderFilter(
    [FromQuery(Name = "status")] OrderStatus[]? Statuses,
    [FromQuery(Name = "order")] int[]? OrderIds,
    [FromQuery(Name = "customer")] int[]? CustomerIds,
    DateOnly? From,
    DateOnly? To);

// Choices for the order number and customer pick lists.
public record OrderOptionDto(int Id, string Customer);
public record CustomerOptionDto(int Id, string Name);

// Totals over every order that matches the filters, not just one page.
public record OrderTotalsDto(int Orders, int Customers, int LineItems, decimal Value);

// The item list's filters: the order list's filters, applied to each item's order, plus products
// (?product=1&product=4). Same query names as OrderFilter, so a link can move between the two lists.
public record ItemFilter(
    [FromQuery(Name = "status")] OrderStatus[]? Statuses,
    [FromQuery(Name = "order")] int[]? OrderIds,
    [FromQuery(Name = "customer")] int[]? CustomerIds,
    DateOnly? From,
    DateOnly? To,
    [FromQuery(Name = "product")] int[]? ProductIds)
{
    public OrderFilter ToOrderFilter() => new(Statuses, OrderIds, CustomerIds, From, To);
}

// One line of an order, with its order's details, for the item list.
public record OrderItemDto(
    int Id, int OrderId, string Customer, OrderStatus Status, DateTime PlacedAt,
    string Product, string Sku, int Quantity, decimal UnitPrice, decimal Total);

// Totals over every item that matches the filters. Units: the quantities added up.
public record ItemTotalsDto(int LineItems, int Orders, int Units, decimal Value);

// Choices for the product pick list. Price: today's, for adding a line to an order.
public record ProductOptionDto(int Id, string Sku, string Name, decimal Price);

// The product list's filters: which products (?product=1&product=4), and which orders their sales figures
// count (status, from, to: the same names and meaning as OrderFilter). With any order filter on, only
// products sold in a matching order are listed; with none, every product is, sold or not.
public record ProductFilter(
    [FromQuery(Name = "product")] int[]? ProductIds,
    [FromQuery(Name = "status")] OrderStatus[]? Statuses,
    DateOnly? From,
    DateOnly? To)
{
    public OrderFilter ToOrderFilter() => new(Statuses, null, null, From, To);
    public bool FiltersOrders => Statuses is { Length: > 0 } || From is not null || To is not null;
}

// A row of the product list: the product, and its sales in the orders the filter counts.
public record ProductListDto(
    int Id, string Sku, string Name, decimal Price,
    int Orders, int Units, decimal Revenue, DateTime? LastOrderedAt);

// Totals over every product that matches the filters. Orders: orders with any of those products.
public record ProductTotalsDto(int Products, int Orders, int Units, decimal Revenue);

// The customer list's filters: which customers (?customer=1&customer=4), and which of their orders the
// figures count (status, from, to: as on the order list). With any order filter on, only customers with
// a matching order are listed; with none, every customer is, ordered or not.
public record CustomerFilter(
    [FromQuery(Name = "customer")] int[]? CustomerIds,
    [FromQuery(Name = "status")] OrderStatus[]? Statuses,
    DateOnly? From,
    DateOnly? To)
{
    public OrderFilter ToOrderFilter() => new(Statuses, null, null, From, To);
    public bool FiltersOrders => Statuses is { Length: > 0 } || From is not null || To is not null;
}

// A row of the customer list: the customer, and their orders the filter counts.
public record CustomerListDto(
    int Id, string Name, string? Email, string? Phone,
    int Orders, int Units, decimal Revenue, DateTime? LastOrderedAt);

// Totals over every customer that matches the filters.
public record CustomerTotalsDto(int Customers, int Orders, int Units, decimal Revenue);

public record PagedResult<T>(List<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
}