using Voyager.Core.Shared;

namespace Voyager.Core.Trips;

/// <summary>
/// The expected failures of the trips, the travelers and the wishes, with the stable codes the interface translates.
/// </summary>
public static class TripsErrors
{
    #region Fields

    /// <summary>The field of the identifier of a traveler, a trip, a wish, a question, an answer or a link.</summary>
    public const string ID_FIELD = "id";

    /// <summary>The field of the threshold of agreement of a trip.</summary>
    public const string AGREEMENT_THRESHOLD_FIELD = "agreement-threshold";

    /// <summary>The field of the image behind a trip.</summary>
    public const string BACKDROP_FIELD = "backdrop";

    /// <summary>The field of how visible the image behind a trip is.</summary>
    public const string BACKDROP_PRESENCE_FIELD = "backdrop-presence";

    /// <summary>The field of the name of a traveler or of a trip.</summary>
    public const string NAME_FIELD = "name";

    /// <summary>The field of the nickname of a traveler.</summary>
    public const string NICKNAME_FIELD = "nickname";

    /// <summary>The field of the description of a traveler.</summary>
    public const string DESCRIPTION_FIELD = "description";

    /// <summary>The field of the date of birth of a traveler.</summary>
    public const string BIRTH_DATE_FIELD = "birth-date";

    /// <summary>The field of the avatar of a traveler.</summary>
    public const string AVATAR_FIELD = "avatar";

    /// <summary>The field of the text of a wish.</summary>
    public const string TEXT_FIELD = "text";

    /// <summary>The field of the note of a wish.</summary>
    public const string NOTE_FIELD = "note";

    /// <summary>The field of the type of a wish.</summary>
    public const string KIND_FIELD = "kind";

    /// <summary>The field of the status of a wish.</summary>
    public const string STATUS_FIELD = "status";

    /// <summary>The field of what a member thinks of a wish.</summary>
    public const string OPINION_FIELD = "opinion";

    /// <summary>The field of the comment of an opinion.</summary>
    public const string COMMENT_FIELD = "comment";

    /// <summary>The field of the text of a question asked on a wish.</summary>
    public const string QUESTION_FIELD = "question";

    /// <summary>The field of the text of an answer to a question.</summary>
    public const string ANSWER_FIELD = "answer";

    /// <summary>The field of what the group keeps of a question it closes.</summary>
    public const string CONCLUSION_FIELD = "conclusion";

    /// <summary>The field of the address of a link.</summary>
    public const string ADDRESS_FIELD = "address";

    /// <summary>The field of the name of a link.</summary>
    public const string LINK_NAME_FIELD = "link-name";

    /// <summary>The field of the image to look at.</summary>
    public const string IMAGE_FIELD = "image";

    /// <summary>The field of the small version of an image.</summary>
    public const string THUMBNAIL_FIELD = "thumbnail";

    /// <summary>The field of the caption of an image.</summary>
    public const string CAPTION_FIELD = "caption";

    /// <summary>The field of the version of an image that is asked for.</summary>
    public const string SIZE_FIELD = "size";

    /// <summary>The field of the content of a file attached to a wish.</summary>
    public const string ATTACHMENT_FIELD = "attachment";

    /// <summary>The field of the name of a file attached to a wish.</summary>
    public const string ATTACHMENT_NAME_FIELD = "attachment-name";

    /// <summary>The field of the coordinates of the position of a wish.</summary>
    public const string COORDINATES_FIELD = "coordinates";

    /// <summary>The field of the place a wish is moved to in its list.</summary>
    public const string POSITION_FIELD = "position";

    /// <summary>The field of the period of a wish.</summary>
    public const string PERIOD_FIELD = "period";

    /// <summary>The field of the year of the period of a wish.</summary>
    public const string YEAR_FIELD = "year";

    /// <summary>The field of the duration of a wish.</summary>
    public const string DURATION_FIELD = "duration";

