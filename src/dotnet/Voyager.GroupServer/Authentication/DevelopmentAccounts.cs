using Voyager.Core.Shared;
using Voyager.Core.Trips;

namespace Voyager.GroupServer.Authentication;

/// <summary>
/// The accounts and the groups of the server until they have their own domain (ADR-0019): the development account,
/// member of the development group, and nobody else. Without the development identity no call is signed in, so these
/// answers are only ever given in development.
/// </summary>
public sealed class DevelopmentAccounts : IGroupMembership
{
    #region Fields

    private static readonly UserId _account = new(DevelopmentIdentity.AccountId);
    private static readonly GroupId _group = new(DevelopmentIdentity.GroupId);

    #endregion Fields

    #region Public Methods

    /// <summary>The name of an account.</summary>
    /// <param name="user">The account.</param>
    /// <returns>Its name; empty for an account the server does not know.</returns>
    /// <remarks>
    /// Nobody leaves the development group. With the real accounts, the name of the author of a wish must be asked within
    /// the group of its trip: wishes.proto promises no name for a member who left it, and leaves their opinions out.
    /// </remarks>
    public string DisplayNameOf(UserId user) => user == _account ? DevelopmentIdentity.DISPLAY_NAME : string.Empty;

    /// <summary>The groups of an account.</summary>
    /// <param name="user">The account.</param>
    /// <returns>Its groups, in the order it joined them; none for an account the server does not know.</returns>
    public IReadOnlyList<GroupId> GroupsOf(UserId user) => user == _account ? [_group] : [];

    /// <inheritdoc />
    public Task<bool> IsMemberAsync(UserId user, GroupId group, CancellationToken cancellationToken) =>
        Task.FromResult(user == _account && group == _group);

    /// <inheritdoc />
    public Task<IReadOnlySet<UserId>> ListMembersAsync(GroupId group, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlySet<UserId>>(group == _group ? new HashSet<UserId> { _account } : []);

    #endregion Public Methods
}
