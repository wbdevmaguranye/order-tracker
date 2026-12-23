namespace Api.Entities;

public class Order
{
    public const int CarrierMaxLength = 40;
    public const int TrackingNumberMaxLength = 60;

    public int Id { get; set; }
    public int CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public OrderStatus Status { get; set; }
    public DateTime PlacedAt { get; set; }
    public string? Note { get; set; }

    // Where it goes: null until it's given. It can change until the order ships (OrderService).
    public Address? ShippingAddress { get; set; }

    // Who delivers it (Royal Mail, DPD…) and their tracking number: given when it's marked as shipped, or
    // from picking on (a label is often printed while packing). Either can be missing.
    public string? Carrier { get; set; }
    public string? TrackingNumber { get; set; }

    public List<OrderLine> Lines { get; set; } = [];
    public List<OrderStatusChange> StatusChanges { get; set; } = [];   // its status history
}