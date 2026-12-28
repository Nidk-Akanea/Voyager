// A point on a map, as the server gives and takes it: degrees, in WGS 84.

export interface MapPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/** The server keeps no more. */
const DECIMALS = 6;

function format(degrees: number): string {
  return String(Number(degrees.toFixed(DECIMALS)));
}

/** A point as the map sites write it, and as the server reads it: `47.5622, -2.8371`, the latitude first. */
export function formatPoint({ latitude, longitude }: MapPoint): string {
  return `${format(latitude)}, ${format(longitude)}`;
}
