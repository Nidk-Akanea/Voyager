// The marker of a wish on the map: its color and its sign tell its type.
import { WishKind } from '@voyager/grpc-client';

import { WISH_KIND_LOOKS } from './wishKindLooks';

const WIDTH = 28;
const HEIGHT = 36;

// The same colors on any theme: they are on the map, which does not follow it.
const LOOKS: ReadonlyMap<WishKind, { readonly color: string; readonly sign: string }> = new Map([
  // A disk.
  [
    WishKind.DESTINATION,
    { color: WISH_KIND_LOOKS[WishKind.DESTINATION].color, sign: 'M14 9a5 5 0 1 0 0 10a5 5 0 1 0 0-10z' },
  ],
  // A star.
  [
    WishKind.ACTIVITY,
    {
      color: WISH_KIND_LOOKS[WishKind.ACTIVITY].color,
      sign: 'M14 7l2.1 4.6 5 .5-3.8 3.3 1.1 4.9-4.4-2.6-4.4 2.6 1.1-4.9L6.9 12.1l5-.5z',
    },
  ],
  // A house.
  [WishKind.LODGING, { color: WISH_KIND_LOOKS[WishKind.LODGING].color, sign: 'M14 7l7 6h-2v6H9v-6H7z' }],
]);

const OTHER = { color: '#616161', sign: '' };

/** Its tip, in the middle at the bottom, is on the point. Hidden from screen readers: what holds it names the wish. */
export function WishPin({ kind }: { readonly kind: WishKind }) {
  const { color, sign } = LOOKS.get(kind) ?? OTHER;
  return (
    <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`} aria-hidden display="block">
      <path
        d="M14 35C10 28 1.5 21.5 1.5 13.5a12.5 12.5 0 0 1 25 0C26.5 21.5 18 28 14 35z"
        fill={color}
        stroke="#ffffff"
        strokeWidth="1.5"
      />
      <path d={sign} fill="#ffffff" />
    </svg>
  );
}
