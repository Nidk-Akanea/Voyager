// What the members think of a wish: how many gave each opinion, who, and their comments (spec of the board, "L'avis",
// rule 6). A must-have and a condition stand out, whatever the score (rule 7).
import { Badge, Caption1, makeStyles, mergeClasses, tokens, type BadgeProps } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishOpinionLevel, type WishOpinion } from '@voyager/grpc-client';

import { useTripsStyles } from './styles';
import { giverOf, useMemberName } from './useMemberName';
import { levelMessageId } from './wishStanding';

const useStyles = makeStyles({
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalXS,
  },
  opinion: {
    display: 'block',
  },
});

/** How an opinion shows: only the two that must not be missed are in a strong color. */
function badgeOf(level: WishOpinionLevel): Pick<BadgeProps, 'appearance' | 'color'> {
  switch (level) {
    case WishOpinionLevel.MUST_HAVE:
      return { appearance: 'filled', color: 'danger' };
    case WishOpinionLevel.YES_BUT:
      return { appearance: 'filled', color: 'warning' };
    default:
      return { appearance: 'outline', color: 'informative' };
  }
}

/** The opinions as the server gives them: the most favorable first. */
export function WishOpinions({ opinions }: { readonly opinions: readonly WishOpinion[] }) {
  const shared = useTripsStyles();
  const styles = useStyles();
  const { l10n } = useLocalization();
  const memberName = useMemberName();
  const levels = [...new Set(opinions.map((opinion) => opinion.level))];

  return (
    <ul className={mergeClasses(shared.list, styles.list)} aria-label={l10n.getString('wishes-opinions')}>
      {levels.map((level) => {
        const given = opinions.filter((opinion) => opinion.level === level);
        return (
          <li key={level}>
            <Badge {...badgeOf(level)}>
              {l10n.getString('wishes-opinion-count', {
                opinion: l10n.getString(levelMessageId(level)),
                count: given.length,
              })}
            </Badge>
            {given.map((opinion, index) => (
              // The place as a key: two members may have the same name, and the list is drawn from the server's as it is.
              <Caption1 key={index} className={styles.opinion}>
                {opinion.comment === ''
                  ? memberName(giverOf(opinion))
                  : l10n.getString('wishes-opinion-commented', {
                      member: memberName(giverOf(opinion)),
                      comment: opinion.comment,
                    })}
              </Caption1>
            ))}
          </li>
        );
      })}
    </ul>
  );
}
