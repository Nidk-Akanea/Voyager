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
using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.GroupServer.Api;
using Voyager.GroupServer.Authentication;

using CoreTrip = Voyager.Core.Trips.Trip;
using CoreTripAmbience = Voyager.Core.Trips.TripAmbience;
using CoreWish = Voyager.Core.Trips.Wish;
using CoreWishAnswer = Voyager.Core.Trips.WishAnswer;
using CoreWishDetails = Voyager.Core.Trips.WishDetails;
using CoreWishKind = Voyager.Core.Trips.WishKind;
using CoreWishOpinion = Voyager.Core.Trips.WishOpinion;
using CoreWishOpinionLevel = Voyager.Core.Trips.WishOpinionLevel;
using CoreWishQuestion = Voyager.Core.Trips.WishQuestion;
using CoreWishStatus = Voyager.Core.Trips.WishStatus;
using Traveler = Voyager.Contracts.Trips.V1.Traveler;
using TravelerDetails = Voyager.Contracts.Trips.V1.TravelerDetails;
using Trip = Voyager.Contracts.Trips.V1.Trip;
using WireDate = Google.Type.Date;

namespace Voyager.GroupServer.Tests;

/// <summary>
/// The group server with a database it cannot reach, whose trips, travelers and wishes are kept in memory instead: the
/// services of the trips are served, and run the real use cases, without PostgreSQL. The caller is the development
/// identity.
/// </summary>
internal sealed class TripsServer : IDisposable
{
    #region Fields

    /// <summary>
    /// A Unix socket that does not exist: the connection fails at once. Windows takes about two seconds to refuse a closed
    /// port, at the start of every test.
    /// </summary>
    public const string UNREACHABLE_DATABASE = "Host=/voyager-no-such-socket;Database=voyager;Username=voyager;Timeout=2";

    /// <summary>The time of the server: its day is 14 March 2026, in UTC.</summary>
    public static readonly Instant Now = Instant.FromUtc(2026, 3, 14, 9, 30);

    private readonly GroupServerFactory _factory;
    private readonly GrpcChannel _channel;
    private readonly InMemoryTripRepository _trips = new();
    private readonly InMemoryWishRepository _wishes;

    #endregion Fields

    #region Constructors

    public TripsServer()
    {
        var travelers = new InMemoryTravelerRepository(_trips);
        _wishes = new InMemoryWishRepository(_trips);
        _trips.Deleted = _wishes.DeleteTrip;
        _factory = new GroupServerFactory(
            clock: new FakeClock(Now),
            connectionString: UNREACHABLE_DATABASE,
            configureServices: services =>
            {
                // Singletons, so that a call sees what an earlier one stored.
                services.AddSingleton<ITripRepository>(_trips);
                services.AddSingleton<ITripPictureRepository>(new InMemoryTripPictureRepository(_trips, _wishes));
                services.AddSingleton<ITravelerRepository>(travelers);
                services.AddSingleton<IWishRepository>(_wishes);
                services.AddSingleton<IWishBoardRepository>(_wishes);
                services.AddSingleton<IWishQuestionRepository>(_wishes);
                services.AddSingleton<IWishLinkRepository>(_wishes);
                services.AddSingleton<IWishImageRepository>(_wishes);
                services.AddSingleton<IWishAttachmentRepository>(_wishes);
            });
        _channel = _factory.CreateChannel();
        Travelers = new TravelerService.TravelerServiceClient(_channel);
        Trips = new TripService.TripServiceClient(_channel);
        TripPictures = new TripPictureService.TripPictureServiceClient(_channel);
        Wishes = new WishService.WishServiceClient(_channel);
        WishBoard = new WishBoardService.WishBoardServiceClient(_channel);
        WishAttachments = new WishAttachmentService.WishAttachmentServiceClient(_channel);
        WishImages = new WishImageService.WishImageServiceClient(_channel);
        WishLinks = new WishLinkService.WishLinkServiceClient(_channel);
        WishQuestions = new WishQuestionService.WishQuestionServiceClient(_channel);
    }

