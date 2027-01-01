// The page of a wish, in place of the board: everything the group knows of it, which a member changes and then saves at
// once (spec docs/specs/projet-design-et-ambiance.md, "La page d'une envie"). Nothing is visible to the others before.
import {
  Badge,
  Body1,
  Button,
  Caption1,
  makeStyles,
  mergeClasses,
  MessageBar,
  MessageBarBody,
  Spinner,
  typographyStyles,
  tokens,
} from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useEffect, useRef, type RefObject } from 'react';

import type { TripFileVolume, Wish, WishStatus } from '@voyager/grpc-client';

import { useCloseGuard } from '../../app/closeGuard';
import type { MapPoint } from '../maps/mapPoint';
import { FailureBar } from './FailureBar';
import { LoadFailure } from './LoadFailure';
import { LostPartEdits } from './LostPartEdits';
import { useTripsStyles } from './styles';
import { UnsavedWishDialog } from './UnsavedWishDialog';
import { useNotedBy } from './useNotedBy';
import { useWishPage, type SaveOutcome } from './useWishPage';
import { WishAttachmentsFields } from './WishAttachmentsFields';
import { shownPart } from './wishEdits';
import { WishGroupCard } from './WishGroupCard';
import { WishIdentityFields } from './WishIdentityFields';
import { WishImagesFields } from './WishImagesFields';
import { canHavePosition, canHaveTiming } from './wishKinds';
import { WishLinksFields } from './WishLinksFields';
import { WishNoteField } from './WishNoteField';
import { WishPageCard } from './WishPageCard';
import { WishPositionFields } from './WishPositionFields';
import { statusMessageId } from './wishStanding';
import { WishTimingFields } from './WishTimingFields';

const useStyles = makeStyles({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
  },
  header: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    overflowWrap: 'anywhere',
  },
  title: {
    ...typographyStyles.title2,
    margin: 0,
    outlineStyle: 'none',
  },
  // Two columns side by side; in a narrow window, the second one goes below. The page never scrolls sideways.
  columns: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(360px, 100%), 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start',
  },
  column: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    minWidth: 0,
  },
  // Always within reach, however long the page is.
  saveBar: {
    position: 'sticky',
    bottom: 0,
    zIndex: 1,
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    boxShadow: tokens.shadow16,
  },
  outcome: {
    flexGrow: 1,
  },
});

/** What the page says of what is saved; undefined for nothing. */
function saveStatusId(
  isUnsaved: boolean,
  hasLost: boolean,
  outcome: SaveOutcome | undefined,
  hasFiles: boolean,
): string | undefined {
  if (isUnsaved) {
    if (outcome?.isInterrupted === true) {
      return 'wishes-page-interrupted';
    }
    return outcome?.isComplete === false ? 'wishes-page-partly-saved' : 'wishes-page-unsaved';
  }
  // Nothing left to correct: another member changed the type, or removed what was corrected.
  if (hasLost || (outcome !== undefined && outcome.failures.size > 0)) {
    return 'wishes-page-partly-dropped';
  }
  if (outcome === undefined) {
    return undefined;
  }
  // All that can be is saved. The files left are those the app refused.
  return hasFiles ? 'wishes-page-saved-but-files' : 'wishes-page-saved';
}

/** Asks to leave the page: it goes at once, or once the user said what to do with their changes. */
export type LeaveWishPage = (leave: () => void) => void;

export interface WishPageProps {
  /** The wish when its page opened. */
  readonly opened: Wish;
  /** The wish as it is now; undefined once another member deleted it. */
  readonly wish: Wish | undefined;
  /** The wishes attached to it now. */
  readonly attached: readonly Wish[];
  /** The place it is attached to. */
  readonly destination: Wish | undefined;
  /** The positions of the other wishes of the trip. */
  readonly others: readonly MapPoint[];
  readonly nextStatuses: readonly WishStatus[];
  readonly fileVolume: TripFileVolume | undefined;
  /** The board is changing. */
  readonly arranging: boolean;
  /** False behind another tab. */
  readonly isShown: boolean;
  /** Why the board could not be read again; null otherwise. */
  readonly readError: unknown;
  /** Reads the board again, and says whether it could. */
  readonly onReadAgain: () => Promise<boolean>;
  /** Where the screens around it find how to leave the page. */
  readonly leaveRequestRef: RefObject<LeaveWishPage | undefined>;
  readonly onGiveOpinion: () => void;
  readonly onOpenQuestions: () => void;
  readonly onMove: (status: WishStatus) => void;
  /** Goes back to the board. */
  readonly onClose: () => void;
}

