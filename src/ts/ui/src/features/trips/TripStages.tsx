// The path of the stages of a trip, from its draft to its review, with the one on screen (spec of the design, "Le chemin
// des étapes"). Only the draft has a view for now: the others say that they are to come on hover, to the keyboard and to
// screen readers (spec docs/specs/projet-page-du-voyage.md, "Le haut de la page", rule 2).
import { useLocalization } from '@fluent/react';

import { StepPath } from '../../components/StepPath';
import { STAGE_ICONS, STAGE_NAMES, TRIP_STAGES, type TripStage } from './stages';

export function TripStages({ shown }: { readonly shown: TripStage }) {
  const { l10n } = useLocalization();
  return (
    <StepPath
      label={l10n.getString('trips-stages')}
      shownId={shown}
      current="step"
      steps={TRIP_STAGES.map((stage) => {
        const name = l10n.getString(STAGE_NAMES[stage]);
        return {
          id: stage,
          name,
          Icon: STAGE_ICONS[stage],
          fullName: stage === shown ? undefined : l10n.getString('trips-stage-named-to-come', { stage: name }),
        };
      })}
    />
  );
}
