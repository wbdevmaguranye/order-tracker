using Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderLine> OrderLines => Set<OrderLine>();
    public DbSet<OrderStatusChange> OrderStatusChanges => Set<OrderStatusChange>();
    public DbSet<OrderEdit> OrderEdits => Set<OrderEdit>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        // Rules that conventions can't guess: lengths, precision, indexes
        b.Entity<Customer>().Property(c => c.Name).HasMaxLength(Customer.NameMaxLength);
        b.Entity<Customer>().Property(c => c.Email).HasMaxLength(Customer.EmailMaxLength);
        // No two customers share a name: the pick lists show only names. CustomerService checks first, for
        // a clear message; this catches two added at the same moment. Like SKUs, it ignores case (the
        // column's collation).
        b.Entity<Customer>().HasIndex(c => c.Name).IsUnique();

        b.Entity<Product>().Property(p => p.Sku).HasMaxLength(Product.SkuMaxLength);
        b.Entity<Product>().Property(p => p.Name).HasMaxLength(Product.NameMaxLength);
        b.Entity<Product>().Property(p => p.Price).HasPrecision(10, 2);
        b.Entity<Product>().HasIndex(p => p.Sku).IsUnique();

        // Status is also a concurrency token: EF Core saves a status change only if the status is still
        // the one it read (UPDATE ... WHERE Id = @id AND Status = @old). Of two people changing one order
        // at the same moment, the second gets a DbUpdateConcurrencyException instead of overwriting.
        b.Entity<Order>().Property(o => o.Status).HasConversion<string>().HasMaxLength(20).IsConcurrencyToken();
        b.Entity<Order>().Property(o => o.Note).HasMaxLength(500);
        b.Entity<Order>().HasIndex(o => o.Status);

        // The shipping address: a complex type, so its columns are in the Orders table, all NULL while
        // there's no address (Line1, being required, is how EF Core tells "none" from "all blank").
        b.Entity<Order>().ComplexProperty(o => o.ShippingAddress, a =>
        {
            a.Property(x => x.Name).HasMaxLength(Address.NameMaxLength);
            a.Property(x => x.Line1).HasMaxLength(Address.LineMaxLength);
            a.Property(x => x.Line2).HasMaxLength(Address.LineMaxLength);
            a.Property(x => x.City).HasMaxLength(Address.CityMaxLength);
            a.Property(x => x.Postcode).HasMaxLength(Address.PostcodeMaxLength);
            a.Property(x => x.Country).HasMaxLength(Address.CountryMaxLength);
        });
        b.Entity<Order>().Property(o => o.Carrier).HasMaxLength(Order.CarrierMaxLength);
        b.Entity<Order>().Property(o => o.TrackingNumber).HasMaxLength(Order.TrackingNumberMaxLength);

        b.Entity<OrderStatusChange>().Property(c => c.FromStatus).HasConversion<string>().HasMaxLength(20);
        b.Entity<OrderStatusChange>().Property(c => c.ToStatus).HasConversion<string>().HasMaxLength(20);
        b.Entity<OrderStatusChange>().Property(c => c.Note).HasMaxLength(OrderStatusChange.NoteMaxLength);

        b.Entity<OrderEdit>().Property(e => e.Field).HasConversion<string>().HasMaxLength(20);
        b.Entity<OrderEdit>().Property(e => e.OldValue).HasMaxLength(OrderEdit.ValueMaxLength);
        b.Entity<OrderEdit>().Property(e => e.NewValue).HasMaxLength(OrderEdit.ValueMaxLength);

        b.Entity<OrderLine>().Property(l => l.UnitPrice).HasPrecision(10, 2);

        // Seed data: the same data as Day 3
        b.Entity<Customer>().HasData(
            new Customer { Id = 1, Name = "Acme Ltd", Email = "info@acme.com" },
            new Customer { Id = 2, Name = "Bolt & Co", Email = "hello@bolt.co" },
            new Customer { Id = 3, Name = "Cogworks" },
            new Customer { Id = 4, Name = "Dynamo plc", Email = "orders@dynamo.com" });

        b.Entity<Product>().HasData(
            new Product { Id = 1, Sku = "WID-01", Name = "Widget", Price = 25.00m },
            new Product { Id = 2, Sku = "GAD-01", Name = "Gadget", Price = 89.99m },
            new Product { Id = 3, Sku = "BLT-20", Name = "Bolt pack", Price = 4.50m },
            new Product { Id = 4, Sku = "TK-100", Name = "Toolkit", Price = 150.00m });

        b.Entity<Order>().HasData(
            new Order { Id = 1001, CustomerId = 1, Status = OrderStatus.New, PlacedAt = new DateTime(2026, 11, 2) },
            new Order { Id = 1002, CustomerId = 2, Status = OrderStatus.Picking, PlacedAt = new DateTime(2026, 11, 5) },
            new Order { Id = 1003, CustomerId = 3, Status = OrderStatus.Shipped, PlacedAt = new DateTime(2026, 10, 28) },
            new Order { Id = 1004, CustomerId = 1, Status = OrderStatus.Delivered, PlacedAt = new DateTime(2026, 10, 15) },
            new Order { Id = 1005, CustomerId = 4, Status = OrderStatus.Cancelled, PlacedAt = new DateTime(2026, 11, 10), Note = "Customer cancelled" });

        b.Entity<OrderLine>().HasData(
            new OrderLine { Id = 1, OrderId = 1001, ProductId = 1, Quantity = 10, UnitPrice = 25.00m },
            new OrderLine { Id = 2, OrderId = 1001, ProductId = 4, Quantity = 2, UnitPrice = 150.00m },
            new OrderLine { Id = 3, OrderId = 1002, ProductId = 2, Quantity = 1, UnitPrice = 89.99m },
            new OrderLine { Id = 4, OrderId = 1003, ProductId = 4, Quantity = 5, UnitPrice = 150.00m },
            new OrderLine { Id = 5, OrderId = 1003, ProductId = 3, Quantity = 20, UnitPrice = 4.50m },
            new OrderLine { Id = 6, OrderId = 1004, ProductId = 1, Quantity = 4, UnitPrice = 25.00m },
            new OrderLine { Id = 7, OrderId = 1004, ProductId = 3, Quantity = 10, UnitPrice = 4.50m });
    }
}