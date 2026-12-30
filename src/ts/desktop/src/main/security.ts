// Electron hardening (docs/conventions/typescript.md): windows only ever show the app's own pages,
// open nothing else and get no device or browser permission. A web page the user clicks opens in their browser.
import { app, session, shell, type Session, type WebContents } from 'electron';

import { confirmOpening } from './confirmOpening';
import { ExternalLinks, type ExternalLinksOptions } from './externalLinks';
import { UserGestures } from './userGestures';

/**
 * Applies to every window and frame the app will create.
 * @param isAllowedPage Whether a window may show this address.
 * @param log Where to say that a link was not opened, without its address.
 * @returns Whether the user just used a button of a page; each of their gestures counts once.
 */
export function lockDownWebContents(
  isAllowedPage: (url: string) => boolean,
  log: ExternalLinksOptions['log'],
): (contents: WebContents) => boolean {
  const buttonGestures = new WeakMap<WebContents, UserGestures>();
  app.on('web-contents-created', (_event, contents) => {
    const links = new ExternalLinks({
      confirm: confirmOpening,
      openInBrowser: (address) => shell.openExternal(address),
      log,
      now: Date.now,
    });
    const buttons = new UserGestures({ buttons: ['left'], keys: ['Enter', ' '], now: Date.now });
    buttonGestures.set(contents, buttons);
    for (const gestures of [links.gestures, buttons]) {
      contents.on('before-mouse-event', (_mouseEvent, mouse) => {
        gestures.onMouse(mouse);
      });
      contents.on('before-input-event', (_keyEvent, input) => {
        gestures.onKey(input);
      });
      contents.on('input-event', (_inputEvent, input) => {
        if (input.type === 'gestureTap') {
          gestures.onTap();
        }
      });
    }
    // Never a window of the app, whatever the address.
    contents.setWindowOpenHandler(({ url }) => {
      void links.open(url);
      return { action: 'deny' };
    });
    contents.on('will-navigate', (event) => {
      if (!isAllowedPage(event.url)) {
        event.preventDefault();
      }
    });
    contents.on('will-redirect', (event) => {
      if (!isAllowedPage(event.url)) {
        event.preventDefault();
      }
    });
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
  });
  return (contents) => buttonGestures.get(contents)?.take() === true;
}

/** Camera, microphone, location, notifications, downloads…: Voyager needs none of them, in any of its sessions. */
export function denyAllPermissions(target: Session = session.defaultSession): void {
  target.setPermissionRequestHandler((_contents, _permission, callback) => {
    callback(false);
  });
  target.setPermissionCheckHandler(() => false);
  // Nor does a page download anything: the main process saves the attached files itself (saveAttachment.ts).
  target.on('will-download', (event) => {
    event.preventDefault();
  });
}
