// An image the server gave, as an address an `<img>` shows.

// Bytes turned into characters at a time: enough to go fast, few enough for the arguments of a call.
const ENCODING_CHUNK = 0x8000;

/** A data: address, which the page allows for images (src/ts/desktop/src/main/contentSecurityPolicy.ts). */
export function dataUrl(content: Uint8Array, mediaType: string): string {
  let binary = '';
  for (let start = 0; start < content.length; start += ENCODING_CHUNK) {
    binary += String.fromCharCode(...content.subarray(start, start + ENCODING_CHUNK));
  }
  return `data:${mediaType};base64,${btoa(binary)}`;
}
