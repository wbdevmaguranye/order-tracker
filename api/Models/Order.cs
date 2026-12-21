namespace Api.Models;

public sealed record Order(
	int Id,
	Customer Customer,
	OrderStatus Status,
	decimal Total,
	DateOnly OrderDate,
	int ItemCount);
