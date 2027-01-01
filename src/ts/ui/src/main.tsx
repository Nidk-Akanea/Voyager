// Entry point of the user interface, loaded by the desktop app (src/ts/desktop).
import { createRoot } from 'react-dom/client';

import './app/bridge';
import { HOME_AMBIENCE } from './app/ambience/homeAmbience';
import { AppShell } from './app/AppShell';
import { ServerGate } from './app/ServerGate';
import { StartupScreen } from './app/StartupScreen';
import { SystemShell } from './app/SystemShell';
import { WindowFrame } from './app/WindowFrame';
import { createLocalization, pickLocale } from './i18n/localization';

const ROOT_ELEMENT_ID = 'root';
// The desktop app opens the same page twice: once as the small startup window, once as the main window.
const STARTUP_SCREEN = 'startup';

function start(): void {
  const container = document.getElementById(ROOT_ELEMENT_ID);
  if (container === null) {
    throw new Error(`The page has no #${ROOT_ELEMENT_ID} element.`);
  }

  const root = createRoot(container);
  const locale = pickLocale(navigator.languages);

  const localization = createLocalization(locale);
  // Screen readers pick their voice from the page language.
  document.documentElement.lang = locale;
  document.title = localization.getString('app-title');

  // Outside the desktop app (a plain browser), there is no main process to reach the servers.
  if (window.voyager === undefined) {
    root.render(<p>{localization.getString('app-not-in-desktop')}</p>);
    return;
  }

  if (new URLSearchParams(window.location.search).get('screen') === STARTUP_SCREEN) {
    root.render(
      <SystemShell locale={locale}>
        <StartupScreen bridge={window.voyager} />
      </SystemShell>,
    );
    return;
  }

  root.render(
    <SystemShell locale={locale} defaultAmbience={HOME_AMBIENCE}>
      <WindowFrame>
        <ServerGate bridge={window.voyager} locale={locale}>
          <AppShell />
        </ServerGate>
      </WindowFrame>
    </SystemShell>,
  );
}

start();