    /// <summary>The field of the number of days of the duration of a wish.</summary>
    public const string DAYS_FIELD = "days";

    /// <summary>The text is empty, or only made of spaces and characters that are cleaned away.</summary>
    public const string REQUIRED = "required";

    /// <summary>The text has more characters than allowed.</summary>
    public const string TOO_LONG = "too-long";

    /// <summary>
    /// The file is not an image: a PNG, a JPEG or a WebP one for an avatar, one still WebP one for the image of a wish.
    /// </summary>
    public const string NOT_AN_IMAGE = "not-an-image";

    /// <summary>The file is not a PDF, whatever its name says.</summary>
    public const string NOT_A_PDF = "not-a-pdf";

    /// <summary>The file weighs more than allowed.</summary>
    public const string TOO_LARGE = "too-large";

    /// <summary>
    /// The date of birth is more than one day after the day the server is in (UTC): the day of margin lets a user whose
    /// time zone is ahead of UTC type their own today.
    /// </summary>
    public const string IN_THE_FUTURE = "in-the-future";

    /// <summary>The number, or a side of the image, is under the lowest allowed, or over the highest.</summary>
    public const string OUT_OF_RANGE = "out-of-range";

    /// <summary>
    /// The value cannot be read: an identifier to create that is not a UUID, a date that is not a full, existing one, a
    /// type or a status of wish or an opinion that does not exist, a place in a list before the first, an address that is not
    /// the full one of a web page, coordinates that are not a pair of numbers, a period or a duration that says nothing,
    /// says too much or does not exist, a note with a block of a kind that does not exist, an image that is not in the
    /// collection.
    /// </summary>
    public const string MALFORMED = "malformed";

    /// <summary>The address of a link holds a user name or a password, which the whole group would see.</summary>
    public const string HAS_CREDENTIALS = "has-credentials";

    /// <summary>
    /// The image holds more than what is needed to draw it, such as where and when the photo was taken, which the whole
    /// group could read.
    /// </summary>
    public const string HAS_HIDDEN_DATA = "has-hidden-data";

    /// <summary>The answer is not there: its author may have deleted it.</summary>
    public static readonly Error AnswerNotFound = new(ErrorKind.NotFound, "answer-not-found");

    /// <summary>Another member changed the name of the attached file since the caller read it: nothing was written.</summary>
    public static readonly Error AttachmentNameChanged = new(ErrorKind.Outdated, "attachment-name-changed");

    /// <summary>The attached file is not there: another member may have removed it.</summary>
    public static readonly Error AttachmentNotFound = new(ErrorKind.NotFound, "attachment-not-found");

    /// <summary>The traveler has no avatar.</summary>
    public static readonly Error AvatarNotFound = new(ErrorKind.NotFound, "avatar-not-found");

    /// <summary>The wish is a place, or is not classed yet: neither is attached to a destination.</summary>
    public static readonly Error CannotBeAttached = new(ErrorKind.RuleBroken, "cannot-be-attached");

    /// <summary>The type of the wish has no position (<see cref="Wish.CanHavePosition"/>): it may just have changed.</summary>
    public static readonly Error CannotHavePosition = new(ErrorKind.RuleBroken, "cannot-have-position");

    /// <summary>
    /// The type of the wish has no period nor duration (<see cref="Wish.CanHaveTiming"/>): it may just have changed.
    /// </summary>
    public static readonly Error CannotHaveTiming = new(ErrorKind.RuleBroken, "cannot-have-timing");

    /// <summary>Another member changed the caption of the image since the caller read it: nothing was written.</summary>
    public static readonly Error CaptionChanged = new(ErrorKind.Outdated, "caption-changed");

    /// <summary>
    /// The destination to attach a wish to does not exist, or is not in the trip of the wish: it may have been deleted.
    /// </summary>
    public static readonly Error DestinationNotFound = new(ErrorKind.NotFound, "destination-not-found");

