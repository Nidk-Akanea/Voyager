// What the screens of the trips say when a call fails: the reason the server gave (trips.proto, wishes.proto,
// wish_board.proto, wish_questions.proto, wish_links.proto, wish_images.proto, wish_attachments.proto and
// trip_pictures.proto list them), or that the server does not answer.
import { Code, ConnectError, describeServerProblem, refusalReason } from '@voyager/grpc-client';

import { ImageRefusedError, type ImageRefusal } from './prepareImage';

/** The message of each reason of these contracts the user can do something about. */
const REASON_MESSAGES: ReadonlyMap<string, string> = new Map([
  ['NAME_REQUIRED', 'trips-refused-name-required'],
  ['NAME_TOO_LONG', 'trips-refused-name-too-long'],
  ['NICKNAME_TOO_LONG', 'trips-refused-nickname-too-long'],
  ['DESCRIPTION_TOO_LONG', 'trips-refused-description-too-long'],
  ['BIRTH_DATE_IN_THE_FUTURE', 'trips-refused-birth-date-in-the-future'],
  ['BIRTH_DATE_MALFORMED', 'trips-refused-birth-date-malformed'],
  ['AVATAR_NOT_AN_IMAGE', 'trips-refused-avatar-not-an-image'],
  ['AVATAR_TOO_LARGE', 'trips-refused-avatar-too-large'],
  ['TRIP_NOT_FOUND', 'trips-refused-trip-not-found'],
  ['TRAVELER_NOT_FOUND', 'trips-refused-traveler-not-found'],
  ['NOT_A_MEMBER', 'trips-refused-not-a-member'],
  ['NOT_THE_CREATOR', 'trips-refused-not-the-creator'],
  ['PROFILE_CANNOT_BE_DELETED', 'trips-refused-profile-cannot-be-deleted'],
  ['AGREEMENT_THRESHOLD_OUT_OF_RANGE', 'trips-refused-agreement-threshold-out-of-range'],
  ['BACKDROP_MALFORMED', 'trips-refused-backdrop-malformed'],
  ['BACKDROP_PRESENCE_OUT_OF_RANGE', 'trips-refused-backdrop-presence-out-of-range'],
  ['ID_ALREADY_USED', 'trips-refused-id-already-used'],
  ['PROFILE_ALREADY_EXISTS', 'trips-refused-profile-already-exists'],
  ['TEXT_REQUIRED', 'wishes-refused-text-required'],
  ['TEXT_TOO_LONG', 'wishes-refused-text-too-long'],
  ['NOTE_TOO_LONG', 'wishes-refused-note-too-long'],
  ['TEXT_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['KIND_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['NOTE_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['POSITION_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['PERIOD_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['DURATION_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['LINK_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['CAPTION_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['ATTACHMENT_NAME_CHANGED', 'wishes-refused-changed-meanwhile'],
  ['NOT_A_DESTINATION', 'wishes-refused-not-a-destination'],
  ['CANNOT_BE_ATTACHED', 'wishes-refused-cannot-be-attached'],
  ['WISH_NOT_FOUND', 'wishes-refused-wish-not-found'],
  ['DESTINATION_NOT_FOUND', 'wishes-refused-destination-not-found'],
  ['STATUS_CHANGE_NOT_ALLOWED', 'wishes-refused-status-change-not-allowed'],
  ['OPINION_MALFORMED', 'wishes-refused-opinion-malformed'],
  ['COMMENT_REQUIRED', 'wishes-refused-comment-required'],
  ['COMMENT_TOO_LONG', 'wishes-refused-comment-too-long'],
  ['TOO_MANY_MUST_HAVES', 'wishes-refused-too-many-must-haves'],
  ['QUESTION_REQUIRED', 'wishes-refused-question-required'],
  ['QUESTION_TOO_LONG', 'wishes-refused-question-too-long'],
  ['ANSWER_REQUIRED', 'wishes-refused-answer-required'],
  ['ANSWER_TOO_LONG', 'wishes-refused-answer-too-long'],
  ['CONCLUSION_REQUIRED', 'wishes-refused-conclusion-required'],
  ['CONCLUSION_TOO_LONG', 'wishes-refused-conclusion-too-long'],
  ['NOT_BEING_WORKED_ON', 'wishes-refused-not-being-worked-on'],
  ['QUESTION_CLOSED', 'wishes-refused-question-closed'],
  ['QUESTION_ANSWERED', 'wishes-refused-question-answered'],
  ['NOT_THE_AUTHOR', 'wishes-refused-not-the-author'],
  ['QUESTION_NOT_FOUND', 'wishes-refused-question-not-found'],
  ['ANSWER_NOT_FOUND', 'wishes-refused-answer-not-found'],
  ['COORDINATES_REQUIRED', 'wishes-refused-coordinates-required'],
  ['COORDINATES_TOO_LONG', 'wishes-refused-coordinates-malformed'],
  ['COORDINATES_MALFORMED', 'wishes-refused-coordinates-malformed'],
  ['COORDINATES_OUT_OF_RANGE', 'wishes-refused-coordinates-out-of-range'],
  ['CANNOT_HAVE_POSITION', 'wishes-refused-cannot-have-position'],
  ['YEAR_OUT_OF_RANGE', 'wishes-refused-year-out-of-range'],
  ['DAYS_OUT_OF_RANGE', 'wishes-refused-days-out-of-range'],
  ['CANNOT_HAVE_TIMING', 'wishes-refused-cannot-have-timing'],
  ['ADDRESS_REQUIRED', 'wishes-refused-address-required'],
  ['ADDRESS_TOO_LONG', 'wishes-refused-address-too-long'],
  ['ADDRESS_MALFORMED', 'wishes-refused-address-malformed'],
  ['ADDRESS_HAS_CREDENTIALS', 'wishes-refused-address-has-credentials'],
  ['LINK_NAME_TOO_LONG', 'wishes-refused-link-name-too-long'],
  ['TOO_MANY_LINKS', 'wishes-refused-too-many-links'],
  ['LINK_NOT_FOUND', 'wishes-refused-link-not-found'],
  ['CAPTION_TOO_LONG', 'wishes-refused-caption-too-long'],
  ['TOO_MANY_IMAGES', 'wishes-refused-too-many-images'],
  ['NO_ROOM_LEFT', 'wishes-refused-no-room-left'],
  ['IMAGE_NOT_FOUND', 'wishes-refused-image-not-found'],
  ['ATTACHMENT_NOT_A_PDF', 'wishes-refused-attachment-not-a-pdf'],
  ['ATTACHMENT_TOO_LARGE', 'wishes-refused-attachment-too-large'],
  ['ATTACHMENT_NAME_REQUIRED', 'wishes-refused-attachment-name-required'],
  ['ATTACHMENT_NAME_TOO_LONG', 'wishes-refused-attachment-name-too-long'],
  ['TOO_MANY_ATTACHMENTS', 'wishes-refused-too-many-attachments'],
  ['ATTACHMENT_NOT_FOUND', 'wishes-refused-attachment-not-found'],
  ['TOO_MANY_PICTURES', 'trips-refused-too-many-pictures'],
  ['PICTURE_NOT_FOUND', 'trips-refused-picture-not-found'],
]);

/** The message of each reason the app has to refuse an image, before it is sent. */
const IMAGE_REFUSALS: Readonly<Record<ImageRefusal, string>> = {
  'too-heavy': 'wishes-image-refused-too-heavy',
  heic: 'wishes-image-refused-heic',
  'not-accepted': 'wishes-image-refused-not-accepted',
  unreadable: 'wishes-image-refused-unreadable',
};

/** A file the user chose that can no longer be read on their computer: they moved it, or changed it. */
export class FileNotReadableError extends Error {
  constructor() {
    super('The file can no longer be read.');
    this.name = 'FileNotReadableError';
  }
}

/** The message that says why a call about trips, travelers or wishes failed. */
export function failureMessageId(error: unknown): string {
  if (error instanceof FileNotReadableError) {
    return 'wishes-refused-file-not-readable';
  }
  if (error instanceof ImageRefusedError) {
    return IMAGE_REFUSALS[error.refusal];
  }
  const reason = refusalReason(error);
  const message = reason === undefined ? undefined : REASON_MESSAGES.get(reason);
  if (message !== undefined) {
    return message;
  }
  // A request over the size the server reads: only an avatar can make one (trips.proto), since the app reduces the
  // images of the wishes, and weighs their attached files first (readPdf.ts).
  if (ConnectError.from(error).code === Code.ResourceExhausted) {
    return 'trips-refused-avatar-too-large';
  }
  return describeServerProblem(error) === 'unreachable' ? 'trips-server-unreachable' : 'trips-failed';
}

/**
 * Whether the server said that the identifier of a creation is already taken by something else: the first sending was
 * done after all (its answer was lost), and the user changed the form since. The form then takes a new identifier.
 */
export function isIdAlreadyUsed(error: unknown): boolean {
  return refusalReason(error) === 'ID_ALREADY_USED';
}

/** Whether trying the same call again may work: neither the server nor the app refused what it asks. */
export function canRetry(error: unknown): boolean {
  return refusalReason(error) === undefined && !(error instanceof ImageRefusedError);
}

/** Whether the server said that the trip asked for does not exist, or no longer does. */
export function isTripNotFound(error: unknown): boolean {
  return refusalReason(error) === 'TRIP_NOT_FOUND';
}

/** Whether the server asks to confirm the selection of a wish that is not ready. */
export function isSelectionNotConfirmed(error: unknown): boolean {
  return refusalReason(error) === 'SELECTION_NOT_CONFIRMED';
}

/** Whether the server asks to confirm the rejection of a wish some members cannot do without, or enough agree with. */
export function isRejectionNotConfirmed(error: unknown): boolean {
  return refusalReason(error) === 'REJECTION_NOT_CONFIRMED';
}

/** Whether the wish cannot go to that column from the one it is in now: another member moved it. */
export function isStatusChangeNotAllowed(error: unknown): boolean {
  return refusalReason(error) === 'STATUS_CHANGE_NOT_ALLOWED';
}

/** Whether the server refused a must-have because the user already has three in the trip. */
export function isTooManyMustHaves(error: unknown): boolean {
  return refusalReason(error) === 'TOO_MANY_MUST_HAVES';
}

/** Whether the image is not there, or no longer is. */
export function isImageNotFound(error: unknown): boolean {
  return refusalReason(error) === 'IMAGE_NOT_FOUND';
}

/** Whether the picture is not one of the trip, or no longer is. */
export function isPictureNotFound(error: unknown): boolean {
  return refusalReason(error) === 'PICTURE_NOT_FOUND';
}

/** Whether the wish has as many images, or attached files, as it can. */
export function isTooManyFiles(error: unknown): boolean {
  const reason = refusalReason(error);
  return reason === 'TOO_MANY_IMAGES' || reason === 'TOO_MANY_ATTACHMENTS';
}

/** Whether the wish does not exist, or no longer does. */
export function isWishNotFound(error: unknown): boolean {
  return refusalReason(error) === 'WISH_NOT_FOUND';
}

/** Whether what the call is about is not there, or no longer is. */
export function isNotFound(error: unknown): boolean {
  return ConnectError.from(error).code === Code.NotFound;
}
