using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Api.Dtos;

namespace Api.Services;

// Where postcodes are looked up: postcodes.io, a free service (no key, no sign-up) that serves the ONS
// Postcode Directory. BaseUrl can point elsewhere, such as a copy of postcodes.io run on your own server.
public class PostcodesIoOptions
{
    public const string Section = "PostcodesIo";
    public Uri BaseUrl { get; set; } = new("https://api.postcodes.io/");
}

// What became of a lookup. Retired: the postcode was in use once, until RetiredOn. Failed: postcodes.io
// didn't answer, or answered with an error.
public enum PostcodeLookupResult { Found, NotFound, Retired, Failed }

public record PostcodeLookup(PostcodeLookupResult Result, PostcodePlaceDto? Place = null, DateOnly? RetiredOn = null);

// The town a UK postcode is in, to fill in an address's town box. Open postcode data has no Royal Mail
// post town (that's in Royal Mail's licensed address file), so the town is the nearest open stand-in:
//  - London's postcode areas (E, EC, N, NW, SE, SW, W, WC) are all post town London;
//  - elsewhere in England and Wales, the ONS built-up area the postcode is in ("Leek", "Telford"), or out
//    in the country, its parish ("South Brent");
//  - for Scotland the data names only the council area, which is a town only for the four cities;
//  - Northern Ireland's (BT) postcode data is free only for non-commercial use, so it isn't looked up;
//  - the Channel Islands and the Isle of Man get their country, but no town.
// The town can be a village where Royal Mail would write the nearest post town (Hextable, for Swanley):
// it's the postcode that gets a parcel there, and the box can be changed.
public partial class PostcodeService(HttpClient http, ILogger<PostcodeService> logger)
{
    private static readonly HashSet<string> LondonAreas = ["E", "EC", "N", "NW", "SE", "SW", "W", "WC"];

    private static readonly Dictionary<string, string> ScottishCities = new()
    {
        ["City of Edinburgh"] = "Edinburgh",
        ["Glasgow City"] = "Glasgow",
        ["Aberdeen City"] = "Aberdeen",
        ["Dundee City"] = "Dundee",
    };

    // postcode: a whole UK postcode, as UkPostcode.Normalise writes it.
    public async Task<PostcodeLookup> LookUpAsync(string postcode, CancellationToken ct)
    {
        var area = UkPostcode.AreaOf(postcode);
        var country = UkPostcode.CountryOf(postcode);
        if (area == "BT")
            return Found(new(postcode, null, country, "Type the town: Northern Ireland postcodes aren't looked up."));

        var district = postcode.Split(' ')[0];   // for the log: the postcode district, not the customer's street
        try
        {
            using var response = await http.GetAsync($"postcodes/{postcode.Replace(" ", "")}", ct);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                // A postcode that was retired says when, which is worth telling: the customer may have moved.
                return (await ReadAsync<NotFoundResponse>(response, ct))?.Terminated is { Year: > 0, Month: >= 1 and <= 12 } t
                    ? new(PostcodeLookupResult.Retired, RetiredOn: new DateOnly(t.Year, t.Month, 1))
                    : new(PostcodeLookupResult.NotFound);
            }
            var place = response.IsSuccessStatusCode ? (await ReadAsync<FoundResponse>(response, ct))?.Result : null;
            if (place is null)
            {
                logger.LogWarning("postcodes.io answered {Status} for a postcode in {District}", (int)response.StatusCode, district);
                return new(PostcodeLookupResult.Failed);
            }
            var town = TownOf(place, area);
            return Found(new(postcode, town, country, town is null ? $"Type the town: it can't be found from {postcode}." : null));
        }
        catch (Exception e) when (e is HttpRequestException || (e is TaskCanceledException && !ct.IsCancellationRequested))
        {
            // Down, unreachable or slower than the client's timeout (the page asked, and gave up waiting, if ct).
            logger.LogWarning(e, "Couldn't look up a postcode in {District} at postcodes.io", district);
            return new(PostcodeLookupResult.Failed);
        }
    }

    private static PostcodeLookup Found(PostcodePlaceDto place) => new(PostcodeLookupResult.Found, place);

    private static string? TownOf(PostcodeResult r, string area)
    {
        if (LondonAreas.Contains(area)) return "London";
        return Named(r.BuiltUpArea)
            ?? (r.Parish is { } parish && !parish.EndsWith(", unparished area") ? Named(parish) : null)
            ?? (r.AdminDistrict is { } council && ScottishCities.TryGetValue(council, out var city) ? city : null);
    }

    // A place's name, less the council ONS adds where two places share a name ("Walton (Wakefield)"); null
    // for none, or a stand-in ("Channel Islands (pseudo)").
    private static string? Named(string? name) =>
        string.IsNullOrWhiteSpace(name) || name.Contains("(pseudo)") ? null : Qualifier().Replace(name, "").Trim();

    [GeneratedRegex(@"\s*\([^)]*\)$")]
    private static partial Regex Qualifier();

    // Null when the body isn't the JSON expected.
    private static async Task<T?> ReadAsync<T>(HttpResponseMessage response, CancellationToken ct) where T : class
    {
        try { return await response.Content.ReadFromJsonAsync<T>(ct); }
        catch (Exception e) when (e is JsonException or NotSupportedException) { return null; }
    }

    // postcodes.io's answers, the parts used. A 200: { status, result: { postcode, bua, parish, admin_district,
    // … } }. A 404: { status, error, terminated?: { year_terminated, month_terminated, … } }.
    private record FoundResponse([property: JsonPropertyName("result")] PostcodeResult? Result);

    private record PostcodeResult(
        [property: JsonPropertyName("bua")] string? BuiltUpArea,
        [property: JsonPropertyName("parish")] string? Parish,
        [property: JsonPropertyName("admin_district")] string? AdminDistrict);

    private record NotFoundResponse([property: JsonPropertyName("terminated")] Terminated? Terminated);

    private record Terminated(
        [property: JsonPropertyName("year_terminated")] int Year,
        [property: JsonPropertyName("month_terminated")] int Month);
}
