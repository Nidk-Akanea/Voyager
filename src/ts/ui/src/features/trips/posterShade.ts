// The zone a poster darkens under its texts, so that they stay readable on any image (spec docs/specs/projet-accueil.md,
// "L'apparence", rule 2).

/** Red, green and blue, from 0 to 255: the blue of the sea at night. */
export const SHADE_COLOR = [8, 22, 38] as const;

/** How dark the zone is behind the highest text, and at the bottom of the poster. */
export const SHADE_OPACITY = { top: 0.64, bottom: 0.9 } as const;

/** How high the zone starts above the highest text: it darkens little by little, without a line across the image. */
export const SHADE_RISE = '72px';

function shade(opacity: number): string {
  return `rgba(${SHADE_COLOR.join(', ')}, ${String(opacity)})`;
}

export const POSTER_SHADE = `linear-gradient(${shade(0)}, ${shade(SHADE_OPACITY.top)} ${SHADE_RISE}, ${shade(SHADE_OPACITY.bottom)})`;
