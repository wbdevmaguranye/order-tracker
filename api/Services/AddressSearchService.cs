using System.Globalization;
using System.Net;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;
using Api.Dtos;
using Microsoft.Extensions.Options;

namespace Api.Services;

// Ordnance Survey's OS Places API, from an OS Data Hub project (https://osdatahub.os.uk). Key: the
// project's API key, in user-secrets (OsPlaces:Key), never in source. Without one, address search is off
// and the page doesn't offer it. BaseUrl: OS's, unless a test points it elsewhere.
public class OsPlacesOptions
{
    public const string Section = "OsPlaces";

    public string? Key { get; set; }
    public Uri BaseUrl { get; set; } = new("https://api.os.uk/search/places/v1/");
}

// Finds the addresses at a UK postcode, to fill in a shipping address: Royal Mail's delivery points (OS
// Places' DPA dataset), in English, tidied into the order's address boxes. One request per search, up to
// 100 addresses (OS's most); a postcode rarely has more. The key goes in a header, so it's never in a
// logged URL.
public partial class AddressSearchService(HttpClient http, IOptions<OsPlacesOptions> options, ILogger<AddressSearchService> logger)
{
    public const int MaxResults = 100;

    public bool Available => !string.IsNullOrWhiteSpace(options.Value.Key);

    // `postcode` as UkPostcode.Normalise gives it.
    public async Task<(AddressSearchResult Result, AddressSearchDto? Found)> FindAsync(string postcode, CancellationToken ct)
    {
        if (!Available) return (AddressSearchResult.NotSetUp, null);

        HttpResponseMessage response;
        try
        {
            response = await http.GetAsync(
                $"postcode?postcode={Uri.EscapeDataString(postcode)}&dataset=DPA&lr=EN&maxresults={MaxResults}", ct);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogWarning(e, "OS Places didn't answer a postcode search");
            return (AddressSearchResult.Failed, null);
        }

        using (response)
        {
            switch (response.StatusCode)
            {
                case HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden:
                    logger.LogWarning("OS Places refused the key: {Status}", (int)response.StatusCode);
                    return (AddressSearchResult.Refused, null);
                case HttpStatusCode.TooManyRequests:
                    return (AddressSearchResult.Busy, null);
                case HttpStatusCode.BadRequest:
                    // A postcode OS doesn't know the shape of: nothing there, as far as the page is concerned.
                    return (AddressSearchResult.Found, new AddressSearchDto(postcode, [], 0));
                case not HttpStatusCode.OK:
                    logger.LogWarning("OS Places answered a postcode search with {Status}", (int)response.StatusCode);
                    return (AddressSearchResult.Failed, null);
            }

            var body = await response.Content.ReadFromJsonAsync<PlacesResponse>(ct);
            // No addresses: OS may leave `results` out altogether.
            var addresses = (body?.Results ?? [])
                .Select(r => r.Dpa)
                .OfType<Dpa>()
                .Select(ToOption)
                .OrderBy(a => a.SortKey, NaturalComparer.Instance)
                .Select(a => a.Option)
                .ToList();
            return (AddressSearchResult.Found, new AddressSearchDto(postcode, addresses, Math.Max(body?.Header?.TotalResults ?? 0, addresses.Count)));
        }
    }

