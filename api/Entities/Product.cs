namespace Api.Entities;

public class Product
{
    public const int SkuMaxLength = 20;
    public const int NameMaxLength = 100;
    public const decimal MaxPrice = 99_999_999.99m;   // the most a decimal(10,2) column holds

    public int Id { get; set; }
    public string Sku { get; set; } = "";
    public string Name { get; set; } = "";
    public decimal Price { get; set; }
}