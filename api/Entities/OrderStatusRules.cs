namespace Api.Entities;

// An order's life: New → Picking → Shipped → Delivered, and it can be cancelled until it ships.
// Delivered and Cancelled are final. The only place the rules live: the API refuses any other change,
// and sends each order's next steps with it, so the page offers only changes that will be accepted.
public static class OrderStatusRules
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> next = new()
    {
        [OrderStatus.New] = [OrderStatus.Picking, OrderStatus.Cancelled],
        [OrderStatus.Picking] = [OrderStatus.Shipped, OrderStatus.Cancelled],
        [OrderStatus.Shipped] = [OrderStatus.Delivered],
        [OrderStatus.Delivered] = [],
        [OrderStatus.Cancelled] = [],
    };

    public static IReadOnlyList<OrderStatus> NextFrom(OrderStatus status) => next[status];

    public static bool CanChange(OrderStatus from, OrderStatus to) => next[from].Contains(to);
}
