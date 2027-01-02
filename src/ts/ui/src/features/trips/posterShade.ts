// The zones a poster darkens under what it shows, so that it stays readable on any image: its texts (spec
// docs/specs/projet-accueil.md, "L'apparence", rule 2), and the large logo of the type of a wish
// (docs/specs/projet-page-du-voyage.md, "L'apparence", rule 3).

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

/** How dark the zone is behind the logo, and how much of the logo itself is seen. */
export const LOGO_SHADE_OPACITY = 0.55;
export const LOGO_OPACITY = 0.85;

/** The logo is a square in the top left corner: its side, and its distance from the edges. */
export const LOGO_SIZE = 60;
export const LOGO_MARGIN = 16;

/** How much of the color of its type covers the image of the trip, behind a wish without an image: the logo needs no more. */
export const TINT_OPACITY = 0.82;

const LOGO_CENTER = `${String(LOGO_MARGIN + LOGO_SIZE / 2)}px`;
/** From its center to its corners. */
const LOGO_RADIUS = Math.ceil((LOGO_SIZE / 2) * Math.SQRT2);

/** As dark all over the logo, then less and less, without an edge across the image. */
export const LOGO_SHADE = `radial-gradient(circle at ${LOGO_CENTER} ${LOGO_CENTER}, ${shade(LOGO_SHADE_OPACITY)} ${String(LOGO_RADIUS)}px, ${shade(0)} ${String(LOGO_RADIUS * 5)}px)`;
