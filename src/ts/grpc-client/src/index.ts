// Typed clients for the Voyager services, generated from proto/ (docs/conventions/grpc.md).
import type { Client } from '@connectrpc/connect';

import type { AccountService } from './gen/voyager/accounts/v1/accounts_pb.js';
import type { DiagnosticsService } from './gen/voyager/diagnostics/v1/diagnostics_pb.js';
import type { MapService } from './gen/voyager/maps/v1/maps_pb.js';
import type { PluginHostService } from './gen/voyager/pluginhost/v1/pluginhost_pb.js';
import type { TravelerService, TripService } from './gen/voyager/trips/v1/trips_pb.js';
import type { WishBoardService } from './gen/voyager/trips/v1/wish_board_pb.js';
import type { WishImageService } from './gen/voyager/trips/v1/wish_images_pb.js';
import type { WishLinkService } from './gen/voyager/trips/v1/wish_links_pb.js';
import type { WishQuestionService } from './gen/voyager/trips/v1/wish_questions_pb.js';
import type { WishService } from './gen/voyager/trips/v1/wishes_pb.js';

export * from './gen/voyager/accounts/v1/accounts_pb.js';
export * from './gen/voyager/diagnostics/v1/diagnostics_pb.js';
export * from './gen/voyager/maps/v1/maps_pb.js';
export * from './gen/voyager/pluginhost/v1/pluginhost_pb.js';
export * from './gen/voyager/trips/v1/formatted_text_pb.js';
export * from './gen/voyager/trips/v1/trips_pb.js';
export * from './gen/voyager/trips/v1/wish_board_pb.js';
export * from './gen/voyager/trips/v1/wish_images_pb.js';
export * from './gen/voyager/trips/v1/wish_links_pb.js';
export * from './gen/voyager/trips/v1/wish_questions_pb.js';
export * from './gen/voyager/trips/v1/wishes_pb.js';
// google.type.Date under another name: `Date` would hide the global one wherever it is imported.
export { type Date as CalendarDate, DateSchema as CalendarDateSchema } from './gen/google/type/date_pb.js';
export * from './servers.js';
// The errors of a call, for the screens that tell them apart (and their tests), without depending on Connect themselves.
export { Code, ConnectError } from '@connectrpc/connect';

/**
 * What the app is doing before its window opens: looking for a newer version, and installing it, which restarts the
 * app. The startup screen shows it.
 */
export type StartupState =
  | { readonly status: 'checking-updates' }
  | { readonly status: 'downloading-update'; readonly version: string; readonly percent: number }
  | { readonly status: 'installing-update'; readonly version: string };

/** Clients for every service the screens call, on a group server. */
export interface VoyagerClients {
  readonly accounts: Client<typeof AccountService>;
  readonly diagnostics: Client<typeof DiagnosticsService>;
  readonly maps: Client<typeof MapService>;
  readonly pluginHost: Client<typeof PluginHostService>;
  readonly travelers: Client<typeof TravelerService>;
  readonly trips: Client<typeof TripService>;
  readonly wishes: Client<typeof WishService>;
  readonly wishBoard: Client<typeof WishBoardService>;
  readonly wishImages: Client<typeof WishImageService>;
  readonly wishLinks: Client<typeof WishLinkService>;
  readonly wishQuestions: Client<typeof WishQuestionService>;
}
