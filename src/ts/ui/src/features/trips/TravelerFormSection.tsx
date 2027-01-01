// The traveler form in the page, under its title: to declare a traveler, or change one. In the page rather than in a
// dialog, which the design may change; the deletions keep their dialog, which asks before something final.
import { makeStyles, mergeClasses, Title3, tokens } from '@fluentui/react-components';

import { useTripsStyles } from './styles';
import { TravelerEditor, type TravelerEditorProps } from './TravelerEditor';

const useStyles = makeStyles({
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalM,
    border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke1}`,
  },
});

export interface TravelerFormSectionProps extends TravelerEditorProps {
  readonly title: string;
}

export function TravelerFormSection({ title, ...editor }: TravelerFormSectionProps) {
  const shared = useTripsStyles();
  const styles = useStyles();
  return (
    <section className={mergeClasses(shared.card, styles.section)} aria-label={title}>
      <Title3 as="h2">{title}</Title3>
      <TravelerEditor {...editor} />
    </section>
  );
}
