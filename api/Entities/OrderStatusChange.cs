namespace Api.Entities;

// One step in an order's status history: from what, to what, when, and why (an optional note).
// Written by OrderService.ChangeStatusAsync and never edited. Who made the change comes with logins.
public class OrderStatusChange
{
    public const int NoteMaxLength = 500;

    public int Id { get; set; }
    public int OrderId { get; set; }
    public OrderStatus FromStatus { get; set; }
    public OrderStatus ToStatus { get; set; }
    public DateTime ChangedAt { get; set; }
    public string? Note { get; set; }
}
