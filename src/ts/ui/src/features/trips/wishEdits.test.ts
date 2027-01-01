import { create } from '@bufbuild/protobuf';
import { describe, expect, it } from 'vitest';

import { WishKind, WishSchema, type Wish } from '@voyager/grpc-client';

import {
  afterReading,
  editItem,
  editPart,
  isItemInConflict,
  isPartInConflict,
  itemsToSave,
  keepMyItem,
  keepMyPart,
  NO_EDITS,
  partsToSave,
  shownPart,
} from './wishEdits';

const wishOf = (values: Partial<Pick<Wish, 'text' | 'kind'>> = {}, linkName = 'Horaires') =>
  create(WishSchema, {
    wishId: 'w1',
    text: 'Kayak',
    kind: WishKind.ACTIVITY,
    links: [{ linkId: 'l1', address: 'https://example.org/', name: linkName }],
    ...values,
  });
const READ = wishOf();
const ADDRESS = 'https://example.org/';

describe('wishEdits', () => {
  it('has nothing to save once a part is back to what it was, or differs only by spaces', () => {
    const edits = editPart(READ, NO_EDITS, 'text', 'Kayak ');
    expect(shownPart(READ, edits, 'text')).toBe('Kayak ');
    expect(partsToSave(READ, edits)).toEqual([]);
    expect(partsToSave(READ, editPart(READ, edits, 'text', 'Kayak de mer'))).toEqual(['text']);
    expect(editPart(READ, edits, 'text', 'Kayak').parts.text).toBeUndefined();
  });

  it('follows the other members for what the user did not touch', () => {
    const edits = editPart(READ, NO_EDITS, 'text', 'Mine');
    const now = wishOf({ kind: WishKind.LODGING });
    expect(shownPart(now, edits, 'kind')).toBe(WishKind.LODGING);
    expect(isPartInConflict(now, edits, 'text')).toBe(false);
  });

  it('sees a conflict only when the other member wrote something else, until the user chooses', () => {
    const edits = editPart(READ, NO_EDITS, 'text', 'Mine');
    expect(isPartInConflict(wishOf({ text: 'Mine' }), edits, 'text')).toBe(false);
    const now = wishOf({ text: 'Theirs' });
    expect(isPartInConflict(now, edits, 'text')).toBe(true);
    const kept = keepMyPart(now, edits, 'text');
    expect(isPartInConflict(now, kept, 'text')).toBe(false);
    expect(kept.parts.text).toEqual({ read: 'Theirs', wanted: 'Mine' });
  });

  it('saves only what the type shown has', () => {
    const edits = editPart(READ, NO_EDITS, 'position', '1, 2');
    expect(partsToSave(READ, edits)).toEqual(['position']);
    expect(partsToSave(READ, editPart(READ, edits, 'kind', WishKind.THEME))).toEqual(['kind']);
  });

  it('drops what the wish now holds, and gives the same object when nothing changes', () => {
    const edits = editPart(READ, NO_EDITS, 'text', 'Mine');
    expect(afterReading(READ, edits)).toBe(edits);
    expect(afterReading(wishOf({ text: 'Mine' }), edits).parts.text).toBeUndefined();
  });

  it('waits for the user to remove an item another member changed, and ignores one already gone', () => {
    const edits = editItem(READ, NO_EDITS, 'links', 'l1', undefined);
    const now = wishOf({}, 'Theirs');
    expect(isItemInConflict(READ, edits, 'links', 'l1')).toBe(false);
    expect(isItemInConflict(now, edits, 'links', 'l1')).toBe(true);
    expect(isItemInConflict(now, keepMyItem(now, edits, 'links', 'l1'), 'links', 'l1')).toBe(false);
    expect(itemsToSave(now, edits, 'links')).toHaveLength(1);
    expect(itemsToSave(create(WishSchema, { wishId: 'w1' }), edits, 'links')).toEqual([]);
  });

  it('adds nothing for a link left empty, and corrects one that was added after all', () => {
    const empty = editItem(READ, NO_EDITS, 'links', 'l2', { address: '', name: ' ' });
    expect(itemsToSave(READ, empty, 'links')).toEqual([]);

    const nothing = create(WishSchema, { wishId: 'w1' });
    const added = editItem(nothing, NO_EDITS, 'links', 'l1', { address: ADDRESS, name: 'Prix' });
    expect(afterReading(READ, added).items.links.get('l1')).toEqual({
      read: { address: ADDRESS, name: 'Horaires' },
      wanted: { address: ADDRESS, name: 'Prix' },
    });
  });
});
