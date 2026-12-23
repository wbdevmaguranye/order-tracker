using Api.Data;
using Api.Dtos;
using Api.Entities;
using Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Diagnostics;
using System.Globalization;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(o =>
{
    o.UseSqlServer(builder.Configuration.GetConnectionString("OrderTracker"));
    if (builder.Environment.IsDevelopment())
        o.EnableSensitiveDataLogging();   // shows parameter values in the SQL log (dev only)
});

builder.Services.AddScoped<OrderService>();   // was AddSingleton: it now holds a scoped DbContext
builder.Services.AddScoped<CustomerService>();
builder.Services.AddScoped<OrderItemService>();
builder.Services.AddScoped<ProductService>();

// Address search (OS Places): the key from user-secrets, `dotnet user-secrets set "OsPlaces:Key" "…"`.
builder.Services.Configure<OsPlacesOptions>(builder.Configuration.GetSection(OsPlacesOptions.Section));
builder.Services.AddHttpClient<AddressSearchService>((services, client) =>
{
    var options = services.GetRequiredService<IOptions<OsPlacesOptions>>().Value;
    client.BaseAddress = options.BaseUrl;
    client.Timeout = TimeSpan.FromSeconds(10);
    if (!string.IsNullOrWhiteSpace(options.Key)) client.DefaultRequestHeaders.Add("key", options.Key);
});

// Postcode lookup (postcodes.io: free, no key), to fill in an address's town from its postcode. Without
// HttpClient's own logging, which would write each customer's postcode to the log (it's in the URL).
builder.Services.Configure<PostcodesIoOptions>(builder.Configuration.GetSection(PostcodesIoOptions.Section));
builder.Services.AddHttpClient<PostcodeService>((services, client) =>
{
    client.BaseAddress = services.GetRequiredService<IOptions<PostcodesIoOptions>>().Value.BaseUrl;
    client.Timeout = TimeSpan.FromSeconds(5);   // it's a help while typing: past this, the town's typed
}).RemoveAllLoggers();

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

// The filters (status, order, customer, from, to) come from the query string: see OrderFilter.
app.MapGet("/orders", (OrderService service, [AsParameters] OrderFilter filter, int page = 1, int pageSize = 20) =>
    service.GetPageAsync(page, pageSize, filter));

app.MapGet("/orders/totals", (OrderService service, [AsParameters] OrderFilter filter) =>
    service.GetTotalsAsync(filter));

// Each list as a CSV file, for a spreadsheet: every row its filters match (not just a page), with the
// list's columns (CsvColumns). 400 when more than Csv.MaxRows match.
app.MapGet("/orders/export", async (OrderService service, [AsParameters] OrderFilter filter) =>
    CsvFile("orders", await service.ExportAsync(filter, Csv.MaxRows), CsvColumns.Orders));

// Pick list choices: order numbers starting with `search`; customers whose name contains it (or by ids).
app.MapGet("/orders/lookup", (OrderService service, string? search, int limit = 20) =>
    service.LookupAsync(search, limit));

// Every order matching the filters, as ids and statuses: the list's "select all matching orders", up to
// OrderService.MaxMatching.
app.MapGet("/orders/matching", async (OrderService service, [AsParameters] OrderFilter filter) =>
    await service.GetMatchingAsync(filter) is { } orders
        ? Results.Ok(orders)
        : Results.BadRequest($"More than {OrderService.MaxMatching:N0} orders match: narrow the filters to select them all."));

// The customer list, each customer with their orders. Filters: customer, and status, from, to for which
// orders the figures count: see CustomerFilter.
app.MapGet("/customers", (CustomerService service, [AsParameters] CustomerFilter filter, int page = 1, int pageSize = 20) =>
    service.GetPageAsync(page, pageSize, filter));

app.MapGet("/customers/totals", (CustomerService service, [AsParameters] CustomerFilter filter) =>
    service.GetTotalsAsync(filter));

app.MapGet("/customers/export", async (CustomerService service, [AsParameters] CustomerFilter filter) =>
    CsvFile("customers", await service.ExportAsync(filter, Csv.MaxRows), CsvColumns.Customers));

