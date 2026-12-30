// @vitest-environment jsdom
import { tokens } from '@fluentui/react-components';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SystemShell } from './SystemShell';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** What the system asks for, and a way to change it, as a browser tells it. */
function systemTheme(dark: boolean) {
  const query = Object.assign(new EventTarget(), { matches: dark });
  vi.stubGlobal('matchMedia', () => query);
  return {
    change: (nowDark: boolean) => {
      query.matches = nowDark;
      query.dispatchEvent(new Event('change'));
    },
  };
}

const LIGHT_BACKGROUND = '#ffffff';
const DARK_BACKGROUND = '#292929';

/** The colour of the page behind the text, from the theme around it. */
function pageBackground(): string {
  const variable = /var\((.+)\)/.exec(tokens.colorNeutralBackground1)?.[1] ?? '';
  const provider = screen.getByText('Page').closest('.fui-FluentProvider');
  return provider === null ? '' : getComputedStyle(provider).getPropertyValue(variable);
}

describe('SystemShell', () => {
  it('draws the page in the theme of the system, and follows it when it changes', () => {
    const system = systemTheme(false);
    render(
      <SystemShell locale="fr">
        <p>Page</p>
      </SystemShell>,
    );
    expect(pageBackground()).toBe(LIGHT_BACKGROUND);

    act(() => {
      system.change(true);
    });

    expect(pageBackground()).toBe(DARK_BACKGROUND);
  });
});
