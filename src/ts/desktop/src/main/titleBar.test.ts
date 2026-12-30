import { describe, expect, it } from 'vitest';

import { titleBarOverlay } from './titleBar';

describe('titleBarOverlay', () => {
  it('lets the page show through behind the buttons', () => {
    expect(titleBarOverlay({ dark: false, contrastText: undefined }).color).toBe('#00000000');
  });

  it('draws the buttons in the colour of the text of the page', () => {
    expect(titleBarOverlay({ dark: false, contrastText: undefined }).symbolColor).toBe('#242424');
    expect(titleBarOverlay({ dark: true, contrastText: undefined }).symbolColor).toBe('#ffffff');
  });

  it('follows the contrast theme of Windows when there is one', () => {
    expect(titleBarOverlay({ dark: false, contrastText: '#ffff00' }).symbolColor).toBe('#ffff00');
  });
});
