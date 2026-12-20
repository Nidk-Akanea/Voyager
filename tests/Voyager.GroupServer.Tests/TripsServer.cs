using System.Globalization;

using AwesomeAssertions;

using Google.Protobuf;
using Google.Rpc;

using Grpc.Core;
using Grpc.Net.Client;

using Microsoft.Extensions.DependencyInjection;

using NodaTime;
using NodaTime.Testing;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Tests.Support;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using ITravelerRepository = Voyager.Core.Trips.ITravelerRepository;
using ITripRepository = Voyager.Core.Trips.ITripRepository;
using WireDate = Google.Type.Date;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The group server with a database it cannot reach, whose trips and travelers are kept in memory instead: the services
/// of the trips are served, and run the real use cases, without PostgreSQL. The caller is the development identity.
/// </summary>
internal sealed class TripsServer : IDisposable
{
    #region Fields

    /// <summary>Port 1 on this machine: nothing listens there, so the connection is refused at once.</summary>
    public const string UNREACHABLE_DATABASE = "Host=127.0.0.1;Port=1;Database=voyager;Username=voyager;Timeout=2";

    /// <summary>The time of the server: its day is 14 March 2026, in UTC.</summary>
    public static readonly Instant Now = Instant.FromUtc(2026, 3, 14, 9, 30);

    private readonly GroupServerFactory _factory;
    private readonly GrpcChannel _channel;

    #endregion Fields

    #region Constructors

    public TripsServer()
    {
        var trips = new InMemoryTripRepository();
        var travelers = new InMemoryTravelerRepository(trips);
        _factory = new GroupServerFactory(
            clock: new FakeClock(Now),
            connectionString: UNREACHABLE_DATABASE,
            configureServices: services =>
            {
                // Singletons, so that a call sees what an earlier one stored.
                services.AddSingleton<ITripRepository>(trips);
                services.AddSingleton<ITravelerRepository>(travelers);
            });
        _channel = _factory.CreateChannel();
        Travelers = new TravelerService.TravelerServiceClient(_channel);
        Trips = new TripService.TripServiceClient(_channel);
    }

    #endregion Constructors

    #region Properties

    /// <summary>The development group, the only one of the caller.</summary>
    public static string DevelopmentGroup => Id(DevelopmentIdentity.GroupId);

    /// <summary>The client of the travelers.</summary>
    public TravelerService.TravelerServiceClient Travelers { get; }

    /// <summary>The client of the trips.</summary>
    public TripService.TripServiceClient Trips { get; }

    #endregion Properties

    #region Public Methods

    /// <summary>A date of birth as the messages carry it.</summary>
    public static WireDate Date(int year, int month, int day) => new() { Year = year, Month = month, Day = day };

    /// <summary>What the user types about a traveler: only a name by default.</summary>
    public static TravelerDetails Details(string name, string nickname = "", WireDate? birthDate = null, string description = "") => new()
    {
        Name = name,
        Nickname = nickname,
        BirthDate = birthDate,
        Description = description,
    };

    /// <summary>An identifier as the app writes it.</summary>
    public static string Id(Guid id) => id.ToString("D", CultureInfo.InvariantCulture);

    /// <summary>A new identifier, as the app makes one for a creation.</summary>
    public static string NewId() => Id(Guid.CreateVersion7());

    /// <summary>Checks that a call is refused with this status and this reason, and returns its <c>ErrorInfo</c>.</summary>
    public static async Task<ErrorInfo> ShouldBeRefusedAsync(Func<Task> call, StatusCode status, string reason)
    {
        var exception = (await call.Should().ThrowAsync<RpcException>()).Which;
        exception.StatusCode.Should().Be(status);

        var details = Google.Rpc.Status.Parser.ParseFrom(exception.Trailers.GetValueBytes("grpc-status-details-bin"));
        var info = details.Details.Should().ContainSingle().Which.Unpack<ErrorInfo>();
        info.Reason.Should().Be(reason);
        info.Domain.Should().Be(Refusal.ERROR_DOMAIN);
        return info;
    }

    /// <summary>Creates the profile of the caller, Traveler A by default.</summary>
    public async Task<Traveler> CreateProfileAsync(TravelerDetails? details = null, byte[]? avatar = null)
    {
        var request = new CreateMyProfileRequest { TravelerId = NewId(), Details = details ?? Details("Traveler A") };
        if (avatar is not null)
        {
            request.Avatar = ByteString.CopyFrom(avatar);
        }

        return (await Travelers.CreateMyProfileAsync(request)).Traveler;
    }

    /// <summary>Creates a trip in the development group.</summary>
    public async Task<Trip> CreateTripAsync(string name = "Lisbon in spring") =>
        (await Trips.CreateTripAsync(new CreateTripRequest { TripId = NewId(), GroupId = DevelopmentGroup, Name = name })).Trip;

    /// <summary>Declares a traveler of the caller.</summary>
    public async Task<Traveler> DeclareAsync(TravelerDetails details, byte[]? avatar = null)
    {
        var request = new DeclareTravelerRequest { TravelerId = NewId(), Details = details };
        if (avatar is not null)
        {
            request.Avatar = ByteString.CopyFrom(avatar);
        }

        return (await Travelers.DeclareTravelerAsync(request)).Traveler;
    }

    public void Dispose()
    {
        _channel.Dispose();
        _factory.Dispose();
    }

    #endregion Public Methods
}
