// The five opinions on the card of a wish, as icons, for a member who has not given theirs: a click gives it at once, but
// "yes, but", which needs its condition (spec docs/specs/projet-page-du-voyage.md, "Les cartes", rules 5 and 8).
import { Button, makeStyles, mergeClasses, tokens, Tooltip } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishOpinionLevel, type Wish } from '@voyager/grpc-client';

import { isTooManyMustHaves } from './failures';
import { useChangeMyOpinion } from './wishesApi';
import { levelMessageId, OPINION_ICONS } from './wishStanding';

const useStyles = makeStyles({
  choice: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalXS,
  },
});

/** What a card does with the opinion of the user. */
export interface OpinionActions {
  /** Opens the dialog of the opinion, on one of them if given, with why it was just refused. */
  readonly onOpenOpinion: (level?: WishOpinionLevel, refusal?: Error) => void;
  readonly onOpinionGiven: () => void;
  readonly onOpinionFailed: (error: Error) => void;
}

export interface WishOpinionChoiceProps extends OpinionActions {
  readonly wish: Wish;
  readonly className?: string;
}

export function WishOpinionChoice({
  wish,
  className,
  onOpenOpinion,
  onOpinionGiven,
  onOpinionFailed,
}: WishOpinionChoiceProps) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const change = useChangeMyOpinion(wish.tripId);

  const give = async (level: WishOpinionLevel) => {
    if (change.isPending) {
      return;
    }
    if (level === WishOpinionLevel.YES_BUT) {
      onOpenOpinion(level);
      return;
    }
    try {
      // Awaited rather than followed by the callbacks of the mutation: once the opinion is there, these buttons are gone.
      await change.mutateAsync({ wishId: wish.wishId, opinion: { level, comment: '' } });
      onOpinionGiven();
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      if (isTooManyMustHaves(failure)) {
        // The dialog names the other ones.
        onOpenOpinion(level, failure);
      } else {
        onOpinionFailed(failure);
      }
    }
  };

  return (
    <div
      className={mergeClasses(styles.choice, className)}
      role="group"
      aria-label={l10n.getString('wishes-opinion-title', { text: wish.text })}
    >
      {[...OPINION_ICONS].map(([level, Icon]) => (
        <Tooltip key={level} content={l10n.getString(levelMessageId(level))} relationship="label">
          <Button
            shape="circular"
            icon={<Icon />}
            disabledFocusable={change.isPending}
            onClick={() => {
              void give(level);
            }}
          />
        </Tooltip>
      ))}
    </div>
  );
}
