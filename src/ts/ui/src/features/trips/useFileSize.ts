// What a file weighs, as the user reads it.
import { useLocalization } from '@fluent/react';

const KILOBYTE = 1024;
/** From there on, megabytes read better. */
const MAXIMUM_KILOBYTES = 1000;

/** Such as « 340 Ko » or « 2,4 Mo »; never « 0 Ko ». */
export function useFileSize(): (byteCount: number) => string {
  const { l10n } = useLocalization();
  return (byteCount) => {
    const kilobytes = Math.ceil(byteCount / KILOBYTE);
    return kilobytes < MAXIMUM_KILOBYTES
      ? l10n.getString('wishes-size-kilobytes', { size: kilobytes })
      : l10n.getString('wishes-size-megabytes', { size: byteCount / (KILOBYTE * KILOBYTE) });
  };
}
