using System.Text.Json.Serialization;
using Api.Data;
using Api.Dtos;
using Api.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(o =>
{
    o.UseSqlServer(builder.Configuration.GetConnectionString("OrderTracker"));
    if (builder.Environment.IsDevelopment())
        o.EnableSensitiveDataLogging();   // shows parameter values in the SQL log (dev only)
});

builder.Services.AddScoped<OrderService>();   // was AddSingleton: it now holds a scoped DbContext

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

app.MapGet("/orders", (OrderService service) => service.GetAllAsync());

app.MapGet("/orders/{id}", async (int id, OrderService service) =>
    await service.GetByIdAsync(id) is { } order ? Results.Ok(order) : Results.NotFound());

app.MapPatch("/orders/{id}/status", async (int id, UpdateStatusRequest request, OrderService service) =>
    await service.UpdateStatusAsync(id, request.Status) ? Results.NoContent() : Results.NotFound());

app.MapPost("/orders", async (PlaceOrderRequest request, OrderService service) =>
    await service.PlaceOrderAsync(request) is int id
        ? Results.Created($"/orders/{id}", new { id })
        : Results.BadRequest("Unknown customer or product"));

app.Run();