// Pick list choices: customers whose name contains `search` (or by ids).
app.MapGet("/customers/lookup", (CustomerService service, string? search, [FromQuery] int[]? ids, int limit = 20) =>
    service.FindAsync(search, ids, limit));

// A new customer, or new details for one: answers with the customer as saved. 409 if another customer
// has the name.
app.MapPost("/customers", async (CustomerRequest request, CustomerService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : SaveAnswer(await service.CreateAsync(request), "customer", c => Results.Created($"/customers/{c.Id}", c)));

app.MapPut("/customers/{id}", async (int id, CustomerRequest request, CustomerService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : SaveAnswer(await service.UpdateAsync(id, request), "customer", c => Results.Ok(c)));

// The product list, each product with its sales. Filters: product, and status, from, to for which
// orders the sales count: see ProductFilter.
app.MapGet("/products", (ProductService service, [AsParameters] ProductFilter filter, int page = 1, int pageSize = 20) =>
    service.GetPageAsync(page, pageSize, filter));

app.MapGet("/products/totals", (ProductService service, [AsParameters] ProductFilter filter) =>
    service.GetTotalsAsync(filter));

app.MapGet("/products/export", async (ProductService service, [AsParameters] ProductFilter filter) =>
    CsvFile("products", await service.ExportAsync(filter, Csv.MaxRows), CsvColumns.Products));

// Pick list choices: products whose name or SKU contains `search` (or by ids).
app.MapGet("/products/lookup", (ProductService service, string? search, [FromQuery] int[]? ids, int limit = 20) =>
    service.FindAsync(search, ids, limit));

// A new product, or new details for one: answers with the product as saved. 409 if another product has
// the SKU. A new price is for orders from now on: lines already on orders keep theirs.
app.MapPost("/products", async (ProductRequest request, ProductService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : SaveAnswer(await service.CreateAsync(request), "product", p => Results.Created($"/products/{p.Id}", p)));

app.MapPut("/products/{id}", async (int id, ProductRequest request, ProductService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : SaveAnswer(await service.UpdateAsync(id, request), "product", p => Results.Ok(p)));

// The item list: one row per order line. The order list's filters, plus product: see ItemFilter.
// (A fixed segment such as "items" wins over /orders/{id}.)
app.MapGet("/orders/items", (OrderItemService service, [AsParameters] ItemFilter filter, int page = 1, int pageSize = 20) =>
    service.GetPageAsync(page, pageSize, filter));

app.MapGet("/orders/items/totals", (OrderItemService service, [AsParameters] ItemFilter filter) =>
    service.GetTotalsAsync(filter));

app.MapGet("/orders/items/export", async (OrderItemService service, [AsParameters] ItemFilter filter) =>
    CsvFile("order-items", await service.ExportAsync(filter, Csv.MaxRows), CsvColumns.Items));

app.MapGet("/orders/{id}", async (int id, OrderService service) =>
    await service.GetByIdAsync(id) is { } order ? Results.Ok(order) : Results.NotFound());

// A status change, checked against OrderStatusRules and recorded in the order's history; marking it as
// shipped can bring the carrier and tracking number. Answers with the order as it is now, so the page
// needn't fetch it again.
app.MapPatch("/orders/{id}/status", async (int id, UpdateStatusRequest request, OrderService service) =>
    request.ValidateTracking() is { } problem
        ? Results.BadRequest(problem)
        : await service.ChangeStatusAsync(id, request) switch
        {
            StatusChangeResult.Changed => Results.Ok(await service.GetByIdAsync(id)),
            StatusChangeResult.NotFound => Results.NotFound(),
            StatusChangeResult.Moved => Results.Conflict($"This order is no longer {request.From}: someone changed it after you opened it."),
            StatusChangeResult.NotAllowed => Results.BadRequest($"An order can't go from {request.From} to {request.To}."),
            StatusChangeResult.NoteTooLong => Results.BadRequest($"A note can be up to {OrderStatusChange.NoteMaxLength} characters."),
            _ => throw new UnreachableException(),
        });

// Where the order goes: until it ships, or after if none was given (OrderStatusRules.CanEditAddress).
// The change goes in the order's log. Answers with the order.
app.MapPut("/orders/{id}/shipping-address", async (int id, AddressRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : await service.SetShippingAddressAsync(id, request.ToAddress()) switch
        {
            OrderEditResult.Changed => Results.Ok(await service.GetByIdAsync(id)),
            OrderEditResult.NotFound => Results.NotFound(),
            OrderEditResult.NotAllowed => Results.Conflict("The address can't change once an order has shipped with one, or been cancelled."),
            OrderEditResult.Moved => Results.Conflict("Someone changed this order's status while you were editing: look at it again."),
            _ => throw new UnreachableException(),
        });

// Who delivers the order and their tracking number: from picking on (OrderStatusRules.CanEditTracking).
// Both blank clears them. The change goes in the order's log. Answers with the order.
app.MapPut("/orders/{id}/tracking", async (int id, TrackingRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : await service.SetTrackingAsync(id, request) switch
        {
            OrderEditResult.Changed => Results.Ok(await service.GetByIdAsync(id)),
            OrderEditResult.NotFound => Results.NotFound(),
            OrderEditResult.NotAllowed => Results.Conflict("Tracking can be added once picking starts, and not to a cancelled order."),
            OrderEditResult.Moved => Results.Conflict("Someone changed this order's status while you were editing: look at it again."),
            _ => throw new UnreachableException(),
        });

// A new line on the order, at the product's price today: until it ships (OrderStatusRules.CanEditLines).
// It goes in the order's log. Answers with the order.
app.MapPost("/orders/{id}/lines", async (int id, AddLineRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : await service.AddLineAsync(id, request) switch
        {
            AddLineResult.Added => Results.Ok(await service.GetByIdAsync(id)),
            AddLineResult.NotFound => Results.NotFound(),
            AddLineResult.NotAllowed => Results.Conflict("Lines can be added until an order ships, and not to a cancelled one."),
            AddLineResult.Moved => Results.Conflict("Someone changed this order's status while you were adding the line: look at it again."),
            AddLineResult.UnknownProduct => Results.BadRequest($"There's no product {request.ProductId}."),
            _ => throw new UnreachableException(),
        });

// A new quantity for a line, at the price it was added at; or the line taken off. Until the order ships,
// as for adding, and never its last line. Both go in the order's log. Each answers with the order.
app.MapPatch("/orders/{id}/lines/{lineId}", async (int id, int lineId, ChangeLineRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : await LineEdited(id, lineId, await service.ChangeLineAsync(id, lineId, request), service));

app.MapDelete("/orders/{id}/lines/{lineId}", async (int id, int lineId, OrderService service) =>
    await LineEdited(id, lineId, await service.RemoveLineAsync(id, lineId), service));

// The same status change for many orders: the order list's bulk change. Orders that can't change are
// skipped, and the answer says which and why. (A fixed segment such as "status" wins over /orders/{id}.)
app.MapPatch("/orders/status", async (BulkStatusChangeRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : Results.Ok(await service.ChangeStatusesAsync(request)));

// A new order. The shipping address is optional: it can be added later, until the order ships.
app.MapPost("/orders", async (PlaceOrderRequest request, OrderService service) =>
    request.Validate() is { } problem
        ? Results.BadRequest(problem)
        : await service.PlaceOrderAsync(request) is int id
            ? Results.Created($"/orders/{id}", new { id })
            : Results.BadRequest("The customer or one of the products wasn't found: someone may have removed it."));

// Whether address search is set up (there's an OS Places key), so the page offers it only then.
app.MapGet("/addresses/search-status", (AddressSearchService service) => Results.Ok(new { available = service.Available }));

// The addresses at a UK postcode, from Ordnance Survey (Royal Mail's delivery points), to fill in a
// shipping address. ?postcode=LS1 4AP, in any case and spacing.
app.MapGet("/addresses", async (string? postcode, AddressSearchService service, CancellationToken ct) =>
{
    if (UkPostcode.Normalise(postcode) is not { } normalised)
        return Results.BadRequest("That isn't a whole UK postcode. One looks like LS1 4AP.");
    var (result, found) = await service.FindAsync(normalised, ct);
    return result switch
    {
        AddressSearchResult.Found => Results.Ok(found),
        AddressSearchResult.NotSetUp => Results.Json("Address search isn't set up: it needs an OS Places API key.", statusCode: 503),
        AddressSearchResult.Refused => Results.Json("Ordnance Survey turned the address search down: check the OS Places API key.", statusCode: 502),
        AddressSearchResult.Busy => Results.Json("Too many address searches this minute: try again shortly, or type the address.", statusCode: 503),
        AddressSearchResult.Failed => Results.Json("Address search isn't answering just now: type the address instead.", statusCode: 502),
        _ => throw new UnreachableException(),
    };
});

// The town and country a UK postcode is in, from postcodes.io, to fill in a shipping address's town.
// The postcode in any case and spacing: /postcodes/ls14ap.
app.MapGet("/postcodes/{postcode}", async (string postcode, PostcodeService service, CancellationToken ct) =>
{
    if (UkPostcode.Normalise(postcode) is not { } normalised)
        return Results.BadRequest("That isn't a whole UK postcode. One looks like LS1 4AP.");
    var found = await service.LookUpAsync(normalised, ct);
    return found.Result switch
    {
        PostcodeLookupResult.Found => Results.Ok(found.Place),
        PostcodeLookupResult.NotFound => Results.Json($"{normalised} wasn't found: check it, or type the town if it's a new postcode.", statusCode: 404),
        PostcodeLookupResult.Retired => Results.Json(
            $"{normalised} stopped being used in {found.RetiredOn?.ToString("MMMM yyyy", CultureInfo.GetCultureInfo("en-GB"))}: check it.", statusCode: 404),
        PostcodeLookupResult.Failed => Results.Json("The town couldn't be looked up just now: type it.", statusCode: 502),
        _ => throw new UnreachableException(),
    };
});

app.Run();

// A list's rows as a CSV file to download, named for the list and the day: orders-2026-12-23.csv. Rows
// null: more than one file holds.
static IResult CsvFile<T>(string name, List<T>? rows, IReadOnlyList<CsvColumn<T>> columns) =>
    rows is null
        ? Results.BadRequest($"More than {Csv.MaxRows:N0} rows match: narrow the filters to export them.")
        : Results.File(Csv.Write(rows, columns), "text/csv; charset=utf-8", $"{name}-{DateTime.UtcNow:yyyy-MM-dd}.csv");

// The answer to saving a customer or product (`what`): it as saved, put as `saved` says; or why it wasn't.
static IResult SaveAnswer<T>(SaveResult<T> result, string what, Func<T, IResult> saved) where T : class => result.Outcome switch
{
    SaveOutcome.Saved => saved(result.Value!),
    SaveOutcome.NotFound => Results.NotFound($"That {what} wasn't found: someone may have removed it. Load the list again."),
    SaveOutcome.Taken => Results.Conflict(result.Problem),
    _ => throw new UnreachableException(),
};

// The answer to changing or removing a line: the order as it is now, or why the line was left as it was.
static async Task<IResult> LineEdited(int id, int lineId, LineEditResult result, OrderService service) => result switch
{
    LineEditResult.Changed => Results.Ok(await service.GetByIdAsync(id)),
    LineEditResult.NotFound => Results.NotFound(),
    LineEditResult.LineNotFound => Results.NotFound($"Order {id} has no line {lineId}: someone may have removed it. Look at the order again."),
    LineEditResult.NotAllowed => Results.Conflict("Lines can be changed until an order ships, and not on a cancelled one."),
    LineEditResult.Moved => Results.Conflict("Someone changed this order's status while you were changing its lines: look at it again."),
    LineEditResult.LastLine => Results.Conflict("An order needs at least one line. To drop everything, cancel the order."),
    _ => throw new UnreachableException(),
};