// Where the group stands about a wish, on its page: its opinions and its questions, and what a member may say or decide at
// once, without saving the page (spec docs/specs/projet-design-et-ambiance.md, "La page d'une envie", rule 7).
import { Body1, Body1Strong, Button, makeStyles, mergeClasses, Title3, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { Wish, WishStatus } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { groupCardId } from './useReturnToWish';
import { WishAgreementText } from './WishAgreementText';
import { WishConcerns } from './WishConcerns';
import { WishOpinions } from './WishOpinions';
import { WishQuestionsButton } from './WishQuestionsButton';
import { myOpinion, statusMessageId } from './wishStanding';

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    overflowWrap: 'anywhere',
  },
});

export interface WishGroupCardProps {
  readonly wish: Wish;
  /** The statuses it can take, as the server says. */
  readonly nextStatuses: readonly WishStatus[];
  /** Nothing can be said: the wish is gone, or the board is changing. */
  readonly disabled: boolean;
  readonly onGiveOpinion: () => void;
  readonly onOpenQuestions: () => void;
  readonly onMove: (status: WishStatus) => void;
}

export function WishGroupCard({
  wish,
  nextStatuses,
  disabled,
  onGiveOpinion,
  onOpenQuestions,
  onMove,
}: WishGroupCardProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const title = l10n.getString('wishes-group');
  return (
    // The focus comes back here once a dialog opened from here is done.
    <section
      id={groupCardId(wish.wishId)}
      className={mergeClasses(shared.card, styles.card)}
      aria-label={title}
      tabIndex={-1}
    >
      <Title3 as="h3">{title}</Title3>
      <Body1>{l10n.getString('wishes-group-at-once')}</Body1>
      <Body1Strong>
        {l10n.getString(wish.opinions.length === 0 ? 'wishes-score-without-opinion' : 'wishes-score', {
          score: wish.score,
        })}
      </Body1Strong>
      {wish.agreement !== undefined && (
        <Body1>
          <WishAgreementText agreement={wish.agreement} messageId="wishes-agreement" />
        </Body1>
      )}
      {wish.opinions.length > 0 && <WishOpinions opinions={wish.opinions} />}
      {wish.concerns.length > 0 && <WishConcerns concerns={wish.concerns} />}
      <div className={shared.row}>
        <Button disabledFocusable={disabled} onClick={onGiveOpinion}>
          {l10n.getString(myOpinion(wish) === undefined ? 'wishes-opinion-give' : 'wishes-opinion-change')}
        </Button>
        <WishQuestionsButton wish={wish} disabled={disabled} onClick={onOpenQuestions} />
      </div>
      <div className={shared.row}>
        {nextStatuses.map((status) => (
          <Button
            key={status}
            disabledFocusable={disabled}
            onClick={() => {
              onMove(status);
            }}
          >
            {l10n.getString('wishes-move-to', { status: l10n.getString(statusMessageId(status)) })}
          </Button>
        ))}
      </div>
    </section>
  );
}
