using Api.Data;
using Api.Dtos;
using Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

public class OrderService(AppDbContext db)
{
    public async Task<PagedResult<OrderSummaryDto>> GetPageAsync(int page, int pageSize, OrderFilter filter)
    {
        page = Math.Max(page, 1);                    // no page 0 or below
        pageSize = Math.Clamp(pageSize, 1, 100);     // never let a client ask for 10,000

        var query = Filter(db.Orders.AsNoTracking(), filter);

        var total = await query.CountAsync();        // round trip 1: how many in total

        var items = await query                      // round trip 2: just this page
            .OrderByDescending(o => o.PlacedAt)
            .ThenByDescending(o => o.Id)             // tie-breaker: a stable order across pages
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new OrderSummaryDto(
                o.Id, o.Customer.Name, o.Status, o.PlacedAt,
                o.Lines.Sum(l => l.Quantity * l.UnitPrice),
                o.Lines.Count))
            .ToListAsync();

        return new PagedResult<OrderSummaryDto>(items, page, pageSize, total);
    }

    // Totals over every order that matches the filter. Four small queries rather than one clever one:
    // SQL Server can't sum a per-order subquery (an order's line count) inside an aggregate.
    public async Task<OrderTotalsDto> GetTotalsAsync(OrderFilter filter)
    {
        var orders = Filter(db.Orders.AsNoTracking(), filter);
        var lines = orders.SelectMany(o => o.Lines);

        return new OrderTotalsDto(
            Orders: await orders.CountAsync(),
            Customers: await orders.Select(o => o.CustomerId).Distinct().CountAsync(),
            LineItems: await lines.CountAsync(),
            Value: await lines.SumAsync(l => l.Quantity * l.UnitPrice));   // 0 when nothing matches
    }

    // The order list's filters, shared by the list and its totals so the two always agree.
    private static IQueryable<Order> Filter(IQueryable<Order> query, OrderFilter filter)
    {
        if (filter.Status is { } status)
            query = query.Where(o => o.Status == status);   // uses IX_Orders_Status

        // Search: text matches customer names that contain it; a number also matches order numbers
        // that start with it, so 110 finds 110, 1100 to 1109, 11000 to 11099 and so on.
        // No index can serve either (the number is compared as text), which is fine at this size.
        var term = filter.Search?.Trim();
        if (!string.IsNullOrEmpty(term))
        {
            query = term.All(char.IsAsciiDigit)
                ? query.Where(o => o.Id.ToString().StartsWith(term) || o.Customer.Name.Contains(term))
                : query.Where(o => o.Customer.Name.Contains(term));
        }

        // Date placed, between two days, both included.
        if (filter.From is { } from)
        {
            var start = from.ToDateTime(TimeOnly.MinValue);
            query = query.Where(o => o.PlacedAt >= start);
        }
        if (filter.To is { } to)
        {
            var end = to.AddDays(1).ToDateTime(TimeOnly.MinValue);   // up to midnight after the last day
            query = query.Where(o => o.PlacedAt < end);
        }

        return query;
    }

    public Task<OrderDetailDto?> GetByIdAsync(int id) =>
        db.Orders
            .AsNoTracking()
            .Where(o => o.Id == id)
            .Select(o => new OrderDetailDto(
                o.Id, o.Customer.Name, o.Status, o.PlacedAt, o.Note,
                o.Lines.Select(l => new OrderLineDto(l.Product.Name, l.Quantity, l.UnitPrice)).ToList()))
            .FirstOrDefaultAsync();

    public async Task<bool> UpdateStatusAsync(int id, OrderStatus status)
    {
        var order = await db.Orders.FindAsync(id);   // tracked: EF Core watches it for changes
        if (order is null) return false;
        order.Status = status;                       // just change the property...
        await db.SaveChangesAsync();                 // ...and EF Core writes the UPDATE
        return true;
    }

    public async Task<int?> PlaceOrderAsync(PlaceOrderRequest request)
    {
        if (!await db.Customers.AnyAsync(c => c.Id == request.CustomerId)) return null;

        var productIds = request.Lines.Select(l => l.ProductId).Distinct().ToList();
        var prices = await db.Products
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => p.Price);
        if (prices.Count != productIds.Count) return null;   // an unknown product

        var order = new Order
        {
            CustomerId = request.CustomerId,
            Status = OrderStatus.New,
            PlacedAt = DateTime.UtcNow,
            Lines = request.Lines.Select(l => new OrderLine
            {
                ProductId = l.ProductId,
                Quantity = l.Quantity,
                UnitPrice = prices[l.ProductId]   // copy today's price onto the line
            }).ToList()
        };

        db.Orders.Add(order);
        await db.SaveChangesAsync();   // the order and all its lines, saved together
        return order.Id;               // EF Core fills in the new Id after saving
    }
}