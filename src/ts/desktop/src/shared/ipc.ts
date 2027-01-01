// Channels between the main process and the preload script. The main process only answers the user
// interface, and only pushes to its window.

/** Returns what the app is doing before its window opens (StartupState). */
export const GET_STARTUP_STATE_CHANNEL = 'voyager:get-startup-state';

/** Pushed to the startup screen each time the startup state changes. */
export const STARTUP_STATE_CHANGED_CHANNEL = 'voyager:startup-state-changed';

/** Returns the identifiers of the group servers the app knows (ServerChoice[]), for the selector; views only. */
export const GET_SERVERS_CHANNEL = 'voyager:get-servers';

/** Returns the version of the app, for the "About" screen; main window only. */
export const GET_APP_VERSION_CHANNEL = 'voyager:get-app-version';

/** Returns the server of the view that asks, with its address (RegisteredServer, or undefined for none). */
export const GET_CURRENT_SERVER_CHANNEL = 'voyager:get-current-server';

/** Shows the view of another server, named by its identifier; only the view shown may ask (the selector). */
export const SELECT_SERVER_CHANNEL = 'voyager:select-server';

/**
 * Saves a file attached to a wish where the user chooses, and returns what became of it (AttachmentSaving); only the
 * view shown may ask, and it only says which file.
 */
export const SAVE_ATTACHMENT_CHANNEL = 'voyager:save-attachment';

/** Returns the identifiers of the trips of this server opened on this computer, the last one first; views only. */
export const LIST_OPENED_TRIPS_CHANNEL = 'voyager:list-opened-trips';

/** Keeps that a trip of this server, named by its identifier, was just opened; views only. */
export const MARK_TRIP_OPENED_CHANNEL = 'voyager:mark-trip-opened';

/** Says whether the page holds something that is not saved (boolean); views only. */
export const SET_UNSAVED_CHANGES_CHANNEL = 'voyager:set-unsaved-changes';

/** Pushed to a page that holds something not saved, when the user closes the window. */
export const CLOSE_REQUESTED_CHANNEL = 'voyager:close-requested';

/** The page asks the user what to do before the window closes: it closes by itself without this answer. */
export const CLOSE_REQUEST_RECEIVED_CHANNEL = 'voyager:close-request-received';

/** Closes the window, once the user said what to do on the page that was asked. */
export const CLOSE_WINDOW_CHANNEL = 'voyager:close-window';
