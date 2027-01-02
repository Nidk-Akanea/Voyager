using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// Where a member of the group stands on a wish.
/// </summary>
/// <param name="MemberId">The member.</param>
/// <param name="Agrees">
/// Whether they agree (<see cref="WishOpinion.IsAgreement"/>): false for another opinion, and without any.
/// </param>
public sealed record MemberAgreement(UserId MemberId, bool Agrees);
