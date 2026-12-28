// What the maps say when a call fails: the reason the server gave (maps.proto lists them), or that it does not answer.
import { describeServerProblem, refusalReason } from '@voyager/grpc-client';

const REASON_MESSAGES: ReadonlyMap<string, string> = new Map([
  ['MAPS_NOT_CONFIGURED', 'maps-refused-not-configured'],
  ['MAP_VOLUME_USED_UP', 'maps-refused-volume-used-up'],
  ['MAP_PROVIDER_UNAVAILABLE', 'maps-refused-provider-unavailable'],
  ['SEARCH_REQUIRED', 'maps-refused-search-required'],
  ['SEARCH_TOO_LONG', 'maps-refused-search-too-long'],
]);

/** The message that says why a map or a search failed. */
export function mapFailureMessageId(error: unknown): string {
  const message = REASON_MESSAGES.get(refusalReason(error) ?? '');
  return message ?? (describeServerProblem(error) === 'unreachable' ? 'maps-server-unreachable' : 'maps-failed');
}
