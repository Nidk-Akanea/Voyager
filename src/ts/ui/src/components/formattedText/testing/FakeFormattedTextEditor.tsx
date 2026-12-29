// Stands for the editor in the tests of the screens around it: jsdom cannot type in the real one. Each line is a
// paragraph, without formatting.
import { create } from '@bufbuild/protobuf';
import { useState } from 'react';

import { FormattedBlockKind, FormattedBlockSchema } from '@voyager/grpc-client';

import { textOf } from '../blocks';
import type { FormattedTextEditorProps } from '../FormattedTextEditor';

export function FakeFormattedTextEditor({ label, start, readOnly, onChange }: FormattedTextEditorProps) {
  const [typed, setTyped] = useState(() =>
    (start?.blocks ?? []).map(({ runs }) => runs.map(({ text }) => text).join('')).join('\n'),
  );
  return (
    <textarea
      aria-label={label}
      readOnly={readOnly}
      value={typed}
      onChange={({ target: { value } }) => {
        setTyped(value);
        onChange(
          textOf(
            (value === '' ? [] : value.split('\n')).map((text) =>
              create(FormattedBlockSchema, { kind: FormattedBlockKind.PARAGRAPH, runs: text === '' ? [] : [{ text }] }),
            ),
          ),
        );
      }}
    />
  );
}
