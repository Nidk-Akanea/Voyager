namespace Voyager.Core.Trips;

/// <summary>
/// How far the group agrees on a wish: how many of its members do, against the threshold of the trip. It informs the
/// group, which may decide all the same.
/// </summary>
/// <param name="AgreeingMembers">The members who agree (<see cref="WishOpinion.IsAgreement"/>).</param>
/// <param name="Members">All the members of the group: one without an opinion does not agree.</param>
/// <param name="Threshold">The part of the members who must agree, in percent (<see cref="Trip.AgreementThreshold"/>).</param>
public sealed record WishAgreement(int AgreeingMembers, int Members, int Threshold)
{
    #region Properties

    /// <summary>Whether enough members agree: the part of those who do is at least the threshold.</summary>
    public bool IsReached => Members > 0 && AgreeingMembers * 100 >= Threshold * Members;

    #endregion Properties
}