    // A delivery point in the order's address boxes, the way Royal Mail sets an address out:
    //   line 1: who or what's there (organisation, flat, building name), or the street when there's none of those;
    //   line 2: the street (number first) and the locality;
    //   town: the post town.
    // OS gives every part in capitals; they come back in mixed case ("14 Canal Wharf"), postcodes excepted.
    private static (AddressOptionDto Option, string SortKey) ToOption(Dpa a)
    {
        var number = Tidy(a.BuildingNumber);
        var thoroughfare = Join(", ", Tidy(a.DependentThoroughfareName, place: true), Tidy(a.ThoroughfareName, place: true));
        var premises = Join(", ", Tidy(a.OrganisationName), Tidy(a.DepartmentName), Tidy(a.SubBuildingName), Tidy(a.BuildingName),
            a.PoBoxNumber is { Length: > 0 } box ? $"PO Box {box}" : null);
        // A number belongs with its street; with no street, with the building.
        string? street = thoroughfare is null ? null : Join(" ", number, thoroughfare);
        if (thoroughfare is null && number is not null) premises = Join(" ", premises, number);
        var locality = Join(", ", Tidy(a.DoubleDependentLocality, place: true), Tidy(a.DependentLocality, place: true));

        string line1;
        string? line2;
        if (premises is not null) (line1, line2) = (premises, Join(", ", street, locality));
        else if (street is not null) (line1, line2) = (street, locality);
        else (line1, line2) = (locality ?? "", null);
        var postcode = a.Postcode ?? "";
        var option = new AddressOptionDto(
            Id: string.IsNullOrEmpty(a.Uprn) ? a.Udprn ?? line1 : a.Uprn,   // Northern Ireland has no UPRN
            Label: Join(", ", line1, line2) ?? postcode,
            Line1: line1,
            Line2: line2,
            City: Tidy(a.PostTown, place: true) ?? "",
            Postcode: postcode,
            Country: UkPostcode.CountryOf(postcode));
        // Street by street, then by number, building and flat, numbers in number order (2 before 10).
        var sortKey = string.Join('\u0001', a.ThoroughfareName, a.BuildingNumber, a.BuildingName, a.SubBuildingName, a.OrganisationName);
        return (option, sortKey);
    }

    private static string? Join(string separator, params string?[] parts)
    {
        var present = parts.Where(p => !string.IsNullOrWhiteSpace(p)).ToArray();
        return present.Length == 0 ? null : string.Join(separator, present);
    }

    private static readonly TextInfo English = CultureInfo.GetCultureInfo("en-GB").TextInfo;

    // Little words that stay small inside a place name (Stratford-upon-Avon, Weston-super-Mare), though not in
    // a name such as an organisation's (Goods In Ltd).
    private static readonly HashSet<string> Small =
        ["upon", "on", "in", "under", "by", "of", "and", "the", "de", "la", "le", "en", "cum", "next", "super"];

    // Initials that stay in capitals: NHS Trust, HMRC.
    private static readonly HashSet<string> Initials =
        ["UK", "NHS", "HM", "HMRC", "BBC", "GP", "RAF", "RNLI", "RSPCA", "YMCA", "YWCA"];

    // "ST JOHN'S COURT" → "St John's Court"; a place (street, locality, town): "STRATFORD-UPON-AVON" →
    // "Stratford-upon-Avon". Anything with a digit ("14A", "SW1A") stays as it is, and so do Initials.
    private static string? Tidy(string? upper, bool place = false)
    {
        if (string.IsNullOrWhiteSpace(upper)) return null;
        return WordPattern().Replace(upper.Trim(), m =>
        {
            var word = m.Value;
            if (word.Any(char.IsDigit) || Initials.Contains(word)) return word;
            var lower = word.ToLowerInvariant();
            var first = m.Index == 0;
            if (place && !first && Small.Contains(lower)) return lower;
            // O'NEILL → O'Neill, but JOHN'S → John's.
            var apostrophe = lower.IndexOf('\'');
            if (apostrophe > 0 && lower.Length - apostrophe > 2)
                return English.ToTitleCase(lower[..apostrophe]) + "'" + English.ToTitleCase(lower[(apostrophe + 1)..]);
            return English.ToTitleCase(lower);
        });
    }

    [GeneratedRegex(@"[^\s\-\(\)/,.]+")]
    private static partial Regex WordPattern();

    // The parts of OS's answer that are used. Names as OS spells them.
    private record PlacesResponse(
        [property: JsonPropertyName("header")] PlacesHeader? Header,
        [property: JsonPropertyName("results")] List<PlacesResult>? Results);

