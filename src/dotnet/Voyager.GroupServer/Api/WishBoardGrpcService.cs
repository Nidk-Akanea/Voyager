using Grpc.Core;

using Voyager.Contracts.Trips.V1;
using Voyager.Core.Trips.UseCases;
using Voyager.GroupServer.Authentication;

using CoreFileVolume = Voyager.Core.Trips.TripFileVolume;
using CoreWishStatus = Voyager.Core.Trips.WishStatus;
using WireFileVolume = Voyager.Contracts.Trips.V1.TripFileVolume;

namespace Voyager.GroupServer.Api;

/// <summary>
/// The board of the wishes of a trip (proto/voyager/trips/v1/wish_board.proto): each method runs a use case of the core,
/// which checks that the caller is a member of the group of the trip, and turns its refusal into a gRPC status.
/// </summary>
/// <param name="getWishBoard">Gives the board of a trip.</param>
/// <param name="changeWishStatus">Moves a wish to another column.</param>
/// <param name="giveWishOpinion">Gives the opinion of the caller.</param>
/// <param name="withdrawWishOpinion">Withdraws the opinion of the caller.</param>
/// <param name="accounts">The accounts the server knows, for the names of the authors and of the members who gave an
/// opinion.</param>
/// <param name="logger">Records the changes, by the identifier of the wish and its new status, never the opinion nor its
/// comment: what a member thinks is personal data.</param>
public sealed partial class WishBoardGrpcService(
    GetWishBoard getWishBoard,
    ChangeWishStatus changeWishStatus,
    GiveWishOpinion giveWishOpinion,
    WithdrawWishOpinion withdrawWishOpinion,
    DevelopmentAccounts accounts,
    ILogger<WishBoardGrpcService> logger)
    : WishBoardService.WishBoardServiceBase
{
    #region Public Methods

    /// <inheritdoc />
    public override async Task<ChangeWishStatusResponse> ChangeWishStatus(ChangeWishStatusRequest request, ServerCallContext context)
    {
        var command = new ChangeWishStatus.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.ToCore(request.Status),
            request.Confirmed);

        Refusal.ValueOrThrow(await changeWishStatus.ExecuteAsync(command, context.CancellationToken));
        LogStatusChanged(logger, command.Id.Value, command.Status);
        return new ChangeWishStatusResponse();
    }

    /// <inheritdoc />
    public override async Task<GetWishBoardResponse> GetWishBoard(GetWishBoardRequest request, ServerCallContext context)
    {
        var caller = Caller.Of(context);
        var command = new GetWishBoard.Command(caller, TripsMessages.Trip(request.TripId));
        var board = Refusal.ValueOrThrow(await getWishBoard.ExecuteAsync(command, context.CancellationToken));

        return new GetWishBoardResponse
        {
            Columns =
            {
                board.Columns.Select(column => new WishColumn
                {
                    Status = TripsMessages.ToMessage(column.Status),
                    NextStatuses = { column.NextStatuses.Select(TripsMessages.ToMessage) },
                    Wishes = { column.Wishes.Select(shown => TripsMessages.ToMessage(shown, caller, accounts.DisplayNameOf)) },
                }),
            },
            FileVolume = new WireFileVolume
            {
                UsedBytes = board.FileVolume.UsedBytes,
                MaximumBytes = CoreFileVolume.MAXIMUM_BYTES,
                IsNearlyFull = board.FileVolume.IsNearlyFull,
            },
        };
    }

    /// <inheritdoc />
    public override async Task<GiveWishOpinionResponse> GiveWishOpinion(GiveWishOpinionRequest request, ServerCallContext context)
    {
        var command = new GiveWishOpinion.Command(
            Caller.Of(context),
            TripsMessages.Wish(request.WishId),
            TripsMessages.ToCore(request.Level),
            request.Comment);

        Refusal.ValueOrThrow(await giveWishOpinion.ExecuteAsync(command, context.CancellationToken));
        LogOpinionGiven(logger, command.Id.Value);
        return new GiveWishOpinionResponse();
    }

    /// <inheritdoc />
    public override async Task<WithdrawWishOpinionResponse> WithdrawWishOpinion(
        WithdrawWishOpinionRequest request,
        ServerCallContext context)
    {
        var command = new WithdrawWishOpinion.Command(Caller.Of(context), TripsMessages.Wish(request.WishId));
        Refusal.ValueOrThrow(await withdrawWishOpinion.ExecuteAsync(command, context.CancellationToken));
        LogOpinionWithdrawn(logger, command.Id.Value);
        return new WithdrawWishOpinionResponse();
    }

    #endregion Public Methods

    #region Private Methods

    [LoggerMessage(Level = LogLevel.Information, Message = "Opinion given on wish {WishId}")]
    private static partial void LogOpinionGiven(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Opinion withdrawn from wish {WishId}")]
    private static partial void LogOpinionWithdrawn(ILogger logger, Guid wishId);

    [LoggerMessage(Level = LogLevel.Information, Message = "Status of wish {WishId} changed to {Status}")]
    private static partial void LogStatusChanged(ILogger logger, Guid wishId, CoreWishStatus status);

    #endregion Private Methods
}
