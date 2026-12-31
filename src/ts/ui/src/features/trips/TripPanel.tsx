// A panel that opens over the end of the trip page: its settings, or its travelers. "Close" and Escape close it, not a
// click beside it. It asks before it loses what is typed, and stays open while a change is sent.
import {
  Button,
  DrawerBody,
  DrawerHeader,
  DrawerHeaderTitle,
  makeStyles,
  OverlayDrawer,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { TITLE_BAR_HEIGHT } from '../../app/titleBarHeight';
import { TripPanelContext, type ReportTripPanelWork, type TripPanelWork } from './tripPanelWork';
import { UnsentWarning } from './UnsentWarning';

const useStyles = makeStyles({
  // Below the title bar, where Windows draws the buttons of the window.
  panel: {
    top: TITLE_BAR_HEIGHT,
    height: `calc(100vh - ${TITLE_BAR_HEIGHT})`,
  },
  // The page keeps its real colors behind: the ambience is chosen by looking at it.
  clear: {
    backgroundColor: 'transparent',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXL,
    paddingBottom: tokens.spacingVerticalXXL,
  },
});

export interface TripPanelProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function TripPanel({ title, onClose, children }: TripPanelProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [workByForm, setWorkByForm] = useState<ReadonlyMap<string, TripPanelWork>>(new Map());
  const report = useCallback<ReportTripPanelWork>((formId, work) => {
    setWorkByForm((known) => {
      const next = new Map(known);
      if (work === undefined) {
        next.delete(formId);
      } else {
        next.set(formId, work);
      }
      return next;
    });
  }, []);
  const forms = [...workByForm.values()];
  const pending = forms.some((work) => work.pending);
  const unsent = forms.some((work) => work.unsent);

  // The user asked to leave with something that was not sent; and what had the focus then.
  const [leaving, setLeaving] = useState(false);
  const hadFocus = useRef<HTMLElement>(null);
  if (leaving && (pending || !unsent)) {
    // Sent, or erased, after all: there is nothing to ask any more.
    setLeaving(false);
  }

  const leave = () => {
    if (pending) {
      return;
    }
    if (unsent) {
      hadFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setLeaving(true);
    } else {
      onClose();
    }
  };
  const stay = () => {
    setLeaving(false);
  };
  // Once the question is gone, the keyboard goes back to where it was.
  useEffect(() => {
    if (!leaving) {
      hadFocus.current?.focus();
      hadFocus.current = null;
    }
  }, [leaving]);

  return (
    <OverlayDrawer
      open
      position="end"
      size="medium"
      className={styles.panel}
      backdrop={{ className: styles.clear }}
      onOpenChange={(_, data) => {
        if (data.open || data.type === 'backdropClick') {
          return;
        }
        // The Escape key first gives up what is asked.
        if (leaving) {
          stay();
        } else {
          leave();
        }
      }}
    >
      <DrawerHeader>
        <DrawerHeaderTitle
          action={
            <Button disabledFocusable={pending} onClick={leave}>
              {l10n.getString('trips-close')}
            </Button>
          }
        >
          {title}
        </DrawerHeaderTitle>
        {leaving && <UnsentWarning kind="changes" onContinue={stay} onLeave={onClose} />}
      </DrawerHeader>
      <DrawerBody>
        <div className={styles.body}>
          <TripPanelContext.Provider value={report}>{children}</TripPanelContext.Provider>
        </div>
      </DrawerBody>
    </OverlayDrawer>
  );
}
