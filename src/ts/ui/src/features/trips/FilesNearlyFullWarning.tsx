// Warns that the files of the trip leave little room for others (spec docs/specs/projet-images-et-pieces-jointes.md,
// "Pour les deux", rule 4). The server says when.
import { MessageBar, MessageBarBody } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import type { TripFileVolume } from '@voyager/grpc-client';

const MEGABYTE = 1024 * 1024;

export interface FilesNearlyFullWarningProps {
  /** What the files of the trip weigh; undefined until the board says so. */
  readonly fileVolume: TripFileVolume | undefined;
}

/** Nothing while there is room. */
export function FilesNearlyFullWarning({ fileVolume }: FilesNearlyFullWarningProps) {
  const { l10n } = useLocalization();
  if (fileVolume?.isNearlyFull !== true) {
    return null;
  }
  return (
    <MessageBar intent="warning" layout="multiline">
      <MessageBarBody>
        {l10n.getString('wishes-files-nearly-full', {
          used: Math.floor(Number(fileVolume.usedBytes) / MEGABYTE),
          maximum: Math.floor(Number(fileVolume.maximumBytes) / MEGABYTE),
        })}
      </MessageBarBody>
    </MessageBar>
  );
}
