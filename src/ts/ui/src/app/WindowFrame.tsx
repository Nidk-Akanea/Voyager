// The main window has no frame (spec of the design, "La fenêtre"): the page draws its title bar, which moves the window,
// and scrolls under it. Windows draws its own buttons at the end of the bar, where nothing else may go.
import { makeStaticStyles, makeStyles, mergeClasses, Text, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useMemo, useState, type ReactNode } from 'react';

import { WindowBackdrop } from './ambience/WindowBackdrop';
import { useOnBackdropClass } from './ambience/onBackdrop';
import { TitleBarContext } from './titleBarContext';
import { TITLE_BAR_HEIGHT } from './titleBarHeight';

const useStaticStyles = makeStaticStyles({
  body: { margin: 0 },
  // The layout spaces them.
  'h1, h2, h3': { margin: 0 },
  // What opens over the title bar takes the clicks there, instead of moving the window.
  '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]': { WebkitAppRegion: 'no-drag' },
  // A tall dialog stays below the title bar, and so below the buttons of the window; it is centred, so it leaves as much
  // room at the bottom.
  '.fui-DialogSurface .fui-DialogBody': {
    maxHeight: `calc(100vh - 2 * ${TITLE_BAR_HEIGHT} - 2 * ${tokens.spacingVerticalXXL})`,
  },
});

const useStyles = makeStyles({
  window: {
    position: 'relative',
    // The backdrop stays inside, behind the page.
    isolation: 'isolate',
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
  },
  bar: {
    flexShrink: 0,
    height: TITLE_BAR_HEIGHT,
    WebkitAppRegion: 'drag',
  },
  // The part of the bar the buttons of the window leave free.
  free: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalL,
    boxSizing: 'border-box',
    marginInlineStart: 'env(titlebar-area-x, 0px)',
    width: 'env(titlebar-area-width, 100%)',
    height: '100%',
    paddingInline: tokens.spacingHorizontalXL,
  },
  name: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
  },
  logo: {
    color: tokens.colorBrandForeground1,
  },
  part: {
    WebkitAppRegion: 'no-drag',
  },
  server: {
    marginInlineStart: 'auto',
  },
  content: {
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    // The image goes on behind the bar.
    scrollbarColor: `${tokens.colorNeutralStrokeAccessible} transparent`,
  },
});

export function WindowFrame({ children }: { readonly children: ReactNode }) {
  useStaticStyles();
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const [pages, setPages] = useState<HTMLElement | null>(null);
  const [server, setServer] = useState<HTMLElement | null>(null);
  const parts = useMemo(() => ({ pages, server }), [pages, server]);

  return (
    <div className={styles.window}>
      <WindowBackdrop />
      <header className={mergeClasses(styles.bar, onBackdrop)}>
        <div className={styles.free}>
          <span className={styles.name}>
            <svg className={styles.logo} width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
              <path d="M9.25 2v10H3zM10.75 4.5 16 12h-5.25zM2.5 13.5h15L15.5 17h-11z" />
            </svg>
            <Text weight="semibold">{l10n.getString('app-title')}</Text>
          </span>
          <div ref={setPages} className={styles.part} />
          <div ref={setServer} className={mergeClasses(styles.part, styles.server)} />
        </div>
      </header>
      <TitleBarContext.Provider value={parts}>
        <div className={styles.content}>{children}</div>
      </TitleBarContext.Provider>
    </div>
  );
}
