// @vitest-environment jsdom
import { tokens } from '@fluentui/react-components';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Backdrop } from '@voyager/grpc-client';

import { SystemShell } from '../SystemShell';
import { WindowFrame } from '../WindowFrame';
import { useWindowAmbience, type Ambience } from './ambienceContext';
import type { BackdropPalette } from './backdropPalette';
import { readBackdrop } from './readBackdrop';

vi.mock('./readBackdrop', () => ({ readBackdrop: vi.fn() }));

const USUAL_BUTTON = '#0f6cbd';
const PALETTE: BackdropPalette = { tint: { hue: 2.4, chroma: 0.12 }, mostVisible: { light: 0.8, dark: 0.4 } };

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  vi.mocked(readBackdrop).mockReset().mockResolvedValue(PALETTE);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Screen({ ambience }: { readonly ambience: Ambience | undefined }) {
  useWindowAmbience(ambience);
  return <p>Page</p>;
}

function page(ambience: Ambience | undefined) {
  return (
    <SystemShell locale="fr">
      <WindowFrame>
        <Screen ambience={ambience} />
      </WindowFrame>
    </SystemShell>
  );
}

function buttonColor(): string {
  const variable = /var\((.+)\)/.exec(tokens.colorBrandBackground)?.[1] ?? '';
  const provider = screen.getByText('Page').closest('.fui-FluentProvider');
  return provider === null ? '' : getComputedStyle(provider).getPropertyValue(variable);
}

describe('useWindowAmbience', () => {
  it('shows the image as much as asked, within what reading allows, and takes its colors', async () => {
    render(page({ backdrop: Backdrop.MOUNTAIN, presence: 50 }));

    const image = await screen.findByTestId('window-backdrop');
    expect(image.style.backgroundImage).toContain('mountain.webp');
    expect(Number(image.style.opacity)).toBeCloseTo(0.4);
    expect(buttonColor()).not.toBe(USUAL_BUTTON);
  });

  it('shows no image at 0 %, and keeps its colors', async () => {
    render(page({ backdrop: Backdrop.MOUNTAIN, presence: 0 }));

    await waitFor(() => {
      expect(buttonColor()).not.toBe(USUAL_BUTTON);
    });
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
  });

  it('goes back to the usual look once the screen has no ambience', async () => {
    const { rerender } = render(page({ backdrop: Backdrop.MOUNTAIN, presence: 50 }));
    await screen.findByTestId('window-backdrop');

    rerender(page(undefined));

    expect(screen.queryByTestId('window-backdrop')).toBeNull();
    expect(buttonColor()).toBe(USUAL_BUTTON);
  });

  it('keeps the image on screen until the next one is ready', async () => {
    const { rerender } = render(page({ backdrop: Backdrop.MOUNTAIN, presence: 50 }));
    await screen.findByTestId('window-backdrop');
    let finish: (palette: BackdropPalette) => void = () => undefined;
    vi.mocked(readBackdrop).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );

    rerender(page({ backdrop: Backdrop.CITY, presence: 50 }));
    expect(screen.getByTestId('window-backdrop').style.backgroundImage).toContain('mountain.webp');

    finish(PALETTE);
    await waitFor(() => {
      expect(screen.getByTestId('window-backdrop').style.backgroundImage).toContain('city.webp');
    });
  });

  it('stays plain and usable when the image cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(readBackdrop).mockRejectedValue(new Error('unreadable'));

    render(page({ backdrop: Backdrop.MOUNTAIN, presence: 50 }));

    await waitFor(() => {
      expect(warn).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
    expect(buttonColor()).toBe(USUAL_BUTTON);
  });

  it('stays plain for an image this version does not have', () => {
    render(page({ backdrop: Backdrop.UNSPECIFIED, presence: 50 }));

    expect(readBackdrop).not.toHaveBeenCalled();
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
  });
});