export function WishPage({
  opened,
  wish: now,
  attached,
  destination,
  others,
  nextStatuses,
  fileVolume,
  arranging,
  isShown,
  readError,
  onReadAgain,
  leaveRequestRef,
  onGiveOpinion,
  onOpenQuestions,
  onMove,
  onClose,
}: WishPageProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const { work, isUnsaved, hasLost, save, stopSaving, giveUp, requestLeave, question } = useWishPage(
    opened,
    now,
    onReadAgain,
  );
  const { wish, edits, isSaving, outcome, files } = work;
  const notedBy = useNotedBy(wish);
  const isGone = now === undefined;
  const kind = shownPart(wish, edits, 'kind');

  // The server may have kept everything though its answer was lost: the board then says so.
  const isStopped = outcome?.stoppedBy !== undefined && (isUnsaved || isGone);
  const statusId = saveStatusId(isUnsaved, hasLost, outcome, files.files.length > 0);

  useCloseGuard(isUnsaved || hasLost || isSaving, requestLeave);
  useEffect(() => {
    leaveRequestRef.current = requestLeave;
    return () => {
      leaveRequestRef.current = undefined;
    };
  }, [leaveRequestRef, requestLeave]);

  // The user clicked a card of the board: the keyboard, and the screen reader, start from the top of the page.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);

  return (
    <article className={styles.page} aria-label={l10n.getString('wishes-page', { text: wish.text })}>
      <div className={mergeClasses(shared.card, styles.header)}>
        <div>
          <Button
            onClick={() => {
              requestLeave(onClose);
            }}
          >
            {l10n.getString('wishes-page-back')}
          </Button>
        </div>
        <h2 ref={title} className={styles.title} tabIndex={-1}>
          {wish.text}
        </h2>
        <div>
          <Badge appearance="outline">{l10n.getString(statusMessageId(wish.status))}</Badge>{' '}
          {wish.isReadyToSelect && (
            <Badge appearance="tint" color="success">
              {l10n.getString('wishes-ready-to-select')}
            </Badge>
          )}
        </div>
        {destination !== undefined && (
          <Caption1>{l10n.getString('wishes-attached-to', { destination: destination.text })}</Caption1>
        )}
        <Caption1>{notedBy}</Caption1>
        {isGone && (
          <MessageBar intent="warning" layout="multiline">
            <MessageBarBody>
              {l10n.getString(isUnsaved || hasLost ? 'wishes-page-gone-unsaved' : 'wishes-refused-wish-not-found')}
            </MessageBarBody>
          </MessageBar>
        )}
        {readError !== null && <LoadFailure error={readError} onRetry={() => void onReadAgain()} />}
      </div>

      <div className={styles.columns}>
        <div className={styles.column}>
          <WishPageCard title={l10n.getString('wishes-page-identity')} disabled={isSaving}>
            <WishIdentityFields work={work} attached={attached} />
            <LostPartEdits work={work} />
            <WishNoteField work={work} />
          </WishPageCard>
          {canHavePosition(kind) && (
            <WishPageCard title={l10n.getString('wishes-position')} disabled={isSaving}>
              <WishPositionFields work={work} others={others} />
            </WishPageCard>
          )}
          {canHaveTiming(kind) && (
            <WishPageCard title={l10n.getString('wishes-timing')} disabled={isSaving}>
              <WishTimingFields work={work} />
            </WishPageCard>
          )}
        </div>
        <div className={styles.column}>
          <WishGroupCard
            wish={wish}
            nextStatuses={nextStatuses}
            disabled={isGone || arranging}
            onGiveOpinion={onGiveOpinion}
            onOpenQuestions={onOpenQuestions}
            onMove={onMove}
          />
          <WishPageCard title={l10n.getString('wishes-images')} disabled={isSaving}>
            <WishImagesFields work={work} fileVolume={fileVolume} isShown={isShown} />
          </WishPageCard>
          <WishPageCard title={l10n.getString('wishes-attachments')} disabled={isSaving}>
            <WishAttachmentsFields work={work} />
          </WishPageCard>
          <WishPageCard title={l10n.getString('wishes-links')} disabled={isSaving}>
            <WishLinksFields work={work} />
          </WishPageCard>
        </div>
      </div>

      <div
        role="group"
        className={mergeClasses(shared.card, styles.saveBar)}
        aria-label={l10n.getString('wishes-page-save')}
      >
        <div className={styles.outcome} role="status">
          {isSaving && <Spinner size="tiny" label={l10n.getString('wishes-page-saving')} />}
          {!isSaving && isStopped && <FailureBar error={outcome.stoppedBy} />}
          {!isSaving && !isStopped && statusId !== undefined && <Body1>{l10n.getString(statusId)}</Body1>}
        </div>
        <Button
          appearance="primary"
          disabledFocusable={!isUnsaved || isSaving || isGone}
          onClick={() => {
            void save();
          }}
        >
          {l10n.getString('trips-save')}
        </Button>
        {/* The same button: the keyboard stays there. Heavy files may take long to send. */}
        <Button
          disabledFocusable={!isSaving && !isUnsaved && !hasLost && files.files.length === 0}
          onClick={isSaving ? stopSaving : giveUp}
        >
          {l10n.getString(isSaving ? 'wishes-page-stop' : 'trips-cancel')}
        </Button>
      </div>
      {question !== undefined && (
        <UnsavedWishDialog
          text={wish.text}
          canSave={isUnsaved && !isGone}
          onSave={question.saveAndLeave}
          onGiveUp={question.leave}
          onStay={question.stay}
        />
      )}
    </article>
  );
}
