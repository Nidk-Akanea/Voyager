// The blocks of a formatted text (proto/voyager/trips/v1/formatted_text.proto), and how those of a list go together.
import { create, equals } from '@bufbuild/protobuf';

import { FormattedBlockKind, FormattedTextSchema, type FormattedBlock, type FormattedText } from '@voyager/grpc-client';

/** The lines of a same list, or a paragraph on its own. */
export interface BlockGroup {
  readonly kind: FormattedBlockKind;
  readonly blocks: readonly FormattedBlock[];
}

/** A text with these blocks. */
export function textOf(blocks: readonly FormattedBlock[]): FormattedText {
  return create(FormattedTextSchema, { blocks: [...blocks] });
}

/** The lines of a list that follow each other make one list; each paragraph stays alone. */
export function groupBlocks(blocks: readonly FormattedBlock[]): readonly BlockGroup[] {
  const groups: { kind: FormattedBlockKind; blocks: FormattedBlock[] }[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    if (last?.kind === block.kind && isList(block.kind)) {
      last.blocks.push(block);
    } else {
      groups.push({ kind: block.kind, blocks: [block] });
    }
  }
  return groups;
}

/** Whether both say the same thing the same way; undefined is no text. */
export function isSameText(one: FormattedText | undefined, other: FormattedText | undefined): boolean {
  return equals(FormattedTextSchema, one ?? textOf([]), other ?? textOf([]));
}

function isList(kind: FormattedBlockKind): boolean {
  return kind === FormattedBlockKind.BULLET_ITEM || kind === FormattedBlockKind.NUMBERED_ITEM;
}
