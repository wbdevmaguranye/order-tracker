using Api.Data;
using Api.Dtos;
using Api.Entities;
using Api.Services;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Serialization;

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

builder.Services.AddOpenApi();
builder.Services.AddCors(o => o.AddPolicy("web", p => p
    .WithOrigins("http://localhost:5173")   // the front end's dev server (Vite)
    .AllowAnyHeader()
    .AllowAnyMethod()));
builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;   // numbers must be numbers
});

var app = builder.Build();

app.UseCors("web");
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();                                    // /openapi/v1.json
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/openapi/v1.json", "Order Tracker API"));
}

// search: an order number or part of a customer name. from, to: days the order was placed, as
// yyyy-MM-dd, both included.
app.MapGet("/orders", (OrderService service, int page = 1, int pageSize = 20, OrderStatus? status = null,
        string? search = null, DateOnly? from = null, DateOnly? to = null) =>
    service.GetPageAsync(page, pageSize, status, search, from, to));

app.MapGet("/orders/{id}", async (int id, OrderService service) =>
    await service.GetByIdAsync(id) is { } order ? Results.Ok(order) : Results.NotFound());

app.MapPatch("/orders/{id}/status", async (int id, UpdateStatusRequest request, OrderService service) =>
    await service.UpdateStatusAsync(id, request.Status) ? Results.NoContent() : Results.NotFound());

app.MapPost("/orders", async (PlaceOrderRequest request, OrderService service) =>
    await service.PlaceOrderAsync(request) is int id
        ? Results.Created($"/orders/{id}", new { id })
        : Results.BadRequest("Unknown customer or product"));

app.Run();