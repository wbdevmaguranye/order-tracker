namespace Api.Dtos;

// An address found at a postcode, in the order's address boxes. Id: OS's for it (its UPRN), for the
// page's pick list. Label: the address on one line, for the list.
public record AddressOptionDto(
    string Id, string Label, string Line1, string? Line2, string City, string Postcode, string Country);

// The addresses at a postcode, in street and number order. TotalCount: how many there are, which is more
// than are listed when a postcode has over AddressSearchService.MaxResults.
public record AddressSearchDto(string Postcode, List<AddressOptionDto> Addresses, int TotalCount);

// What became of a search. NotSetUp: there's no OS Places key. Refused: OS turned the key down. Busy: too
// many searches this minute. Failed: OS didn't answer, or answered with an error.
public enum AddressSearchResult { Found, NotSetUp, Refused, Busy, Failed }

// The town and country a postcode is in, to fill in an address. Town: null when it can't be told from the
// postcode, and then Note says so, for the page to show.
public record PostcodePlaceDto(string Postcode, string? Town, string Country, string? Note);
