import type { FluentIcon } from '@fluentui/react-icons';

import {
  CostingIcon,
  DoneIcon,
  FinalTripIcon,
  OngoingIcon,
  PlanningIcon,
  PreparingIcon,
  QuotesIcon,
} from '../../components/icons';

/**
 * The seven stages of a trip, in order (spec of the design, "Le chemin des étapes"). Nothing is stored: they are where
 * the user looks, not how far the trip went. A stage opens once it has a view.
 */
export const TRIP_STAGES = ['draft', 'costing', 'planning', 'quotes', 'final', 'ongoing', 'review'] as const;

export type TripStage = (typeof TRIP_STAGES)[number];

/**
 * The stage a trip is at: the furthest one where its group started something (spec of the home, "L'affiche", rule 2).
 * Always the draft as long as it is the only one built; the core will say once there are others.
 */
export const CURRENT_STAGE: TripStage = 'draft';

export const STAGE_NAMES: Readonly<Record<TripStage, string>> = {
  draft: 'trips-stage-draft',
  costing: 'trips-stage-costing',
  planning: 'trips-stage-planning',
  quotes: 'trips-stage-quotes',
  final: 'trips-stage-final',
  ongoing: 'trips-stage-ongoing',
  review: 'trips-stage-review',
};

export const STAGE_ICONS: Readonly<Record<TripStage, FluentIcon>> = {
  draft: PreparingIcon,
  costing: CostingIcon,
  planning: PlanningIcon,
  quotes: QuotesIcon,
  final: FinalTripIcon,
  ongoing: OngoingIcon,
  review: DoneIcon,
};
