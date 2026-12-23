using Api.Entities;
using System.Globalization;
using System.Text.RegularExpressions;

namespace Api.Dtos;

// A new customer, or new details for one. Only the name is needed. A blank email or phone means none.
public partial record CustomerRequest(string? Name, string? Email, string? Phone)
{
    public string? Validate()
    {
        if (Input.Clean(Name) is null) return "A customer needs a name.";
        if (Input.TooLong("The name", Name, Customer.NameMaxLength) is { } nameTooLong) return nameTooLong;

        if (Input.Clean(Email) is { } email)
        {
            if (email.Length > Customer.EmailMaxLength) return $"The email address can be up to {Customer.EmailMaxLength} characters.";
            if (!EmailShape().IsMatch(email)) return "That email address isn't complete: one looks like name@example.com.";
        }

        if (Input.Clean(Phone) is { } phone)
        {
            if (phone.Length > Customer.PhoneMaxLength) return $"The phone number can be up to {Customer.PhoneMaxLength} characters.";
            var digits = phone.Count(char.IsAsciiDigit);
            if (!PhoneShape().IsMatch(phone) || digits is < 7 or > 15)
                return "A phone number has 7 to 15 digits, and can have spaces, +, -, ( and ) too.";
        }
        return null;
    }

    // Call after Validate: the name is there.
    public void ApplyTo(Customer customer)
    {
        customer.Name = Input.Clean(Name)!;
        customer.Email = Input.Clean(Email);
        customer.Phone = Input.Clean(Phone);
    }

    // Something@something.something, with no spaces: enough to catch a slip, without turning away
    // addresses that are unusual but real.
    [GeneratedRegex(@"^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$")]
    private static partial Regex EmailShape();

    [GeneratedRegex(@"^[0-9 +\-()]+$")]
    private static partial Regex PhoneShape();
}

// A customer's own details, as saved.
public record CustomerDto(int Id, string Name, string? Email, string? Phone)
{
    public static CustomerDto From(Customer c) => new(c.Id, c.Name, c.Email, c.Phone);
}

// A new product, or new details for one. The SKU is kept in capitals, so WID-01 and wid-01 are the same
// SKU (as SQL Server's unique index already treats them). A new price is for orders from now on: lines
// already on orders keep the price they were added at.
public partial record ProductRequest(string? Sku, string? Name, decimal? Price)
{
    private static readonly CultureInfo Gb = CultureInfo.GetCultureInfo("en-GB");

    public string? Validate()
    {
        if (Input.Clean(Sku) is not { } sku) return "A product needs a SKU.";
        if (sku.Length > Product.SkuMaxLength) return $"The SKU can be up to {Product.SkuMaxLength} characters.";
        if (!SkuShape().IsMatch(sku.ToUpperInvariant()))
            return "A SKU can have letters, digits, and - _ . / between them, with no spaces.";

        if (Input.Clean(Name) is null) return "A product needs a name.";
        if (Input.TooLong("The name", Name, Product.NameMaxLength) is { } nameTooLong) return nameTooLong;

        return Price switch
        {
            null => "A product needs a price.",
            <= 0 => "The price needs to be more than £0.",
            > Product.MaxPrice => $"The price can be up to {Product.MaxPrice.ToString("C", Gb)}.",
            { } price when decimal.Round(price, 2) != price => "The price can only go down to pence: 2 decimal places at most.",
            _ => null,
        };
    }

    public string CleanSku => Input.Clean(Sku)!.ToUpperInvariant();   // after Validate

    // Call after Validate: everything is there.
    public void ApplyTo(Product product)
    {
        product.Sku = CleanSku;
        product.Name = Input.Clean(Name)!;
        product.Price = Price!.Value;
    }

    [GeneratedRegex(@"^[A-Z0-9]([A-Z0-9\-_./]*[A-Z0-9])?$")]
    private static partial Regex SkuShape();
}

// What became of saving a customer or product: Saved, with it as saved; NotFound (an edit of one that
// isn't there); or Taken, with why (another one has that name or SKU).
public enum SaveOutcome { Saved, NotFound, Taken }

public record SaveResult<T>(SaveOutcome Outcome, T? Value = null, string? Problem = null) where T : class
{
    public static SaveResult<T> Saved(T value) => new(SaveOutcome.Saved, value);
    public static SaveResult<T> NotFound() => new(SaveOutcome.NotFound);
    public static SaveResult<T> Taken(string problem) => new(SaveOutcome.Taken, Problem: problem);
}
