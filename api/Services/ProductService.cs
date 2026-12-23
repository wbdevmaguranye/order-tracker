using Api.Data;
using Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

public class ProductService(AppDbContext db)
{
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
            .Select(p => new ProductOptionDto(p.Id, p.Sku, p.Name))
            .ToListAsync();
    }
}
