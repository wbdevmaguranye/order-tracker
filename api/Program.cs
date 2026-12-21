using System.Text.Json.Serialization;
using Api.Models;
using Api.Services;
using Api.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<OrderService>();

// Show enums as text ("Shipped") instead of numbers
builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("OrderTracker")));
var app = builder.Build();

// List all orders
app.MapGet("/orders", (OrderService service) => service.GetAll());

// Get one order, or 404
app.MapGet("/orders/{id}", (int id, OrderService service) =>
{
    var order = service.GetById(id);
    return order is null ? Results.NotFound() : Results.Ok(order);
});

// Change an order's status, or 404
app.MapPatch("/orders/{id}/status", (int id, UpdateStatusRequest request, OrderService service) =>
{
    var updated = service.UpdateStatus(id, request.Status);
    return updated is null ? Results.NotFound() : Results.Ok(updated);
});

app.Run();

// The JSON body for the PATCH request
public record UpdateStatusRequest(OrderStatus Status);