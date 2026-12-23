
namespace Api.Entities;

public class Customer
{
    public const int NameMaxLength = 100;
    public const int EmailMaxLength = 200;
    // Checked when a customer is saved. The column itself has no limit (nvarchar(max)): giving it one
    // takes a migration.
    public const int PhoneMaxLength = 30;

    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public List<Order> Orders { get; set; } = [];
}