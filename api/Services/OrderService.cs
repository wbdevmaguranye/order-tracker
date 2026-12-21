using Api.Models;

namespace Api.Services;

public class OrderService
{
    // The data: a private field, so only this class can change it
    private readonly List<Order> _orders;

    // The constructor runs once, when DI creates the service
    public OrderService()
    {
        var acme = new Customer("Acme Ltd", "info@acme.com");
        var bob = new Customer("Bob Corp", "info@bob.com");
        var charlie = new Customer("Charlie Inc", "info@charlie.com");
        var david = new Customer("David LLC", "info@david.com");
        // ...your other customers

        _orders = new List<Order>
        {
            new Order(1001, acme, OrderStatus.New, 1250.5m, new DateOnly(2026, 11, 2), 3),
            new Order(1002, bob, OrderStatus.Processing, 899.99m, new DateOnly(2026, 11, 5), 1),
            new Order(1003, charlie, OrderStatus.Shipped, 1500.0m, new DateOnly(2026, 11, 10), 2),
            new Order(1004, david, OrderStatus.Delivered, 750.25m, new DateOnly(2026, 11, 15), 1),
            // ...your other orders
        };
    }

    // Method 1: done for you, as the pattern
    public List<Order> GetAll() => _orders;

    // Method 2: your turn
    public Order? GetById(int id)
    {
        // Find the order whose Id matches, or return null.
        // Hint: FirstOrDefault works like JS find(): it returns the match or null.
        return _orders.FirstOrDefault(o => o.Id == id);
    }

    // Method 3: your turn
    public Order? UpdateStatus(int id, OrderStatus status)
    {
        // 1. Find the order's index in _orders (FindIndex). If it's -1, return null.
        // 2. Make a copy with the new status: _orders[index] with { Status = status }
        // 3. Put the copy back at that index, and return it.
        var index = _orders.FindIndex(o => o.Id == id);
        if (index == -1)
        {
            return null;
        }

        var existing = _orders[index];

        // Records are immutable → create a new copy using "with"
        var updated = existing with { Status = status };

        // Replace the old record at the same index
        _orders[index] = updated;

        return updated;
    }
}