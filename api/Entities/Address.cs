namespace Api.Entities;

// Where an order goes. A value, not an entity: it has no id of its own and lives in the order's row
// (columns ShippingAddress_Line1 and so on), and it's changed by replacing it whole. Line1, City, Postcode
// and Country are needed to deliver; Name (who it's for, when that isn't the customer) and Line2 aren't.
public record Address(string? Name, string Line1, string? Line2, string City, string Postcode, string Country)
{
    public const int NameMaxLength = 100;
    public const int LineMaxLength = 100;
    public const int CityMaxLength = 60;
    public const int PostcodeMaxLength = 12;
    public const int CountryMaxLength = 60;
}
