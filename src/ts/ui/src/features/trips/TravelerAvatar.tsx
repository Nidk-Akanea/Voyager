// The avatar of a traveler, or their initials when they have none (spec, the traveler, rule 3).
import { Avatar } from '@fluentui/react-components';

import { shownName, useAvatar, type DrawnTraveler } from './api';

export interface TravelerAvatarProps {
  readonly traveler: DrawnTraveler;
  /** In pixels; 40 by default. */
  readonly size?: 24 | 28 | 40;
}

export function TravelerAvatar({ traveler, size = 40 }: TravelerAvatarProps) {
  const avatar = useAvatar(traveler);
  const image = avatar.data === undefined ? undefined : { src: avatar.data, alt: '' };
  return <Avatar name={shownName(traveler)} image={image} color="colorful" size={size} />;
}
