// Where the user writes a formatted text: the editor and its buttons, loaded when there is something to write.
import { Spinner } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { lazy, Suspense } from 'react';

import type { FormattedTextEditorProps } from './FormattedTextEditor';

const FormattedTextEditor = lazy(async () => ({
  default: (await import('./FormattedTextEditor')).FormattedTextEditor,
}));

export function FormattedTextField(props: FormattedTextEditorProps) {
  const { l10n } = useLocalization();
  return (
    <Suspense fallback={<Spinner label={l10n.getString('formatted-text-loading')} />}>
      <FormattedTextEditor {...props} />
    </Suspense>
  );
}
