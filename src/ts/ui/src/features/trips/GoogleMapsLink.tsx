// Shows a position in Google Maps, for the reviews, the opening hours and the photos (spec of the details of a wish, "La
// position", rule 4). Says that Google will know it.
import { Caption1, Link } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { formatPoint, type MapPoint } from '../maps/mapPoint';

// https://developers.google.com/maps/documentation/urls/get-started#search-action
const GOOGLE_MAPS = 'https://www.google.com/maps/search/?api=1&query=';

export function GoogleMapsLink({ point }: { readonly point: MapPoint }) {
  const { l10n } = useLocalization();
  return (
    <div>
      {/* The app opens it in the browser of the user (externalLinks.ts of the desktop app). */}
      <Link href={`${GOOGLE_MAPS}${encodeURIComponent(formatPoint(point))}`} target="_blank" rel="noreferrer">
        {l10n.getString('wishes-position-google-maps')}
      </Link>{' '}
      <Caption1>{l10n.getString('wishes-position-google-knows')}</Caption1>
    </div>
  );
}
