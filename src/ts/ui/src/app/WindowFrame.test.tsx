// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { InTitleBar } from './InTitleBar';
import { ShellProviders } from './ShellProviders';
import { WindowFrame } from './WindowFrame';

afterEach(cleanup);

function renderFrame(screenShown: ReactNode) {
  render(
    <ShellProviders locale="fr">
      <WindowFrame>{screenShown}</WindowFrame>
    </ShellProviders>,
  );
}

describe('WindowFrame', () => {
  it('has a title bar, with the name of the app, whatever the screen', () => {
    renderFrame(<p>Connecting</p>);

    expect(within(screen.getByRole('banner')).getByText('Voyager')).toBeTruthy();
    expect(within(screen.getByRole('banner')).queryByText('Connecting')).toBeNull();
    expect(screen.getByText('Connecting')).toBeTruthy();
  });

  it('draws in the title bar what a screen puts there', () => {
    renderFrame(
      <>
        <InTitleBar part="pages">
          <button>Trips</button>
        </InTitleBar>
        <InTitleBar part="server">
          <button>friends</button>
        </InTitleBar>
        <button>Open</button>
      </>,
    );

    const bar = within(screen.getByRole('banner'));
    expect(bar.getAllByRole('button').map((button) => button.textContent)).toEqual(['Trips', 'friends']);
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
  });

  it('draws them in place for a screen without a window around it', () => {
    render(
      <InTitleBar part="pages">
        <button>Trips</button>
      </InTitleBar>,
    );

    expect(screen.getByRole('button', { name: 'Trips' })).toBeTruthy();
  });
});
