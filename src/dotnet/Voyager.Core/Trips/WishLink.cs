using NodaTime;

using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// A link a member adds to a wish: the address of a web page, which the app opens in the browser of the user. Any member
/// corrects it. It is immutable: a correction makes another one, or says why it is refused.
/// </summary>
/// <remarks>
/// Voyager never reads the page, nor checks that it exists.
/// <para>
/// Personal data, since an address may give access to a private page: this is not a record, whose text would show it.
/// </para>
/// </remarks>
public sealed class WishLink
{
    #region Fields

    /// <summary>The most characters of an address, as typed and as a browser receives it.</summary>
    public const int MAXIMUM_ADDRESS_LENGTH = 2000;

    /// <summary>The most characters of a name.</summary>
    public const int MAXIMUM_NAME_LENGTH = 100;

    // What an address starts with. Checked on the text itself: a browser also accepts "https:example.org", which the
    // .NET library reads another way.
    private static readonly string[] _webPrefixes = ["https://", "http://"];

    #endregion Fields

    #region Private Constructors

    private WishLink(WishLinkId id, UserId authorId, Instant createdAt, string address, string? name)
    {
        Id = id;
        AuthorId = authorId;
        CreatedAt = createdAt;
        Address = address;
        Name = name;
    }

    #endregion Private Constructors

    #region Properties

    /// <summary>The full address of the page, which starts with <c>https://</c> or <c>http://</c>.</summary>
    public string Address { get; }

    /// <summary>The member who added it. A correction does not change it.</summary>
    public UserId AuthorId { get; }

    /// <summary>When it was added: a page and its prices change. A correction does not change it.</summary>
    public Instant CreatedAt { get; }

    /// <summary>The identifier.</summary>
    public WishLinkId Id { get; }

    /// <summary>What the members call the page; null for none.</summary>
    public string? Name { get; }

    /// <summary>What it says: its address and its name.</summary>
    public WishLinkText Says => new(Address, Name);

    /// <summary>
    /// The site the address leads to, such as <c>example.org</c>, whatever the name says. In ASCII: a letter of another
    /// alphabet that looks like a Latin one shows.
    /// </summary>
    public string Site => new Uri(Address).IdnHost;

    #endregion Properties

    #region Public Methods

    /// <summary>
    /// Makes the link a member adds.
    /// </summary>
    /// <param name="id">The identifier, created by the caller.</param>
    /// <param name="author">The member.</param>
    /// <param name="createdAt">When. Kept to the microsecond, as the storage does.</param>
    /// <param name="address">The address they typed.</param>
    /// <param name="name">The name they typed; empty for none.</param>
    /// <returns>The link, its texts cleaned; or why it is refused.</returns>
    public static Result<WishLink> Create(
        WishLinkId id,
        UserId author,
        Instant createdAt,
        string? address,
        string? name) =>
        id.Value == Guid.Empty
            ? Result.Failure<WishLink>(TripsErrors.Invalid(TripsErrors.ID_FIELD, TripsErrors.REQUIRED))
            : Make(id, author, StoredInstant.From(createdAt), address, name);

    /// <summary>
    /// Rebuilds a link that was already checked, as the storage gives it back.
    /// </summary>
    /// <param name="id">The identifier.</param>
    /// <param name="author">The member who added it.</param>
    /// <param name="createdAt">When it was added.</param>
    /// <param name="address">The address.</param>
    /// <param name="name">The name; null for none.</param>
    /// <returns>The link.</returns>
    public static WishLink Restore(WishLinkId id, UserId author, Instant createdAt, string address, string? name) =>
        new(id, author, createdAt, address, name);

    /// <summary>Changes the address and the name.</summary>
    /// <param name="address">The address the member typed.</param>
    /// <param name="name">The name they typed; empty for none.</param>
    /// <returns>The link, corrected; this one when nothing changes; or why it is refused.</returns>
    public Result<WishLink> Correct(string? address, string? name)
    {
        var corrected = Make(Id, AuthorId, CreatedAt, address, name);
        return corrected.IsSuccess && SaysTheSameAs(corrected.Value) ? Result.Success(this) : corrected;
    }

    /// <summary>Whether this link says the same as another: what an addition sent again has.</summary>
    /// <param name="other">The other link.</param>
    /// <returns>True when they have the same address and name.</returns>
    public bool SaysTheSameAs(WishLink other) => other is not null && Address == other.Address && Name == other.Name;

    #endregion Public Methods

    #region Private Methods

    // The .NET library accepts hosts that no browser opens: with a character that is not allowed in a name, with the zone of
    // a local address, or a name that ends with a number, such as a mistyped IP address.
    private static bool HasSiteOfABrowser(Uri uri)
    {
        string site;
        try
        {
            site = uri.IdnHost;
        }
        catch (UriFormatException)
        {
            return false;
        }

        if (site.Contains('%') || Uri.CheckHostName(site) == UriHostNameType.Unknown)
        {
            return false;
        }

        var lastPart = site.TrimEnd('.').Split('.')[^1];
        return uri.HostNameType != UriHostNameType.Dns || !lastPart.All(char.IsAsciiDigit);
    }

    private static Result<WishLink> Make(
        WishLinkId id,
        UserId author,
        Instant createdAt,
        string? address,
        string? name)
    {
        var checkedAddress = ValidateAddress(address);
        if (checkedAddress.IsFailure)
        {
            return Result.Failure<WishLink>(checkedAddress.Error);
        }

        var checkedName = TextField.Validate(
            name, TripsErrors.LINK_NAME_FIELD, MAXIMUM_NAME_LENGTH, required: false);
        return checkedName.IsFailure
            ? Result.Failure<WishLink>(checkedName.Error)
            : Result.Success(new WishLink(id, author, createdAt, checkedAddress.Value, checkedName.Value));
    }

    private static Result<string> ValidateAddress(string? text)
    {
        var cleaned = TextField.Validate(text, TripsErrors.ADDRESS_FIELD, MAXIMUM_ADDRESS_LENGTH, required: true);
        if (cleaned.IsFailure)
        {
            return Result.Failure<string>(cleaned.Error);
        }

        var address = cleaned.Value!;

        // A space or a backslash is not allowed in an address, and a browser may read past it another site than the one
        // shown.
        if (!_webPrefixes.Any(prefix => address.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            || address.Any(character => character == '\\' || char.IsWhiteSpace(character))
            || !Uri.TryCreate(address, UriKind.Absolute, out var uri)
            || !HasSiteOfABrowser(uri))
        {
            return Result.Failure<string>(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.MALFORMED));
        }

        // As the browser receives it, where an accented letter counts for several characters: Windows opens nothing longer.
        if (uri.AbsoluteUri.Length > MAXIMUM_ADDRESS_LENGTH)
        {
            return Result.Failure<string>(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.TOO_LONG));
        }

        // "https://example.org@other.example" also leads to another site than the one that is read first.
        return uri.UserInfo.Length > 0
            ? Result.Failure<string>(TripsErrors.Invalid(TripsErrors.ADDRESS_FIELD, TripsErrors.HAS_CREDENTIALS))
            : Result.Success(address);
    }

    #endregion Private Methods
}