    /// <summary>Another member changed the duration since the caller read it: nothing was written.</summary>
    public static readonly Error DurationChanged = new(ErrorKind.Outdated, "duration-changed");

    /// <summary>The identifier is already used by something else than what the caller sends again.</summary>
    public static readonly Error IdAlreadyUsed = new(ErrorKind.Conflict, "id-already-used");

    /// <summary>The image is not there: another member may have removed it.</summary>
    public static readonly Error ImageNotFound = new(ErrorKind.NotFound, "image-not-found");

    /// <summary>Another member changed the type of the wish since the caller read it: nothing was written.</summary>
    public static readonly Error KindChanged = new(ErrorKind.Outdated, "kind-changed");

    /// <summary>Another member changed the address or the name of the link since the caller read it: nothing was written.</summary>
    public static readonly Error LinkChanged = new(ErrorKind.Outdated, "link-changed");

    /// <summary>The link is not there: another member may have removed it.</summary>
    public static readonly Error LinkNotFound = new(ErrorKind.NotFound, "link-not-found");

    /// <summary>The files of the trip already weigh about as much as allowed (<see cref="TripFileVolume"/>).</summary>
    public static readonly Error NoRoomLeft = new(ErrorKind.RuleBroken, "no-room-left");

    /// <summary>The wish to attach another to is not a place: only a place holds wishes.</summary>
    public static readonly Error NotADestination = new(ErrorKind.RuleBroken, "not-a-destination");

    /// <summary>
    /// Another member changed the note since the caller read it (<see cref="WishNote.Change"/>): nothing was written.
    /// </summary>
    public static readonly Error NoteChanged = new(ErrorKind.Outdated, "note-changed");

    /// <summary>The caller is not a member of the group.</summary>
    public static readonly Error NotAMember = new(ErrorKind.NotAllowed, "not-a-member");

    /// <summary>
    /// The questions of a wish only change while the group works on it (<see cref="WishStatus.ToWorkOn"/>): it is new, or
    /// already decided.
    /// </summary>
    public static readonly Error NotBeingWorkedOn = new(ErrorKind.RuleBroken, "not-being-worked-on");

    /// <summary>Only the author of a question or of an answer changes it or deletes it.</summary>
    public static readonly Error NotTheAuthor = new(ErrorKind.NotAllowed, "not-the-author");

    /// <summary>Only the creator of a trip may do this to it.</summary>
    public static readonly Error NotTheCreator = new(ErrorKind.NotAllowed, "not-the-creator");

    /// <summary>Another member changed the period since the caller read it: nothing was written.</summary>
    public static readonly Error PeriodChanged = new(ErrorKind.Outdated, "period-changed");

    /// <summary>The picture is not one of the trip: another member may have removed it.</summary>
    public static readonly Error PictureNotFound = new(ErrorKind.NotFound, "picture-not-found");

    /// <summary>Another member changed the position since the caller read it: nothing was written.</summary>
    public static readonly Error PositionChanged = new(ErrorKind.Outdated, "position-changed");

    /// <summary>The user already has a profile.</summary>
    public static readonly Error ProfileAlreadyExists = new(ErrorKind.Conflict, "profile-already-exists");

    /// <summary>The profile of a user is never deleted on its own.</summary>
    public static readonly Error ProfileCannotBeDeleted = new(ErrorKind.NotAllowed, "profile-cannot-be-deleted");

    /// <summary>The question has answers: it is closed, not deleted.</summary>
    public static readonly Error QuestionAnswered = new(ErrorKind.RuleBroken, "question-answered");

    /// <summary>The question is closed: another member may just have done it. It changes again once reopened.</summary>
    public static readonly Error QuestionClosed = new(ErrorKind.RuleBroken, "question-closed");

    /// <summary>The question is not there: its author may have deleted it.</summary>
    public static readonly Error QuestionNotFound = new(ErrorKind.NotFound, "question-not-found");