    #endregion Constructors

    #region Properties

    /// <summary>The development group, the only one of the caller.</summary>
    public static string DevelopmentGroup => Id(DevelopmentIdentity.GroupId);

    /// <summary>The client of the travelers.</summary>
    public TravelerService.TravelerServiceClient Travelers { get; }

    /// <summary>The client of the trips.</summary>
    public TripService.TripServiceClient Trips { get; }

    /// <summary>The client of the pictures of the trips.</summary>
    public TripPictureService.TripPictureServiceClient TripPictures { get; }

    /// <summary>The client of the board of the wishes.</summary>
    public WishBoardService.WishBoardServiceClient WishBoard { get; }

    /// <summary>The client of the files attached to the wishes.</summary>
    public WishAttachmentService.WishAttachmentServiceClient WishAttachments { get; }

    /// <summary>The client of the images of the wishes.</summary>
    public WishImageService.WishImageServiceClient WishImages { get; }

    /// <summary>The client of the links of the wishes.</summary>
    public WishLinkService.WishLinkServiceClient WishLinks { get; }

    /// <summary>The client of the questions asked on the wishes.</summary>
    public WishQuestionService.WishQuestionServiceClient WishQuestions { get; }

    /// <summary>The client of the wishes.</summary>
    public WishService.WishServiceClient Wishes { get; }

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

    /// <summary>
    /// A destination another account noted, in a new trip of this group: the caller's or another one.
    /// </summary>
    /// <param name="group">The group of the trip.</param>
    /// <param name="isMustHave">Whether its author gave it a must-have; without any opinion otherwise.</param>
    /// <returns>The identifiers of the trip and of the wish, as the messages carry them.</returns>
    public (string TripId, string WishId) SeedWishOfSomeoneElse(string group, bool isMustHave = false)
    {
        var author = UserId.New();
        var mustHave = CoreWishOpinion.Restore(author, CoreWishOpinionLevel.MustHave, "Since childhood");
        var standing = isMustHave ? new WishStanding(CoreWishStatus.New, [mustHave], []) : WishStanding.Initial;
        return SeedWish(group, author, standing);
    }

    /// <summary>
    /// A wish the group works on, in a new trip of this group, with a question another account asked and answered.
    /// </summary>
    /// <param name="group">The group of the trip: the caller's or another one.</param>
    /// <returns>The identifiers, as the messages carry them.</returns>
    public (string TripId, string WishId, string QuestionId, string AnswerId) SeedQuestionOfSomeoneElse(string group)
    {
        var author = UserId.New();
        var answer = CoreWishAnswer.Restore(WishAnswerId.New(), author, Now, "Every day\nbut Sunday", isEdited: false);
        var question = CoreWishQuestion.Restore(
            WishQuestionId.New(), author, Now, "Open in August?", isEdited: false, isOpen: true, conclusion: null, [answer]);
        var (tripId, wishId) = SeedWish(group, author, new WishStanding(CoreWishStatus.ToWorkOn, [], [question]));
        return (tripId, wishId, Id(question.Id.Value), Id(answer.Id.Value));
    }

    public void Dispose()
    {
        _channel.Dispose();
        _factory.Dispose();
    }

    #endregion Public Methods

    #region Private Methods

    private (string TripId, string WishId) SeedWish(string group, UserId author, WishStanding standing)
    {
        var trip = CoreTrip.Restore(
            TripId.New(),
            new GroupId(Guid.Parse(group)),
            author,
            "Weekend in Ghent",
            CoreTrip.DEFAULT_AGREEMENT_THRESHOLD,
            CoreTripAmbience.Default,
            []);
        var wish = CoreWish.Restore(
            WishId.New(),
            trip.Id,
            author,
            Now,
            new CoreWishDetails("Ghent", CoreWishKind.Place),
            destinationId: null,
            WishExtras.None,
            standing);

        _trips.Add(trip);
        _wishes.Add(wish);
        return (Id(trip.Id.Value), Id(wish.Id.Value));
    }

    #endregion Private Methods
}
