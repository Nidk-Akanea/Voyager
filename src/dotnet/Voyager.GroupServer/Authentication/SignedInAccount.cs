namespace Voyager.GroupServer.Authentication;

/// <summary>
/// How a signed-in call carries its account, whatever signed it in: the development identity today, the real sign-in
/// later (ADR-0019).
/// </summary>
public static class SignedInAccount
{
    #region Fields

    /// <summary>The claim that carries the account of the caller: the OpenID Connect subject, a UUID.</summary>
    public const string SUBJECT_CLAIM = "sub";

    #endregion Fields
}
