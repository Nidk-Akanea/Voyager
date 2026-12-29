// The width and the height a JPEG, PNG or WebP file says it has, read from its first parts without drawing it: a file of a
// few kilobytes can describe an image that would take gigabytes of memory once drawn.

export interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

// The first bytes of a JPEG file, before its first part, and of a PNG file.
const JPEG_SIGNATURE = 0xffd8;
const PNG_SIGNATURE = 0x89504e47;
// Far enough for the dimensions of a PNG or a WebP file.
const HEADER_BYTES = 30;
// A photo has a few dozen parts before its dimensions. Past that, the file is no photo.
const MAXIMUM_JPEG_PARTS = 500;
// Its marker, its length, the depth of the colors, the height and the width, and two bytes to spare.
const JPEG_PART_BYTES = 11;
// The parts of a JPEG file that hold the dimensions: C0 to CF, but for three that say something else.
const isJpegFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** The dimensions of the file; undefined when it does not say them where it should. */
export async function readImageDimensions(file: Blob): Promise<ImageDimensions | undefined> {
  const header = await read(file, 0, HEADER_BYTES);
  if (header.byteLength >= 2 && header.getUint16(0) === JPEG_SIGNATURE) {
    return readJpeg(file);
  }
  if (header.byteLength < HEADER_BYTES) {
    return undefined;
  }
  return header.getUint32(0) === PNG_SIGNATURE
    ? { width: header.getUint32(16), height: header.getUint32(20) }
    : readWebP(header);
}

// https://developers.google.com/speed/webp/docs/riff_container: the first part says how the image is kept.
function readWebP(header: DataView): ImageDimensions | undefined {
  switch (String.fromCharCode(...new Uint8Array(header.buffer, 12, 4))) {
    case 'VP8 ':
      return { width: header.getUint16(26, true) & 0x3fff, height: header.getUint16(28, true) & 0x3fff };
    case 'VP8L': {
      const bits = header.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    case 'VP8X':
      return {
        width: (header.getUint16(24, true) | (header.getUint8(26) << 16)) + 1,
        height: (header.getUint16(27, true) | (header.getUint8(29) << 16)) + 1,
      };
    default:
      return undefined;
  }
}

/** Goes from part to part, each of which says its length, up to the one that holds the dimensions. */
async function readJpeg(file: Blob): Promise<ImageDimensions | undefined> {
  let offset = 2;
  for (let count = 0; count < MAXIMUM_JPEG_PARTS; count++) {
    const part = await read(file, offset, JPEG_PART_BYTES);
    if (part.byteLength < JPEG_PART_BYTES || part.getUint8(0) !== 0xff) {
      return undefined;
    }
    const marker = part.getUint8(1);
    if (isJpegFrame(marker)) {
      return { width: part.getUint16(7), height: part.getUint16(5) };
    }
    // Before a marker, a file may repeat its first byte.
    offset += marker === 0xff ? 1 : 2 + part.getUint16(2);
  }
  return undefined;
}

async function read(file: Blob, start: number, length: number): Promise<DataView> {
  return new DataView(await file.slice(start, start + length).arrayBuffer());
}
