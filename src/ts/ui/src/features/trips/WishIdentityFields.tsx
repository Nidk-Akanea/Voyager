// The text and the type of a wish, on its page. Says, before saving, which wishes a new type detaches (spec of the wishes,
// "Trier et regrouper", rule 5), and that it removes the position, or the period and the duration (spec of the details of
// a wish, "Changer de type").
import { Field, Input, MessageBar, MessageBarBody, Select } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { WishKind, type Wish } from '@voyager/grpc-client';

import type { WishPageWork } from './useWishPage';
import { shownPart } from './wishEdits';
import { canHavePosition, canHaveTiming, isAttachable, kindMessageId, WISH_KINDS } from './wishKinds';
import { WishPart } from './WishPart';
import { WishTexts } from './WishTexts';
import { hasTiming } from './wishTiming';

export interface WishIdentityFieldsProps {
  readonly work: WishPageWork;
  /** The wishes attached to it now. */
  readonly attached: readonly Wish[];
}

export function WishIdentityFields({ work, attached }: WishIdentityFieldsProps) {
  const { l10n } = useLocalization();
  const { wish, edits } = work;
  const kind = shownPart(wish, edits, 'kind');
  const warnings = [
    wish.destinationId !== '' && !isAttachable(kind) && 'wishes-change-detaches-itself',
    wish.position !== undefined && !canHavePosition(kind) && 'wishes-change-removes-position',
    hasTiming(wish) && !canHaveTiming(kind) && 'wishes-change-removes-timing',
  ].filter((messageId) => messageId !== false);

  return (
    <>
      <WishPart work={work} name="text" now={wish.text}>
        <Field label={l10n.getString('wishes-text')} required>
          <Input
            value={shownPart(wish, edits, 'text')}
            onChange={(_, { value }) => {
              work.edit('text', value);
            }}
          />
        </Field>
      </WishPart>
      <WishPart work={work} name="kind" now={l10n.getString(kindMessageId(wish.kind))}>
        <Field label={l10n.getString('wishes-kind')}>
          <Select
            value={String(kind)}
            onChange={(_, { value }) => {
              work.edit('kind', WISH_KINDS.find((candidate) => String(candidate) === value) ?? WishKind.UNSPECIFIED);
            }}
          >
            {WISH_KINDS.map((candidate) => (
              <option key={candidate} value={String(candidate)}>
                {l10n.getString(kindMessageId(candidate))}
              </option>
            ))}
          </Select>
        </Field>
        {kind !== WishKind.DESTINATION && attached.length > 0 && (
          <MessageBar intent="warning" layout="multiline">
            <MessageBarBody>
              {l10n.getString('wishes-change-detaches-attached')}
              <WishTexts wishes={attached} />
            </MessageBarBody>
          </MessageBar>
        )}
        {warnings.map((messageId) => (
          <MessageBar key={messageId} intent="warning" layout="multiline">
            <MessageBarBody>{l10n.getString(messageId)}</MessageBarBody>
          </MessageBar>
        ))}
      </WishPart>
    </>
  );
}
