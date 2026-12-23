using System.Linq.Expressions;
using Api.Data;
using Api.Dtos;
using Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

// The item list: every line of every order, one row each, with its order's details.
public class OrderItemService(AppDbContext db)
{
    public async Task<PagedResult<OrderItemDto>> GetPageAsync(int page, int pageSize, ItemFilter filter)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var items = Items(filter);

        var total = await items.CountAsync();

        var rows = await Sorted(items)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(Row)
            .ToListAsync();

        return new PagedResult<OrderItemDto>(rows, page, pageSize, total);
    }

    // Every item the filter matches, as the list has them, for a CSV file. Null when more than `max`
    // match. (One query: it reads one past the limit.)
    public async Task<List<OrderItemDto>?> ExportAsync(ItemFilter filter, int max)
    {
        var rows = await Sorted(Items(filter)).Take(max + 1).Select(Row).ToListAsync();
        return rows.Count > max ? null : rows;
    }

    // The same order as the order list, and an order's lines in the order they were added.
    private static IOrderedQueryable<OrderAndLine> Sorted(IQueryable<OrderAndLine> items) =>
        items.OrderByDescending(i => i.Order.PlacedAt).ThenByDescending(i => i.Order.Id).ThenBy(i => i.Line.Id);

    // A row of the list.
    private static readonly Expression<Func<OrderAndLine, OrderItemDto>> Row = i => new OrderItemDto(
        i.Line.Id, i.Order.Id, i.Order.Customer.Name, i.Order.Status, i.Order.PlacedAt,
        i.Line.Product.Name, i.Line.Product.Sku, i.Line.Quantity, i.Line.UnitPrice,
        i.Line.Quantity * i.Line.UnitPrice);

    // Totals over every item that matches the filter, not just one page.
    public async Task<ItemTotalsDto> GetTotalsAsync(ItemFilter filter)
    {
        var items = Items(filter);

        return new ItemTotalsDto(
            LineItems: await items.CountAsync(),
            Orders: await items.Select(i => i.Order.Id).Distinct().CountAsync(),
            Units: await items.SumAsync(i => i.Line.Quantity),                       // 0 when nothing matches
            Value: await items.SumAsync(i => i.Line.Quantity * i.Line.UnitPrice));
    }

    // The lines that match the filter, each with its order. The order filters are the order list's own
    // (OrderService.Filter), so the two lists always agree on which orders a filter means.
    private IQueryable<OrderAndLine> Items(ItemFilter filter)
    {
        var items = OrderService.Filter(db.Orders.AsNoTracking(), filter.ToOrderFilter())
            .SelectMany(o => o.Lines, (o, l) => new OrderAndLine { Order = o, Line = l });

        if (filter.ProductIds is { Length: > 0 } productIds)
            items = items.Where(i => productIds.Contains(i.Line.ProductId));

        return items;
    }

    // A line and its order, to sort, filter and add up by either. A class with settable members rather
    // than a positional record: EF Core can only see through a projection built from member assignments.
    private sealed class OrderAndLine
    {
        public Order Order { get; init; } = null!;
        public OrderLine Line { get; init; } = null!;
    }
}
