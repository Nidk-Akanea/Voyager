import { describe, expect, it } from 'vitest';

import { UserGestures } from './userGestures';

function gestures() {
  const clock = { now: 1_000 };
  return { clock, page: new UserGestures({ buttons: ['left'], keys: ['Enter', ' '], now: () => clock.now }) };
}

const key = (values = {}) => ({ type: 'keyDown', key: ' ', isAutoRepeat: false, ...values });

describe('UserGestures', () => {
  it('counts a click, a key and a tap, once each', () => {
    const { page } = gestures();
    const make = [
      () => {
        page.onMouse({ type: 'mouseUp', button: 'left' });
      },
      () => {
        page.onKey(key());
      },
      () => {
        page.onKey(key({ key: 'Enter' }));
      },
      () => {
        page.onTap();
      },
    ];
    for (const gesture of make) {
      gesture();
      expect(page.take()).toBe(true);
      expect(page.take()).toBe(false);
    }
  });

  it('ignores every other action', () => {
    const { page } = gestures();

    page.onMouse({ type: 'mouseUp', button: 'right' });
    page.onMouse({ type: 'mouseMove' });
    page.onMouse({ type: 'mouseDown', button: 'left' });
    page.onKey(key({ key: 'a' }));
    page.onKey(key({ type: 'keyUp' }));
    page.onKey(key({ isAutoRepeat: true }));

    expect(page.take()).toBe(false);
  });

  it('forgets a gesture after two seconds', () => {
    const { page, clock } = gestures();
    page.onTap();
    clock.now += 2_001;

    expect(page.take()).toBe(false);
  });
});