    /// <summary>
    /// A member cannot do without the wish, or enough members agree with it: rejecting it must be confirmed, once the
    /// caller was told for whom, or how many.
    /// </summary>
    public static readonly Error RejectionNotConfirmed = new(ErrorKind.RuleBroken, "rejection-not-confirmed");

    /// <summary>
    /// The wish is not ready to be selected (<see cref="Wish.IsReadyToSelect"/>): selecting it must be confirmed, once
    /// the caller was told what is missing.
    /// </summary>
    public static readonly Error SelectionNotConfirmed = new(ErrorKind.RuleBroken, "selection-not-confirmed");

    /// <summary>
    /// The wish cannot take this status from the one it has (<see cref="WishStanding.CanBecome"/>): it is worked on before
    /// it is selected or rejected, or another member moved it.
    /// </summary>
    public static readonly Error StatusChangeNotAllowed = new(ErrorKind.RuleBroken, "status-change-not-allowed");

    /// <summary>Another member changed the text of the wish since the caller read it: nothing was written.</summary>
    public static readonly Error TextChanged = new(ErrorKind.Outdated, "text-changed");

    /// <summary>
    /// The wish already has as many attached files as allowed (<see cref="WishAttachments.MAXIMUM_COUNT"/>).
    /// </summary>
    public static readonly Error TooManyAttachments = new(ErrorKind.RuleBroken, "too-many-attachments");

    /// <summary>The wish already has as many images as allowed (<see cref="WishImages.MAXIMUM_COUNT"/>).</summary>
    public static readonly Error TooManyImages = new(ErrorKind.RuleBroken, "too-many-images");

    /// <summary>The wish already has as many links as allowed (<see cref="WishLinks.MAXIMUM_COUNT"/>).</summary>
    public static readonly Error TooManyLinks = new(ErrorKind.RuleBroken, "too-many-links");

    /// <summary>
    /// The caller already has as many must-have wishes in the trip as allowed (<see cref="WishBoard.MAXIMUM_MUST_HAVES"/>).
    /// </summary>
    public static readonly Error TooManyMustHaves = new(ErrorKind.RuleBroken, "too-many-must-haves");

    /// <summary>The trip already has as many pictures as allowed (<see cref="TripPictures.MAXIMUM_COUNT"/>).</summary>
    public static readonly Error TooManyPictures = new(ErrorKind.RuleBroken, "too-many-pictures");

    /// <summary>
    /// The traveler does not exist, or the caller may not do this to it: only its owner changes it, and only its owner
    /// and the members of the groups of its trips see it.
    /// </summary>
    public static readonly Error TravelerNotFound = new(ErrorKind.NotFound, "traveler-not-found");

    /// <summary>The trip does not exist, or belongs to a group the caller is not in.</summary>
    public static readonly Error TripNotFound = new(ErrorKind.NotFound, "trip-not-found");

    /// <summary>The wish does not exist, or belongs to a trip of a group the caller is not in.</summary>
    public static readonly Error WishNotFound = new(ErrorKind.NotFound, "wish-not-found");

    #endregion Fields

    #region Public Methods

    /// <summary>An invalid field.</summary>
    /// <param name="field">The field, one of the <c>_FIELD</c> constants.</param>
    /// <param name="reason">Why, one of <see cref="REQUIRED"/>, <see cref="TOO_LONG"/>, <see cref="NOT_AN_IMAGE"/>,
    /// <see cref="TOO_LARGE"/>, <see cref="IN_THE_FUTURE"/>, <see cref="OUT_OF_RANGE"/>, <see cref="MALFORMED"/>,
    /// <see cref="HAS_CREDENTIALS"/> and <see cref="HAS_HIDDEN_DATA"/>.</param>
    /// <returns>The error, whose code is the field and the reason, such as <c>name-required</c>.</returns>
    public static Error Invalid(string field, string reason) => new(ErrorKind.Invalid, $"{field}-{reason}", field);

    #endregion Public Methods
}
