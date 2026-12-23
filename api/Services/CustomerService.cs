using Api.Data;
using Api.Dtos;
using Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

public class CustomerService(AppDbContext db)
{
    // The customer list, by name, each customer with their orders the filter counts.
    public async Task<PagedResult<CustomerListDto>> GetPageAsync(int page, int pageSize, CustomerFilter filter)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var customers = Customers(filter);

        var total = await customers.CountAsync();                // round trip 1: how many in total

        var pageCustomers = await ByName(customers)              // round trip 2: this page's customers
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        // Round trips 3 and 4: just those customers' orders.
        var ids = pageCustomers.Select(c => c.Id).ToArray();
        var rows = await WithFiguresAsync(pageCustomers, Orders(filter).Where(o => ids.Contains(o.CustomerId)));

        return new PagedResult<CustomerListDto>(rows, page, pageSize, total);
    }

    // Every customer the filter lists, with their figures, for a CSV file. Null when more than `max` are
    // listed. The figures come from every order the filter counts, in one pass, rather than a list of
    // thousands of customer ids.
    public async Task<List<CustomerListDto>?> ExportAsync(CustomerFilter filter, int max)
    {
        var customers = await ByName(Customers(filter)).Take(max + 1).ToListAsync();
        if (customers.Count > max) return null;

        var orders = Orders(filter);
        if (filter.CustomerIds is { Length: > 0 } customerIds)
            orders = orders.Where(o => customerIds.Contains(o.CustomerId));
        return await WithFiguresAsync(customers, orders);
    }

    // The list's order: by name, then by id, a stable order across pages.
    private static IOrderedQueryable<Customer> ByName(IQueryable<Customer> customers) =>
        customers.OrderBy(c => c.Name).ThenBy(c => c.Id);

    // The customers with their figures from `orders` (theirs, or more), and the lines of those orders,
    // each added up in one pass, a group a customer. Orders are counted from the orders themselves, so an
    // order with no lines still counts, as on the order list. (Two queries: SQL Server can't add up the
    // lines of each order inside a count of orders.)
    private static async Task<List<CustomerListDto>> WithFiguresAsync(List<Customer> customers, IQueryable<Order> orders)
    {
        var orderFigures = await orders
            .GroupBy(o => o.CustomerId)
            .Select(g => new { CustomerId = g.Key, Orders = g.Count(), LastOrderedAt = g.Max(o => o.PlacedAt) })
            .ToDictionaryAsync(g => g.CustomerId);

        var lineFigures = await orders
            .SelectMany(o => o.Lines, (o, l) => new { o.CustomerId, l.Quantity, l.UnitPrice })
            .GroupBy(x => x.CustomerId)
            .Select(g => new
            {
                CustomerId = g.Key,
                Units = g.Sum(x => x.Quantity),
                Revenue = g.Sum(x => x.Quantity * x.UnitPrice),
            })
            .ToDictionaryAsync(g => g.CustomerId);

        // A customer with no orders the filter counts has no group: zeros, and no date.
        return customers
            .Select(c =>
            {
                orderFigures.TryGetValue(c.Id, out var o);
                lineFigures.TryGetValue(c.Id, out var l);
                return new CustomerListDto(
                    c.Id, c.Name, c.Email, c.Phone,
                    o?.Orders ?? 0, l?.Units ?? 0, l?.Revenue ?? 0m, o?.LastOrderedAt);
            })
            .ToList();
    }

    // Totals over every customer that matches the filter, not just one page.
    public async Task<CustomerTotalsDto> GetTotalsAsync(CustomerFilter filter)
    {
        var orders = Orders(filter);
        if (filter.CustomerIds is { Length: > 0 } customerIds)
            orders = orders.Where(o => customerIds.Contains(o.CustomerId));
        var lines = orders.SelectMany(o => o.Lines);

        return new CustomerTotalsDto(
            Customers: await Customers(filter).CountAsync(),
            Orders: await orders.CountAsync(),
            Units: await lines.SumAsync(l => l.Quantity),                       // 0 when nothing matches
            Revenue: await lines.SumAsync(l => l.Quantity * l.UnitPrice));
    }

    // Customers for a pick list, by name: those whose name contains `search` (all of them with no search),
    // or, with `ids`, those customers, to put names to ids a page already has (say from its URL).
    public Task<List<CustomerOptionDto>> FindAsync(string? search, int[]? ids, int limit)
    {
        var query = db.Customers.AsNoTracking();

        if (ids is { Length: > 0 })
        {
            query = query.Where(c => ids.Contains(c.Id));
            limit = ids.Length;                      // every one asked for
        }
        limit = Math.Clamp(limit, 1, 100);

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
            query = query.Where(c => c.Name.Contains(term));

        return query
            .OrderBy(c => c.Name)
            .Take(limit)
            .Select(c => new CustomerOptionDto(c.Id, c.Name))
            .ToListAsync();
    }

    // A new customer. No two customers can share a name: the pick lists (the filters, a new order's
    // customer) show only names, so two the same couldn't be told apart.
    public async Task<SaveResult<CustomerDto>> CreateAsync(CustomerRequest request)
    {
        var customer = new Customer();
        request.ApplyTo(customer);
        if (await NameTakenAsync(customer.Name, exceptId: null) is { } taken) return SaveResult<CustomerDto>.Taken(taken);

        db.Customers.Add(customer);
        return await SaveAsync(customer, exceptId: null);
    }

    // New details for a customer. Their orders show the new name: an order refers to its customer rather
    // than keeping a copy of the name.
    public async Task<SaveResult<CustomerDto>> UpdateAsync(int id, CustomerRequest request)
    {
        var customer = await db.Customers.FindAsync(id);
        if (customer is null) return SaveResult<CustomerDto>.NotFound();

        request.ApplyTo(customer);
        if (await NameTakenAsync(customer.Name, exceptId: id) is { } taken) return SaveResult<CustomerDto>.Taken(taken);

        return await SaveAsync(customer, exceptId: id);
    }

    // Saves, or says the name is taken if another customer got it in the moment since it was checked (the
    // unique index on Name turns the second one down).
    private async Task<SaveResult<CustomerDto>> SaveAsync(Customer customer, int? exceptId)
    {
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2601 or 2627 })
        {
            return SaveResult<CustomerDto>.Taken(await NameTakenAsync(customer.Name, exceptId) ?? NameTaken(customer.Name));
        }
        return SaveResult<CustomerDto>.Saved(CustomerDto.From(customer));
    }

    // Why the name can't be used, if another customer has it. The comparison is the database's, which
    // ignores case: "ACME LTD" is taken by "Acme Ltd".
    private async Task<string?> NameTakenAsync(string name, int? exceptId) =>
        await db.Customers.Where(c => c.Name == name && c.Id != exceptId).Select(c => c.Name).FirstOrDefaultAsync() is { } other
            ? NameTaken(other)
            : null;

    private static string NameTaken(string other) =>
        $"There's already a customer called {other}. If this is another one, add something to tell them apart, such as their town.";

    // The customers the filter lists: with an order filter on, only those with a matching order (a list
    // of mostly zeros would hide the few who have one).
    private IQueryable<Customer> Customers(CustomerFilter filter)
    {
        var customers = db.Customers.AsNoTracking();
        if (filter.CustomerIds is { Length: > 0 } customerIds)
            customers = customers.Where(c => customerIds.Contains(c.Id));
        if (filter.FiltersOrders)
        {
            var orders = Orders(filter);
            customers = customers.Where(c => orders.Any(o => o.CustomerId == c.Id));
        }
        return customers;
    }

    // The orders the filter's order filters count: the order list's own (OrderService.Filter), so the
    // lists agree.
    private IQueryable<Order> Orders(CustomerFilter filter) =>
        OrderService.Filter(db.Orders.AsNoTracking(), filter.ToOrderFilter());
}
