using Api.Entities;

namespace Api.Dtos;

public record OrderSummaryDto(int Id, string Customer, OrderStatus Status, DateTime PlacedAt, decimal Total, int LineCount);

public record OrderLineDto(string Product, int Quantity, decimal UnitPrice);

public record OrderDetailDto(int Id, string Customer, OrderStatus Status, DateTime PlacedAt, string? Note, List<OrderLineDto> Lines)
{
    public decimal Total => Lines.Sum(l => l.Quantity * l.UnitPrice);
}

public record UpdateStatusRequest(OrderStatus Status);

public record PlaceOrderLine(int ProductId, int Quantity);
public record PlaceOrderRequest(int CustomerId, List<PlaceOrderLine> Lines);

// The filters of the order list and its totals, read from the query string:
// status; search (an order number or part of a customer name); from, to (days placed, yyyy-MM-dd, both included).
public record OrderFilter(OrderStatus? Status, string? Search, DateOnly? From, DateOnly? To);

// Totals over every order that matches the filters, not just one page.
public record OrderTotalsDto(int Orders, int Customers, int LineItems, decimal Value);

public record PagedResult<T>(List<T> Items, int Page, int PageSize, int TotalCount)
{
    public int TotalPages => (int)Math.Ceiling(TotalCount / (double)PageSize);
}