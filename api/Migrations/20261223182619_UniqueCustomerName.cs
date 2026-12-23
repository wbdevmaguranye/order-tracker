using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Api.Migrations;

/// <inheritdoc />
public partial class _20261223182619_UniqueCustomerName : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Customers who already share a name (ignoring case, as the index does) would stop the index with
        // a "duplicate key" error. Instead, say who they are and what to do; nothing is changed.
        migrationBuilder.Sql("""
            DECLARE @names nvarchar(2000) =
                (SELECT STRING_AGG(Name, N', ') FROM (SELECT TOP 10 MIN(Name) AS Name FROM Customers GROUP BY Name HAVING COUNT(*) > 1) AS shared);
            IF @names IS NOT NULL
            BEGIN
                DECLARE @message nvarchar(2048) =
                    CONCAT(N'More than one customer is called ', @names, N'. Rename them so each name is different, then apply this migration again.');
                THROW 50000, @message, 1;
            END
            """);

        migrationBuilder.CreateIndex(
            name: "IX_Customers_Name",
            table: "Customers",
            column: "Name",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_Customers_Name",
            table: "Customers");
    }
}
