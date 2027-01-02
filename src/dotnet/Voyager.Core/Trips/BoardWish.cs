namespace Voyager.Core.Trips;

/// <summary>
/// A wish as the board shows it: with what the group as a whole thinks of it.
/// </summary>
/// <param name="Wish">The wish.</param>
/// <param name="Agreement">How far the group agrees on it.</param>
/// <param name="Members">Where each member of the group stands on it, those who agree first.</param>
public sealed record BoardWish(Wish Wish, WishAgreement Agreement, IReadOnlyList<MemberAgreement> Members)
{
    #region Properties

    /// <summary>Whether the wish is ready to be selected.</summary>
    public bool IsReadyToSelect => Wish.IsReadyToSelect(Agreement);

    #endregion Properties
}
