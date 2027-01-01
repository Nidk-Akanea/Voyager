// The path of the three moments of the trips, above them: those the group prepares, those ready to leave and those done
// (spec docs/specs/projet-accueil.md, "L'accueil", rule 1). Only the first has a view for now: the others say that they
// are to come, and do not open.
import { useLocalization } from '@fluent/react';

import { DoneIcon, PreparingIcon, ReadyIcon } from '../../components/icons';
import { StepPath } from '../../components/StepPath';

const PHASES = [
  { phase: 'preparing', name: 'trips-phase-preparing', Icon: PreparingIcon },
  { phase: 'ready', name: 'trips-phase-ready', Icon: ReadyIcon },
  { phase: 'done', name: 'trips-phase-done', Icon: DoneIcon },
] as const;

const SHOWN_PHASE = 'preparing';

export interface TripPhasesProps {
  /** How many trips the group prepares. */
  readonly preparingCount: number;
}

export function TripPhases({ preparingCount }: TripPhasesProps) {
  const { l10n } = useLocalization();
  return (
    <StepPath
      label={l10n.getString('trips-phases')}
      shownId={SHOWN_PHASE}
      current="true"
      maxStepWidth="200px"
      steps={PHASES.map(({ phase, name, Icon }) => ({
        id: phase,
        name: l10n.getString(name),
        Icon,
        caption:
          phase === SHOWN_PHASE
            ? l10n.getString('trips-phase-trip-count', { count: preparingCount })
            : l10n.getString('trips-stage-to-come'),
      }))}
    />
  );
}
