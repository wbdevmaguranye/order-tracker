using Api.Data;
using Api.Dtos;
using Api.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

public class ProductService(AppDbContext db)
{
    // The product list, by SKU, each product with its sales in the orders the filter counts.
    public async Task<PagedResult<ProductListDto>> GetPageAsync(int page, int pageSize, ProductFilter filter)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var products = Products(filter);

        var total = await products.CountAsync();                 // round trip 1: how many in total

        var pageProducts = await products                        // round trip 2: this page's products
            .OrderBy(p => p.Sku)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        // Round trip 3: the sales of just those products.
        var ids = pageProducts.Select(p => p.Id).ToArray();
        var rows = await WithSalesAsync(pageProducts, Sales(filter).Where(s => ids.Contains(s.ProductId)));

        return new PagedResult<ProductListDto>(rows, page, pageSize, total);
    }

    // Every product the filter lists, with its sales, for a CSV file, by SKU as on the list. Null when
    // more than `max` are listed. The sales come from every line the filter counts, in one pass, rather
    // than a list of thousands of product ids.
    public async Task<List<ProductListDto>?> ExportAsync(ProductFilter filter, int max)
    {
        var products = await Products(filter).OrderBy(p => p.Sku).Take(max + 1).ToListAsync();
        if (products.Count > max) return null;

        var sales = Sales(filter);
        if (filter.ProductIds is { Length: > 0 } productIds)
            sales = sales.Where(s => productIds.Contains(s.ProductId));
        return await WithSalesAsync(products, sales);
    }

    // The products with their figures from `sales` (theirs, or more), added up in one pass, a group a
    // product. (A subquery a figure a product read every line again for each one: 10 to 30 times slower.)
    private static async Task<List<ProductListDto>> WithSalesAsync(List<Product> products, IQueryable<Sale> lines)
    {
        var sales = await lines
            .GroupBy(s => s.ProductId)
            .Select(g => new
            {
                ProductId = g.Key,
                Orders = g.Select(s => s.OrderId).Distinct().Count(),
                Units = g.Sum(s => s.Quantity),
                Revenue = g.Sum(s => s.Quantity * s.UnitPrice),
                LastOrderedAt = g.Max(s => s.PlacedAt),
            })
            .ToDictionaryAsync(s => s.ProductId);

        // A product with no sales the filter counts has no group: zeros, and no date.
        return products
            .Select(p => sales.TryGetValue(p.Id, out var s)
                ? new ProductListDto(p.Id, p.Sku, p.Name, p.Price, s.Orders, s.Units, s.Revenue, s.LastOrderedAt)
                : new ProductListDto(p.Id, p.Sku, p.Name, p.Price, 0, 0, 0m, null))
            .ToList();
    }

    // Totals over every product that matches the filter, not just one page.
    public async Task<ProductTotalsDto> GetTotalsAsync(ProductFilter filter)
    {
        var sales = Sales(filter);
        if (filter.ProductIds is { Length: > 0 } productIds)
            sales = sales.Where(s => productIds.Contains(s.ProductId));

        return new ProductTotalsDto(
            Products: await Products(filter).CountAsync(),
            Orders: await sales.Select(s => s.OrderId).Distinct().CountAsync(),
            Units: await sales.SumAsync(s => s.Quantity),                       // 0 when nothing matches
            Revenue: await sales.SumAsync(s => s.Quantity * s.UnitPrice));
    }

    // Products for a pick list: those whose name or SKU contains `search` (all of them with no search),
    // or, with `ids`, those products, to put names to ids a page already has (say from its URL).
    public Task<List<ProductOptionDto>> FindAsync(string? search, int[]? ids, int limit)
    {
        var query = db.Products.AsNoTracking();

        if (ids is { Length: > 0 })
        {
            query = query.Where(p => ids.Contains(p.Id));
            limit = ids.Length;                      // every one asked for
        }
        limit = Math.Clamp(limit, 1, 100);

        var term = search?.Trim();
        if (!string.IsNullOrEmpty(term))
            query = query.Where(p => p.Name.Contains(term) || p.Sku.Contains(term));

        return query
            .OrderBy(p => p.Name)
            .Take(limit)
            .Select(p => new ProductOptionDto(p.Id, p.Sku, p.Name, p.Price))
            .ToListAsync();
    }

    // A new product. Its SKU can't be another product's.
    public async Task<SaveResult<ProductOptionDto>> CreateAsync(ProductRequest request)
    {
        var product = new Product();
        request.ApplyTo(product);
        if (await SkuTakenAsync(product.Sku, exceptId: null) is { } taken) return SaveResult<ProductOptionDto>.Taken(taken);

        db.Products.Add(product);
        return await SaveAsync(product);
    }

    // New details for a product. A new price is for orders from now on: each order line keeps the price it
    // was added at. A new name or SKU shows on every order, as lines refer to the product for those.
    public async Task<SaveResult<ProductOptionDto>> UpdateAsync(int id, ProductRequest request)
    {
        var product = await db.Products.FindAsync(id);
        if (product is null) return SaveResult<ProductOptionDto>.NotFound();

        request.ApplyTo(product);
        if (await SkuTakenAsync(product.Sku, exceptId: id) is { } taken) return SaveResult<ProductOptionDto>.Taken(taken);

        return await SaveAsync(product);
    }

    // Saves, or says the SKU is taken if another product got it in the moment since it was checked (the
    // unique index on Sku turns the second one down).
    private async Task<SaveResult<ProductOptionDto>> SaveAsync(Product product)
    {
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException e) when (e.InnerException is SqlException { Number: 2601 or 2627 })
        {
            return SaveResult<ProductOptionDto>.Taken(SkuTaken(product.Sku, other: null));
        }
        return SaveResult<ProductOptionDto>.Saved(new ProductOptionDto(product.Id, product.Sku, product.Name, product.Price));
    }

    private async Task<string?> SkuTakenAsync(string sku, int? exceptId) =>
        await db.Products.Where(p => p.Sku == sku && p.Id != exceptId).Select(p => p.Name).FirstOrDefaultAsync() is { } other
            ? SkuTaken(sku, other)
            : null;

    private static string SkuTaken(string sku, string? other) =>
        $"SKU {sku} is already used{(other is null ? "" : $", by {other}")}: each product needs its own.";

    // The products the filter lists: with an order filter on, only those sold in a matching order (a
    // list of mostly zeros would hide the few that were).
    private IQueryable<Product> Products(ProductFilter filter)
    {
        var products = db.Products.AsNoTracking();
        if (filter.ProductIds is { Length: > 0 } productIds)
            products = products.Where(p => productIds.Contains(p.Id));
        if (filter.FiltersOrders)
        {
            var sales = Sales(filter);
            products = products.Where(p => sales.Any(s => s.ProductId == p.Id));
        }
        return products;
    }

    // Every order line the filter's order filters count, with what the figures need from its order.
    // The order filters are the order list's own (OrderService.Filter), so the lists agree.
    private IQueryable<Sale> Sales(ProductFilter filter) =>
        OrderService.Filter(db.Orders.AsNoTracking(), filter.ToOrderFilter())
            .SelectMany(o => o.Lines, (o, l) => new Sale
            {
                OrderId = o.Id,
                PlacedAt = o.PlacedAt,
                ProductId = l.ProductId,
                Quantity = l.Quantity,
                UnitPrice = l.UnitPrice,
            });

    // A class with settable members rather than a positional record: EF Core can only see through a
    // projection built from member assignments.
    private sealed class Sale
    {
        public int OrderId { get; init; }
        public DateTime PlacedAt { get; init; }
        public int ProductId { get; init; }
        public int Quantity { get; init; }
        public decimal UnitPrice { get; init; }
    }
}
