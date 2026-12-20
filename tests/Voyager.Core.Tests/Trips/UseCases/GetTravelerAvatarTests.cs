using AwesomeAssertions;

using Voyager.Core.Shared;
using Voyager.Core.Tests.Support;
using Voyager.Core.Trips;
using Voyager.Core.Trips.UseCases;

namespace Voyager.Core.Tests.Trips.UseCases;

[TestClass]
public sealed class GetTravelerAvatarTests
{
    #region Fields

    private readonly TripsWorld _world = new();

    #endregion Fields

    #region Public Methods

    [TestMethod]
    public async Task ExecuteAsync_OwnTravelerInNoTrip_GivesTheAvatar()
    {
        var image = TestImages.Png(80);
        var traveler = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.Me).WithAvatar(image));

        var result = await Execute(_world.Me, traveler.Id);

        var avatar = result.ShouldSucceed();
        avatar.Format.Should().Be(AvatarFormat.Png);
        avatar.Content.ToArray().Should().Equal(image);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfTheGroupOfATripTheTravelerIsIn_GivesTheAvatar()
    {
        var image = TestImages.Jpeg(96);
        var traveler = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.Me).WithAvatar(image));
        _world.AddTripOfMyGroup(traveler.Id);

        var result = await Execute(_world.MemberB, traveler.Id);

        result.ShouldSucceed().Content.ToArray().Should().Equal(image);
    }

    [TestMethod]
    public async Task ExecuteAsync_TravelerAlsoInATripOfAGroupTheCallerIsNotIn_GivesTheAvatar()
    {
        var traveler = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.MemberC).WithAvatar(TestImages.WebP()));
        _world.AddTrip(new TripBuilder().WithGroup(_world.OtherGroup).WithCreator(_world.MemberC).WithTravelers(traveler.Id));
        _world.AddTripOfMyGroup(traveler.Id);

        var result = await Execute(_world.MemberB, traveler.Id);

        result.ShouldSucceed().Format.Should().Be(AvatarFormat.WebP);
    }

    [TestMethod]
    public async Task ExecuteAsync_MemberOfAnotherGroup_ReceivesTravelerNotFound()
    {
        var traveler = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.Me).WithAvatar(TestImages.Png()));
        _world.AddTripOfMyGroup(traveler.Id);

        var result = await Execute(_world.MemberC, traveler.Id);

        result.ShouldFailWith(TripsErrors.TravelerNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_TravelerOfAnotherUserInNoTrip_ReceivesTravelerNotFound()
    {
        var theirs = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.MemberB).WithAvatar(TestImages.Png()));

        var result = await Execute(_world.Me, theirs.Id);

        result.ShouldFailWith(TripsErrors.TravelerNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_TravelerOnlyInATripOfAGroupTheCallerLeft_ReceivesTravelerNotFound()
    {
        var traveler = _world.AddTraveler(new TravelerBuilder().WithOwner(_world.MemberC).WithAvatar(TestImages.Png()));
        var former = GroupId.New();
        _world.Groups.Add(_world.Me, former);
        _world.Groups.Add(_world.MemberC, former);
        _world.AddTrip(new TripBuilder().WithGroup(former).WithCreator(_world.MemberC).WithTravelers(traveler.Id));
        _world.Groups.Remove(_world.Me, former);

        var result = await Execute(_world.Me, traveler.Id);

        result.ShouldFailWith(TripsErrors.TravelerNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_UnknownTraveler_ReceivesTravelerNotFound()
    {
        var result = await Execute(_world.Me, TravelerId.New());

        result.ShouldFailWith(TripsErrors.TravelerNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_OwnTravelerWithoutAvatar_ReceivesAvatarNotFound()
    {
        var traveler = _world.AddTravelerOf(_world.Me);

        var result = await Execute(_world.Me, traveler.Id);

        result.ShouldFailWith(TripsErrors.AvatarNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_VisibleTravelerOfAnotherMemberWithoutAvatar_ReceivesAvatarNotFound()
    {
        var traveler = _world.AddTravelerOf(_world.Me);
        _world.AddTripOfMyGroup(traveler.Id);

        var result = await Execute(_world.MemberB, traveler.Id);

        result.ShouldFailWith(TripsErrors.AvatarNotFound);
    }

    [TestMethod]
    public async Task ExecuteAsync_HiddenTravelerWithoutAvatar_ReceivesTravelerNotFound()
    {
        var traveler = _world.AddTravelerOf(_world.Me);
        _world.AddTripOfMyGroup(traveler.Id);

        var result = await Execute(_world.MemberC, traveler.Id);

        result.ShouldFailWith(TripsErrors.TravelerNotFound);
    }

    #endregion Public Methods

    #region Private Methods

    private Task<Result<Avatar>> Execute(UserId caller, TravelerId traveler) =>
        new GetTravelerAvatar(_world.Travelers, _world.Trips, _world.Groups)
            .ExecuteAsync(new GetTravelerAvatar.Command(caller, traveler), CancellationToken.None);

    #endregion Private Methods
}
