namespace Api.Entities;

// A change to an order's details (its shipping address, its carrier and tracking number, a line added,
// changed or removed):
// what it read before and after, and when, for the order's log. Written by OrderService in the same save as the change,
// and never edited. The values are kept as text, as they read at the time. Status changes have their own
// record (OrderStatusChange). Who made the change comes with logins.
public class OrderEdit
{
    public const int ValueMaxLength = 500;   // an address on one line is at most 442

    public int Id { get; set; }
    public int OrderId { get; set; }
    public OrderEditField Field { get; set; }
    public string? OldValue { get; set; }    // null: there was none, so it was added
    public string? NewValue { get; set; }    // null: it was removed
    public DateTime ChangedAt { get; set; }
}

// Kept as text (OrderEdits.Field), so a new one needs no migration.
public enum OrderEditField { ShippingAddress, Tracking, Lines }
