// A card of the page of a wish, with its title. What it holds cannot change while the page is saved.
import { makeStyles, mergeClasses, Title3, tokens } from '@fluentui/react-components';
import type { ReactNode } from 'react';

import { useTripsStyles } from './styles';

const useStyles = makeStyles({
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
  },
  // Only there to hold the fields back: nothing of it shows.
  fields: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    minWidth: 0,
    margin: 0,
    padding: 0,
    border: 'none',
  },
});

export interface WishPageCardProps {
  readonly title: string;
  readonly disabled: boolean;
  readonly children: ReactNode;
}

export function WishPageCard({ title, disabled, children }: WishPageCardProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  return (
    <section className={mergeClasses(shared.card, styles.card)} aria-label={title}>
      <Title3 as="h3">{title}</Title3>
      <fieldset className={styles.fields} disabled={disabled}>
        {children}
      </fieldset>
    </section>
  );
}
