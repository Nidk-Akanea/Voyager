// Changes what a member read, as the group server does (ReadValue.cs): what another member changed meanwhile is never
// overwritten without a word.
import { Code } from '@voyager/grpc-client';

import { refusal } from './refusal';

/**
 * Gives what to keep of a value.
 * @param read What the member read; undefined when they do not say: the last change wins.
 */
export function merge<T>(present: T, wanted: T, read: T | undefined, reason: string): T {
  return mergeMessages(present, wanted, read === undefined ? undefined : { value: read }, reason);
}

/** As `merge`, for what there may be none of. */
export function mergeMessages<T>(present: T, wanted: T, read: { readonly value: T } | undefined, reason: string): T {
  if (read === undefined || isSame(wanted, present) || isSame(read.value, present)) {
    return wanted;
  }
  if (isSame(wanted, read.value)) {
    return present;
  }
  throw refusal(Code.Aborted, reason);
}

/** Refuses to remove a value another member changed since it was read. */
export function checkRead<T>(present: T, read: T | undefined, reason: string): void {
  if (read !== undefined && !isSame(present, read)) {
    throw refusal(Code.Aborted, reason);
  }
}

function isSame(one: unknown, other: unknown): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}
