// @vitest-environment jsdom
import { tokens } from '@fluentui/react-components';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Backdrop } from '@voyager/grpc-client';

import { SystemShell } from '../SystemShell';
import { WindowFrame } from '../WindowFrame';
import { useWindowAmbience, type Ambience } from './ambienceContext';
import { collectionImage } from './backdropCollection';
import type { BackdropPalette } from './backdropPalette';
import { readBackdrop } from './readBackdrop';

vi.mock('./readBackdrop', () => ({ readBackdrop: vi.fn() }));

const MOUNTAIN = collectionImage(Backdrop.MOUNTAIN);
const CITY = collectionImage(Backdrop.CITY);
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
    render(page({ image: MOUNTAIN, presence: 50 }));

    const image = await screen.findByTestId('window-backdrop');
    expect(image.style.backgroundImage).toContain('mountain.webp');
    expect(Number(image.style.opacity)).toBeCloseTo(0.4);
    expect(buttonColor()).not.toBe(USUAL_BUTTON);
  });

  it('shows no image at 0 %, and keeps its colors', async () => {
    render(page({ image: MOUNTAIN, presence: 0 }));

    await waitFor(() => {
      expect(buttonColor()).not.toBe(USUAL_BUTTON);
    });
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
  });

  it('goes back to the usual look once the screen has no ambience', async () => {
    const { rerender } = render(page({ image: MOUNTAIN, presence: 50 }));
    await screen.findByTestId('window-backdrop');

    rerender(page(undefined));

    expect(screen.queryByTestId('window-backdrop')).toBeNull();
    expect(buttonColor()).toBe(USUAL_BUTTON);
  });

  it('shows the ambience of the window while the screen has none', async () => {
    const window = (ambience: Ambience | undefined) => (
      <SystemShell locale="fr" defaultAmbience={{ image: CITY, presence: 100 }}>
        <WindowFrame>
          <Screen ambience={ambience} />
        </WindowFrame>
      </SystemShell>
    );
    const imageFile = () => screen.queryByTestId('window-backdrop')?.style.backgroundImage;
    const { rerender } = render(window(undefined));
    await expect.poll(imageFile).toContain('city.webp');

    rerender(window({ image: MOUNTAIN, presence: 50 }));
    await expect.poll(imageFile).toContain('mountain.webp');

    rerender(window(undefined));
    await expect.poll(imageFile).toContain('city.webp');
  });

  it('keeps the image on screen until the next one is ready', async () => {
    const { rerender } = render(page({ image: MOUNTAIN, presence: 50 }));
    await screen.findByTestId('window-backdrop');
    let finish: (palette: BackdropPalette) => void = () => undefined;
    vi.mocked(readBackdrop).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );

    rerender(page({ image: CITY, presence: 50 }));
    expect(screen.getByTestId('window-backdrop').style.backgroundImage).toContain('mountain.webp');

    finish(PALETTE);
    await waitFor(() => {
      expect(screen.getByTestId('window-backdrop').style.backgroundImage).toContain('city.webp');
    });
  });

  it('stays plain and usable when the image cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(readBackdrop).mockRejectedValue(new Error('unreadable'));

    render(page({ image: MOUNTAIN, presence: 50 }));

    await waitFor(() => {
      expect(warn).toHaveBeenCalled();
    });
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
    expect(buttonColor()).toBe(USUAL_BUTTON);
  });

  it('stays plain for an image this version does not have', () => {
    render(page({ image: collectionImage(Backdrop.UNSPECIFIED), presence: 50 }));

    expect(readBackdrop).not.toHaveBeenCalled();
    expect(screen.queryByTestId('window-backdrop')).toBeNull();
  });

  it('stays plain while the first image is on its way, and keeps the one on screen while another is', async () => {
    const { rerender } = render(page({ image: 'loading', presence: 50 }));
    expect(screen.queryByTestId('window-backdrop')).toBeNull();

    rerender(page({ image: MOUNTAIN, presence: 50 }));
    await screen.findByTestId('window-backdrop');
    rerender(page({ image: 'loading', presence: 50 }));

    expect(screen.getByTestId('window-backdrop').style.backgroundImage).toContain('mountain.webp');
  });

  it('never writes the content of a picture of the group to the log', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(readBackdrop).mockRejectedValue(new Error('unreadable'));

    render(page({ image: { id: 'picture-1', url: 'data:image/webp;base64,c2VjcmV0' }, presence: 50 }));

    await waitFor(() => {
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('picture-1'), 'unreadable');
    });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('base64');
  });
});
