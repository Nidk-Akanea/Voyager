import { describe, expect, it } from 'vitest';

import { Code, ConnectError } from '@voyager/grpc-client';

import {
  failureMessageId,
  isRejectionNotConfirmed,
  isSelectionNotConfirmed,
  isTooManyMustHaves,
  isTripNotFound,
} from './failures';
import { refusal } from './testing/fakeTripsServer';

describe('failureMessageId', () => {
  it('reads the reason the server gave', () => {
    expect(failureMessageId(refusal(Code.InvalidArgument, 'NICKNAME_TOO_LONG'))).toBe(
      'trips-refused-nickname-too-long',
    );
  });

  it('reads the reasons of the wishes', () => {
    expect(failureMessageId(refusal(Code.FailedPrecondition, 'NOT_A_DESTINATION'))).toBe(
      'wishes-refused-not-a-destination',
    );
  });

  it('takes a request too large for the server for an avatar too large', () => {
    expect(failureMessageId(new ConnectError('too large', Code.ResourceExhausted))).toBe(
      'trips-refused-avatar-too-large',
    );
  });

  it('says that the server does not answer', () => {
    expect(failureMessageId(new ConnectError('down', Code.Unavailable))).toBe('trips-server-unreachable');
  });

  it('says that the request failed for a reason it does not know', () => {
    expect(failureMessageId(refusal(Code.InvalidArgument, 'SOMETHING_NEW'))).toBe('trips-failed');
    expect(failureMessageId(new Error('boom'))).toBe('trips-failed');
  });

  it('ignores a reason of another domain', () => {
    const error = new ConnectError('refused', Code.InvalidArgument);
    error.details.push({ type: 'google.rpc.ErrorInfo', value: new Uint8Array([0x0a, 1, 0x41, 0x12, 1, 0x42]) });

    expect(failureMessageId(error)).toBe('trips-failed');
  });

  it('ignores details it cannot read', () => {
    const error = new ConnectError('refused', Code.InvalidArgument);
    error.details.push({ type: 'google.rpc.ErrorInfo', value: new Uint8Array([0x0a, 0x7f]) });

    expect(failureMessageId(error)).toBe('trips-failed');
  });
});

describe('a change another member made meanwhile', () => {
  it.each(['TEXT_CHANGED', 'NOTE_CHANGED', 'LINK_CHANGED', 'ATTACHMENT_NAME_CHANGED'])('is told (%s)', (reason) => {
    expect(failureMessageId(refusal(Code.Aborted, reason))).toBe('wishes-refused-changed-meanwhile');
  });
});

describe('isTripNotFound', () => {
  it('recognizes a trip that no longer exists', () => {
    expect(isTripNotFound(refusal(Code.NotFound, 'TRIP_NOT_FOUND'))).toBe(true);
    expect(isTripNotFound(refusal(Code.NotFound, 'TRAVELER_NOT_FOUND'))).toBe(false);
  });
});

describe('the refusals of the board', () => {
  it('are told apart', () => {
    const notConfirmed = refusal(Code.FailedPrecondition, 'REJECTION_NOT_CONFIRMED');
    const notSelected = refusal(Code.FailedPrecondition, 'SELECTION_NOT_CONFIRMED');
    const tooMany = refusal(Code.FailedPrecondition, 'TOO_MANY_MUST_HAVES');

    expect([isRejectionNotConfirmed(notConfirmed), isRejectionNotConfirmed(tooMany)]).toEqual([true, false]);
    expect([isSelectionNotConfirmed(notSelected), isSelectionNotConfirmed(notConfirmed)]).toEqual([true, false]);
    expect([isTooManyMustHaves(tooMany), isTooManyMustHaves(notConfirmed)]).toEqual([true, false]);
  });
});
