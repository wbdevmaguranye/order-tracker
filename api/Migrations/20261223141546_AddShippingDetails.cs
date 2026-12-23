using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Api.Migrations;

/// <inheritdoc />
public partial class _20261223141546_AddShippingDetails : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Carrier",
            table: "Orders",
            type: "nvarchar(40)",
            maxLength: 40,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_City",
            table: "Orders",
            type: "nvarchar(60)",
            maxLength: 60,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_Country",
            table: "Orders",
            type: "nvarchar(60)",
            maxLength: 60,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_Line1",
            table: "Orders",
            type: "nvarchar(100)",
            maxLength: 100,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_Line2",
            table: "Orders",
            type: "nvarchar(100)",
            maxLength: 100,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_Name",
            table: "Orders",
            type: "nvarchar(100)",
            maxLength: 100,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "ShippingAddress_Postcode",
            table: "Orders",
            type: "nvarchar(12)",
            maxLength: 12,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "TrackingNumber",
            table: "Orders",
            type: "nvarchar(60)",
            maxLength: 60,
            nullable: true);

        migrationBuilder.UpdateData(
            table: "Orders",
            keyColumn: "Id",
            keyValue: 1001,
            columns: new[] { "Carrier", "TrackingNumber" },
            values: new object[] { null, null });

        migrationBuilder.UpdateData(
            table: "Orders",
            keyColumn: "Id",
            keyValue: 1002,
            columns: new[] { "Carrier", "TrackingNumber" },
            values: new object[] { null, null });

        migrationBuilder.UpdateData(
            table: "Orders",
            keyColumn: "Id",
            keyValue: 1003,
            columns: new[] { "Carrier", "TrackingNumber" },
            values: new object[] { null, null });

        migrationBuilder.UpdateData(
            table: "Orders",
            keyColumn: "Id",
            keyValue: 1004,
            columns: new[] { "Carrier", "TrackingNumber" },
            values: new object[] { null, null });

        migrationBuilder.UpdateData(
            table: "Orders",
            keyColumn: "Id",
            keyValue: 1005,
            columns: new[] { "Carrier", "TrackingNumber" },
            values: new object[] { null, null });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Carrier",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_City",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_Country",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_Line1",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_Line2",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_Name",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "ShippingAddress_Postcode",
            table: "Orders");

        migrationBuilder.DropColumn(
            name: "TrackingNumber",
            table: "Orders");
    }
}
