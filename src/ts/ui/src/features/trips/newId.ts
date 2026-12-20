// The identifiers the app makes for what it creates (ADR-0018, decision 2): a creation sent again with the same
// identifier and content creates nothing more.

const UUID_BYTES = 16;
const TIMESTAMP_BYTES = 6;
const VERSION_7 = 0x70;
const VARIANT_RFC_9562 = 0x80;
const BYTE = 0x100;

/** A new UUID v7 (RFC 9562), written with hyphens: the milliseconds since 1970, then random bits. */
export function newId(now: number = Date.now()): string {
  const bytes = new Uint8Array(UUID_BYTES);
  crypto.getRandomValues(bytes);
  let milliseconds = now;
  for (let index = TIMESTAMP_BYTES - 1; index >= 0; index--) {
    bytes[index] = milliseconds % BYTE;
    milliseconds = Math.floor(milliseconds / BYTE);
  }
  bytes[6] = VERSION_7 | ((bytes[6] ?? 0) & 0x0f);
  bytes[8] = VARIANT_RFC_9562 | ((bytes[8] ?? 0) & 0x3f);
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
