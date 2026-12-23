using System.Globalization;
using System.Linq.Expressions;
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

        var items = await Newest(query)              // round trip 2: just this page
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(Summary)
            .ToListAsync();

        return new PagedResult<OrderSummaryDto>(items, page, pageSize, total);
    }

    // Every order the filter matches, as the list has them, for a CSV file. Null when more than `max`
    // match. (One query: it reads one past the limit.)
    public async Task<List<OrderSummaryDto>?> ExportAsync(OrderFilter filter, int max)
    {
        var rows = await Newest(Filter(db.Orders.AsNoTracking(), filter)).Take(max + 1).Select(Summary).ToListAsync();
        return rows.Count > max ? null : rows;
    }

    // The list's order: newest first, then by number, a stable order across pages.
    private static IOrderedQueryable<Order> Newest(IQueryable<Order> orders) =>
        orders.OrderByDescending(o => o.PlacedAt).ThenByDescending(o => o.Id);

    // A row of the list.
    private static readonly Expression<Func<Order, OrderSummaryDto>> Summary = o => new OrderSummaryDto(
        o.Id, o.Customer.Name, o.Status, o.PlacedAt,
        o.Lines.Sum(l => l.Quantity * l.UnitPrice),
        o.Lines.Count);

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

    // Order numbers for the order number pick list: those that start with `search`, so 110 finds 110,
    // 1100 to 1109, 11000 to 11099 and so on; with no search, the newest orders. Each comes with its
    // customer, to tell them apart. The number is compared as text, so no index helps: fine at this size.
    public Task<List<OrderOptionDto>> LookupAsync(string? search, int limit)
    {
        limit = Math.Clamp(limit, 1, 100);
        var term = search?.Trim();

        IQueryable<Order> query = db.Orders.AsNoTracking();
        if (string.IsNullOrEmpty(term))
            query = query.OrderByDescending(o => o.Id);
        else if (term.All(char.IsAsciiDigit))
            query = query.Where(o => o.Id.ToString().StartsWith(term)).OrderBy(o => o.Id);
        else
            return Task.FromResult(new List<OrderOptionDto>());   // an order number is digits only

        return query.Take(limit).Select(o => new OrderOptionDto(o.Id, o.Customer.Name)).ToListAsync();
    }

    // The most orders "select all matching" takes: a bulk change of 1,000 takes a few seconds.
    public const int MaxMatching = 1_000;

    // Every order that matches the list's filters, as its id and status: for selecting them all for a
    // bulk change. Null when more than MaxMatching match. (One query: it reads one past the limit.)
    public async Task<List<OrderStatusRowDto>?> GetMatchingAsync(OrderFilter filter)
    {
        var orders = await Filter(db.Orders.AsNoTracking(), filter)
            .OrderByDescending(o => o.PlacedAt)
            .ThenByDescending(o => o.Id)            // the list's order
            .Take(MaxMatching + 1)
            .Select(o => new OrderStatusRowDto(o.Id, o.Status))
            .ToListAsync();
        return orders.Count > MaxMatching ? null : orders;
    }

    // The order list's filters, shared by the list, its totals and the item list (OrderItemService), so
    // they always agree. Each list filter matches any of its values: status New or Cancelled, order 11003 or 9887.
    internal static IQueryable<Order> Filter(IQueryable<Order> query, OrderFilter filter)
    {
        if (filter.Statuses is { Length: > 0 } statuses)
            query = query.Where(o => statuses.Contains(o.Status));   // uses IX_Orders_Status
        if (filter.OrderIds is { Length: > 0 } orderIds)
            query = query.Where(o => orderIds.Contains(o.Id));
        if (filter.CustomerIds is { Length: > 0 } customerIds)
            query = query.Where(o => customerIds.Contains(o.CustomerId));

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
                o.Id, o.CustomerId, o.Customer.Name, o.Status, o.PlacedAt, o.Note,
                o.ShippingAddress, o.Carrier, o.TrackingNumber,
                o.Lines
                    .OrderBy(l => l.Id)              // as they were entered
                    .Select(l => new OrderLineDto(l.Id, l.ProductId, l.Product.Name, l.Product.Sku, l.Quantity, l.UnitPrice))
                    .ToList(),
                o.StatusChanges
                    .OrderBy(c => c.Id)              // the order they were made in
                    .Select(c => new OrderStatusChangeDto(c.Id, c.FromStatus, c.ToStatus, c.ChangedAt, c.Note))
                    .ToList(),
                o.Edits
                    .OrderBy(e => e.Id)
                    .Select(e => new OrderEditDto(e.Id, e.Field, e.OldValue, e.NewValue, e.ChangedAt))
                    .ToList()))
            .FirstOrDefaultAsync();

    // Moves an order to another status, if OrderStatusRules allow it, and records the change in its
    // history: both in one save, so there's never a change without its record. Moved: the order isn't
    // in `request.From` any more, because someone changed it after the user opened it.
    public async Task<StatusChangeResult> ChangeStatusAsync(int id, UpdateStatusRequest request)
    {
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (note?.Length > OrderStatusChange.NoteMaxLength) return StatusChangeResult.NoteTooLong;

        var order = await db.Orders.FindAsync(id);   // tracked: EF Core watches it for changes
        if (order is null) return StatusChangeResult.NotFound;
        if (order.Status != request.From) return StatusChangeResult.Moved;
        if (!OrderStatusRules.CanChange(order.Status, request.To)) return StatusChangeResult.NotAllowed;

        var now = DateTime.UtcNow;                   // like PlacedAt on a new order
        db.OrderStatusChanges.Add(new OrderStatusChange
        {
            OrderId = id,
            FromStatus = order.Status,
            ToStatus = request.To,
            ChangedAt = now,
            Note = note,
        });
        order.Status = request.To;

        // Shipping can bring the carrier and tracking number (checked by UpdateStatusRequest.ValidateTracking).
        // Given, they replace any from picking; left out, those stay.
        if (request.To == OrderStatus.Shipped)
        {
            SetTracking(
                order,
                Input.Clean(request.Carrier) ?? order.Carrier,
                Input.Clean(request.TrackingNumber) ?? order.TrackingNumber,
                now);
        }

        return await SaveAsync() ? StatusChangeResult.Changed : StatusChangeResult.Moved;
    }

    // Where the order goes, while OrderStatusRules allow it: until it ships, or after if none was given.
    public async Task<OrderEditResult> SetShippingAddressAsync(int id, Address address)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return OrderEditResult.NotFound;
        if (!OrderStatusRules.CanEditAddress(order.Status, order.ShippingAddress is not null))
            return OrderEditResult.NotAllowed;

        Log(order, OrderEditField.ShippingAddress, order.ShippingAddress?.OnOneLine(), address.OnOneLine(), DateTime.UtcNow);
        order.ShippingAddress = address;
        return await SaveAsync() ? OrderEditResult.Changed : OrderEditResult.Moved;
    }

    // Who delivers the order and their tracking number, while OrderStatusRules allow it. Blank clears them.
    public async Task<OrderEditResult> SetTrackingAsync(int id, TrackingRequest request)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return OrderEditResult.NotFound;
        if (!OrderStatusRules.CanEditTracking(order.Status)) return OrderEditResult.NotAllowed;

        SetTracking(order, Input.Clean(request.Carrier), Input.Clean(request.TrackingNumber), DateTime.UtcNow);
        return await SaveAsync() ? OrderEditResult.Changed : OrderEditResult.Moved;
    }

    // A new line on the order, at the product's price today, while OrderStatusRules allow it (until it
    // ships). The log keeps what was added.
    public async Task<AddLineResult> AddLineAsync(int id, AddLineRequest request)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return AddLineResult.NotFound;
        if (!OrderStatusRules.CanEditLines(order.Status)) return AddLineResult.NotAllowed;

        var product = await db.Products.AsNoTracking().FirstOrDefaultAsync(p => p.Id == request.ProductId);
        if (product is null) return AddLineResult.UnknownProduct;

        order.Lines.Add(new OrderLine { ProductId = product.Id, Quantity = request.Quantity, UnitPrice = product.Price });
        Log(order, OrderEditField.Lines, null, LineText(product, request.Quantity, product.Price), DateTime.UtcNow);

        CheckStatusOnSave(order);
        return await SaveAsync() ? AddLineResult.Added : AddLineResult.Moved;
    }

    // A new quantity for one of the order's lines, at the price it was added at, while OrderStatusRules
    // allow it. The log keeps the line as it was and as it is now.
    public async Task<LineEditResult> ChangeLineAsync(int id, int lineId, ChangeLineRequest request)
    {
        var (order, line, result) = await FindLineAsync(id, lineId);
        if (order is null || line is null) return result;

        Log(order, OrderEditField.Lines,
            LineText(line.Product, line.Quantity, line.UnitPrice), LineText(line.Product, request.Quantity, line.UnitPrice),
            DateTime.UtcNow);
        line.Quantity = request.Quantity;

        CheckStatusOnSave(order);
        return await SaveAsync() ? LineEditResult.Changed : LineEditResult.Moved;
    }

    // Takes a line off the order, while OrderStatusRules allow it, but never its last: an order with
    // nothing in it is cancelled instead. The log keeps what was removed.
    public async Task<LineEditResult> RemoveLineAsync(int id, int lineId)
    {
        var (order, line, result) = await FindLineAsync(id, lineId);
        if (order is null || line is null) return result;
        if (await db.OrderLines.CountAsync(l => l.OrderId == id) == 1) return LineEditResult.LastLine;

        Log(order, OrderEditField.Lines, LineText(line.Product, line.Quantity, line.UnitPrice), null, DateTime.UtcNow);
        db.OrderLines.Remove(line);

        CheckStatusOnSave(order);
        return await SaveAsync() ? LineEditResult.Changed : LineEditResult.Moved;
    }

    // The order and one of its lines (with its product, for the log), tracked to change, if both exist
    // and the order's status allows its lines to change; if not, why not.
    private async Task<(Order? Order, OrderLine? Line, LineEditResult Result)> FindLineAsync(int id, int lineId)
    {
        var order = await db.Orders.FindAsync(id);
        if (order is null) return (null, null, LineEditResult.NotFound);
        if (!OrderStatusRules.CanEditLines(order.Status)) return (null, null, LineEditResult.NotAllowed);

        var line = await db.OrderLines.Include(l => l.Product).FirstOrDefaultAsync(l => l.Id == lineId && l.OrderId == id);
        return line is null ? (null, null, LineEditResult.LineNotFound) : (order, line, LineEditResult.Changed);
    }

    // A change to the order's lines changes nothing in the order's own row, so on its own the save wouldn't
    // check the status. Marked as changed (to the same value), the row is updated WHERE Status = the one
    // read: lines can't change on an order someone shipped meanwhile.
    private void CheckStatusOnSave(Order order) => db.Entry(order).Property(o => o.Status).IsModified = true;

    // A line as the log keeps it: "Widget (WID-01) × 3 at £25.00".
    private static string LineText(Product product, int quantity, decimal unitPrice) =>
        $"{product.Name} ({product.Sku}) × {quantity.ToString("N0", Gbp)} at {unitPrice.ToString("C", Gbp)}";

    private static readonly CultureInfo Gbp = CultureInfo.GetCultureInfo("en-GB");

    private static void SetTracking(Order order, string? carrier, string? trackingNumber, DateTime at)
    {
        Log(order, OrderEditField.Tracking,
            Order.TrackingText(order.Carrier, order.TrackingNumber), Order.TrackingText(carrier, trackingNumber), at);
        order.Carrier = carrier;
        order.TrackingNumber = trackingNumber;
    }

    // Records a change to the order's details in its log, saved with the change itself. Saved as it was
    // (the same address again), nothing changed, so there's nothing to record.
    private static void Log(Order order, OrderEditField field, string? before, string? after, DateTime at)
    {
        if (before == after) return;
        order.Edits.Add(new OrderEdit { Field = field, OldValue = before, NewValue = after, ChangedAt = at });
    }

    // Saves the changes to a tracked order. False: its status changed between our read and this save
    // (Status is a concurrency token, so the UPDATE matched no row), and nothing was saved.
    private async Task<bool> SaveAsync()
    {
        try
        {
            await db.SaveChangesAsync();             // the UPDATE and any history row, in one transaction
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            db.ChangeTracker.Clear();                // drop the failed change, or the next save would retry it
            return false;
        }
    }

    // The same change for many orders, one by one through ChangeStatusAsync: each is checked against the
    // rules and recorded on its own, so an order that can't change (someone else moved it) is skipped
    // without stopping the rest. Up to BulkStatusChangeRequest.MaxOrders, so a few hundred milliseconds.
    public async Task<BulkStatusChangeDto> ChangeStatusesAsync(BulkStatusChangeRequest request)
    {
        var changed = new List<int>();
        var skipped = new List<SkippedOrderDto>();
        foreach (var order in request.Orders)
        {
            var result = await ChangeStatusAsync(order.Id, new UpdateStatusRequest(order.From, request.To, request.Note));
            if (result == StatusChangeResult.Changed) changed.Add(order.Id);
            else skipped.Add(new SkippedOrderDto(order.Id, result));
        }
        return new BulkStatusChangeDto(changed, skipped);
    }

    public async Task<int?> PlaceOrderAsync(PlaceOrderRequest request)
    {
        if (!await db.Customers.AnyAsync(c => c.Id == request.CustomerId)) return null;

        // Lines: checked by the endpoint (PlaceOrderRequest.Validate), so there's at least one.
        var productIds = request.Lines!.Select(l => l.ProductId).Distinct().ToList();
        var prices = await db.Products
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => p.Price);
        if (prices.Count != productIds.Count) return null;   // an unknown product

        var now = DateTime.UtcNow;
        var order = new Order
        {
            CustomerId = request.CustomerId,
            Status = OrderStatus.New,
            PlacedAt = now,
            Lines = request.Lines!.Select(l => new OrderLine
            {
                ProductId = l.ProductId,
                Quantity = l.Quantity,
                UnitPrice = prices[l.ProductId]   // copy today's price onto the line
            }).ToList()
        };
        // Its address, if it came with one (checked by the endpoint): in the log too, so a later change
        // shows what it was at first.
        if (request.ShippingAddress?.ToAddress() is { } address)
        {
            Log(order, OrderEditField.ShippingAddress, null, address.OnOneLine(), now);
            order.ShippingAddress = address;
        }

        db.Orders.Add(order);
        await db.SaveChangesAsync();   // the order and all its lines, saved together
        return order.Id;               // EF Core fills in the new Id after saving
    }
}