using Api.Data;
using Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace Api.Services;

public class CustomerService(AppDbContext db)
{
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
}