    private record PlacesHeader([property: JsonPropertyName("totalresults")] int TotalResults);

    private record PlacesResult([property: JsonPropertyName("DPA")] Dpa? Dpa);

    private record Dpa(
        [property: JsonPropertyName("UPRN")] string? Uprn,
        [property: JsonPropertyName("UDPRN")] string? Udprn,
        [property: JsonPropertyName("ORGANISATION_NAME")] string? OrganisationName,
        [property: JsonPropertyName("DEPARTMENT_NAME")] string? DepartmentName,
        [property: JsonPropertyName("SUB_BUILDING_NAME")] string? SubBuildingName,
        [property: JsonPropertyName("BUILDING_NAME")] string? BuildingName,
        [property: JsonPropertyName("BUILDING_NUMBER")] string? BuildingNumber,
        [property: JsonPropertyName("PO_BOX_NUMBER")] string? PoBoxNumber,
        [property: JsonPropertyName("DEPENDENT_THOROUGHFARE_NAME")] string? DependentThoroughfareName,
        [property: JsonPropertyName("THOROUGHFARE_NAME")] string? ThoroughfareName,
        [property: JsonPropertyName("DOUBLE_DEPENDENT_LOCALITY")] string? DoubleDependentLocality,
        [property: JsonPropertyName("DEPENDENT_LOCALITY")] string? DependentLocality,
        [property: JsonPropertyName("POST_TOWN")] string? PostTown,
        [property: JsonPropertyName("POSTCODE")] string? Postcode);
}

// Compares text with its numbers in number order: "Flat 2" before "Flat 10".
public sealed class NaturalComparer : IComparer<string>
{
    public static readonly NaturalComparer Instance = new();

    public int Compare(string? x, string? y)
    {
        if (x is null || y is null) return x is null ? (y is null ? 0 : -1) : 1;
        int i = 0, j = 0;
        while (i < x.Length && j < y.Length)
        {
            if (char.IsDigit(x[i]) && char.IsDigit(y[j]))
            {
                int si = i, sj = j;
                while (i < x.Length && char.IsDigit(x[i])) i++;
                while (j < y.Length && char.IsDigit(y[j])) j++;
                var a = x[si..i].TrimStart('0');
                var b = y[sj..j].TrimStart('0');
                var byNumber = a.Length != b.Length ? a.Length.CompareTo(b.Length) : string.CompareOrdinal(a, b);
                if (byNumber != 0) return byNumber;
            }
            else
            {
                var byChar = char.ToUpperInvariant(x[i]).CompareTo(char.ToUpperInvariant(y[j]));
                if (byChar != 0) return byChar;
                i++;
                j++;
            }
        }
        return (x.Length - i).CompareTo(y.Length - j);
    }
}

// UK postcodes as they're written: capitals, one space before the last three ("ls14ap" → "LS1 4AP").
public static partial class UkPostcode
{
    // Null: not a whole UK postcode.
    public static string? Normalise(string? text)
    {
        var squashed = string.Concat((text ?? "").Where(c => !char.IsWhiteSpace(c))).ToUpperInvariant();
        return Shape().IsMatch(squashed) ? $"{squashed[..^3]} {squashed[^3..]}" : null;
    }

    // UK postcodes cover the Channel Islands and the Isle of Man too, which aren't in the UK.
    public static string CountryOf(string postcode) =>
        postcode.StartsWith("JE") ? "Jersey"
        : postcode.StartsWith("GY") ? "Guernsey"
        : postcode.StartsWith("IM") ? "Isle of Man"
        : "United Kingdom";

    // The postcode's area, its letters before the first digit: "LS" in LS1 4AP, "W" in W1A 1AA.
    public static string AreaOf(string postcode) => new([.. postcode.TakeWhile(char.IsLetter)]);

    [GeneratedRegex("^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$")]
    private static partial Regex Shape();
}
