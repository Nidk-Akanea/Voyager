import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ANSWER_TIMEOUT_MS, CloseGuard, type GuardedPage } from './closeGuard';

const page = (id: number): GuardedPage => ({ id, isDestroyed: () => false });
const HOME = page(1);
const FRIENDS = page(2);

function guardOf(shown = HOME) {
  const asked: number[] = [];
  const closeWindow = vi.fn();
  const onNoAnswer = vi.fn();
  const guard = new CloseGuard({
    closeWindow,
    ask: ({ id }) => asked.push(id),
    shownPage: () => shown.id,
    onNoAnswer,
  });
  return { guard, asked, closeWindow, onNoAnswer };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('CloseGuard', () => {
  it('lets the window close when nothing is unsaved, or no longer', () => {
    const { guard, asked } = guardOf();
    expect(guard.onClosing()).toBe(true);
    guard.setUnsavedChanges(HOME, true);
    guard.setUnsavedChanges(HOME, false);
    expect(guard.onClosing()).toBe(true);
    expect(asked).toEqual([]);
  });

  it('holds the window while the page asks the user, for as long as they need', () => {
    const { guard, asked, closeWindow } = guardOf();
    guard.setUnsavedChanges(HOME, true);

    expect(guard.onClosing()).toBe(false);
    guard.acknowledge(HOME);
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS * 100);
    expect(asked).toEqual([1]);
    expect(closeWindow).not.toHaveBeenCalled();

    guard.release(HOME);
    expect(closeWindow).toHaveBeenCalledOnce();
    expect(guard.onClosing()).toBe(true);
  });

  it('closes the window when the page does not answer', () => {
    const { guard, closeWindow, onNoAnswer } = guardOf();
    guard.setUnsavedChanges(HOME, true);
    guard.onClosing();

    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS - 1);
    expect(closeWindow).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);

    expect(closeWindow).toHaveBeenCalledOnce();
    expect(onNoAnswer).toHaveBeenCalledOnce();
    expect(guard.onClosing()).toBe(true);
  });

  it('asks each page in turn, the one shown first, and all again when the user stayed', () => {
    const { guard, asked, closeWindow } = guardOf(FRIENDS);
    guard.setUnsavedChanges(HOME, true);
    guard.setUnsavedChanges(FRIENDS, true);

    guard.onClosing();
    guard.acknowledge(FRIENDS);
    guard.release(FRIENDS);
    guard.acknowledge(HOME);
    expect(asked).toEqual([2, 1]);
    expect(closeWindow).not.toHaveBeenCalled();

    // They stay on the second one, then close the window again.
    expect(guard.onClosing()).toBe(false);
    guard.release(FRIENDS);
    guard.release(HOME);
    expect(asked).toEqual([2, 1, 2, 1]);
    expect(closeWindow).toHaveBeenCalledOnce();
  });

  it('lets only the page that was asked close the window', () => {
    const { guard, closeWindow } = guardOf();
    guard.setUnsavedChanges(HOME, true);
    guard.release(HOME);
    guard.onClosing();
    guard.acknowledge(FRIENDS);
    guard.release(FRIENDS);
    expect(closeWindow).not.toHaveBeenCalled();
  });

  it('asks no page that is gone, and closes nothing once the window is', () => {
    const { guard, closeWindow } = guardOf();
    guard.setUnsavedChanges({ id: 3, isDestroyed: () => true }, true);
    expect(guard.onClosing()).toBe(true);

    guard.setUnsavedChanges(HOME, true);
    guard.onClosing();
    guard.dispose();
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS);
    expect(closeWindow).not.toHaveBeenCalled();
  });
});
