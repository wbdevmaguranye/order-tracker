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

    // The shipping address can change until the order ships: after that, it's where the order went. One
    // that was never given can still be added to a shipped or delivered order, to complete the record; once
    // it's there, it stays. A cancelled order goes nowhere.
    public static bool CanEditAddress(OrderStatus status, bool hasAddress) =>
        status is OrderStatus.New or OrderStatus.Picking
        || (!hasAddress && status is OrderStatus.Shipped or OrderStatus.Delivered);

    // Lines can be added, changed and removed until the order ships: while it's being picked, the picker
    // works from the lines as they are now.
    public static bool CanEditLines(OrderStatus status) => status is OrderStatus.New or OrderStatus.Picking;

    // The carrier and tracking number can be given from picking on (a label is often printed while
    // packing), and corrected after shipping; not on a new or cancelled order.
    public static bool CanEditTracking(OrderStatus status) =>
        status is OrderStatus.Picking or OrderStatus.Shipped or OrderStatus.Delivered;
}
