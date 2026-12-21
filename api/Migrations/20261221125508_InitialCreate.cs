using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Api.Migrations;

/// <inheritdoc />
public partial class _20261221125508_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Customers",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Email = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Customers", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Products",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Sku = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Price = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Products", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Orders",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                CustomerId = table.Column<int>(type: "int", nullable: false),
                Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                PlacedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                Note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Orders", x => x.Id);
                table.ForeignKey(
                    name: "FK_Orders_Customers_CustomerId",
                    column: x => x.CustomerId,
                    principalTable: "Customers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "OrderLines",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                OrderId = table.Column<int>(type: "int", nullable: false),
                ProductId = table.Column<int>(type: "int", nullable: false),
                Quantity = table.Column<int>(type: "int", nullable: false),
                UnitPrice = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_OrderLines", x => x.Id);
                table.ForeignKey(
                    name: "FK_OrderLines_Orders_OrderId",
                    column: x => x.OrderId,
                    principalTable: "Orders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_OrderLines_Products_ProductId",
                    column: x => x.ProductId,
                    principalTable: "Products",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.InsertData(
            table: "Customers",
            columns: new[] { "Id", "Email", "Name" },
            values: new object[,]
            {
                { 1, "info@acme.com", "Acme Ltd" },
                { 2, "hello@bolt.co", "Bolt & Co" },
                { 3, null, "Cogworks" },
                { 4, "orders@dynamo.com", "Dynamo plc" }
            });

        migrationBuilder.InsertData(
            table: "Products",
            columns: new[] { "Id", "Name", "Price", "Sku" },
            values: new object[,]
            {
                { 1, "Widget", 25.00m, "WID-01" },
                { 2, "Gadget", 89.99m, "GAD-01" },
                { 3, "Bolt pack", 4.50m, "BLT-20" },
                { 4, "Toolkit", 150.00m, "TK-100" }
            });

        migrationBuilder.InsertData(
            table: "Orders",
            columns: new[] { "Id", "CustomerId", "Note", "PlacedAt", "Status" },
            values: new object[,]
            {
                { 1001, 1, null, new DateTime(2026, 11, 2, 0, 0, 0, 0, DateTimeKind.Unspecified), "New" },
                { 1002, 2, null, new DateTime(2026, 11, 5, 0, 0, 0, 0, DateTimeKind.Unspecified), "Picking" },
                { 1003, 3, null, new DateTime(2026, 10, 28, 0, 0, 0, 0, DateTimeKind.Unspecified), "Shipped" },
                { 1004, 1, null, new DateTime(2026, 10, 15, 0, 0, 0, 0, DateTimeKind.Unspecified), "Delivered" },
                { 1005, 4, "Customer cancelled", new DateTime(2026, 11, 10, 0, 0, 0, 0, DateTimeKind.Unspecified), "Cancelled" }
            });

        migrationBuilder.InsertData(
            table: "OrderLines",
            columns: new[] { "Id", "OrderId", "ProductId", "Quantity", "UnitPrice" },
            values: new object[,]
            {
                { 1, 1001, 1, 10, 25.00m },
                { 2, 1001, 4, 2, 150.00m },
                { 3, 1002, 2, 1, 89.99m },
                { 4, 1003, 4, 5, 150.00m },
                { 5, 1003, 3, 20, 4.50m },
                { 6, 1004, 1, 4, 25.00m },
                { 7, 1004, 3, 10, 4.50m }
            });

        migrationBuilder.CreateIndex(
            name: "IX_OrderLines_OrderId",
            table: "OrderLines",
            column: "OrderId");

        migrationBuilder.CreateIndex(
            name: "IX_OrderLines_ProductId",
            table: "OrderLines",
            column: "ProductId");

        migrationBuilder.CreateIndex(
            name: "IX_Orders_CustomerId",
            table: "Orders",
            column: "CustomerId");

        migrationBuilder.CreateIndex(
            name: "IX_Orders_Status",
            table: "Orders",
            column: "Status");

        migrationBuilder.CreateIndex(
            name: "IX_Products_Sku",
            table: "Products",
            column: "Sku",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "OrderLines");

        migrationBuilder.DropTable(
            name: "Orders");

        migrationBuilder.DropTable(
            name: "Products");

        migrationBuilder.DropTable(
            name: "Customers");
    }
}
