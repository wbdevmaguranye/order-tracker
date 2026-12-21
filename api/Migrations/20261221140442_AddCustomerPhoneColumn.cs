using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Api.Migrations;

/// <inheritdoc />
public partial class _20261221140442_AddCustomerPhoneColumn : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Phone",
            table: "Customers",
            type: "nvarchar(max)",
            nullable: true);

        migrationBuilder.UpdateData(
            table: "Customers",
            keyColumn: "Id",
            keyValue: 1,
            column: "Phone",
            value: null);

        migrationBuilder.UpdateData(
            table: "Customers",
            keyColumn: "Id",
            keyValue: 2,
            column: "Phone",
            value: null);

        migrationBuilder.UpdateData(
            table: "Customers",
            keyColumn: "Id",
            keyValue: 3,
            column: "Phone",
            value: null);

        migrationBuilder.UpdateData(
            table: "Customers",
            keyColumn: "Id",
            keyValue: 4,
            column: "Phone",
            value: null);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Phone",
            table: "Customers");
    }
}
