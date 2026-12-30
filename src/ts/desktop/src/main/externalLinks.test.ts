import { describe, expect, it, vi } from 'vitest';

import { ExternalLinks, readWebAddress, type ExternalLinksOptions } from './externalLinks';

const ADDRESS = 'https://example.org/kayak';
const CLICK = { type: 'mouseUp', button: 'left' };
const ENTER = { type: 'keyDown', key: 'Enter', isAutoRepeat: false };

function links() {
  const clock = { now: 1_000 };
  const warn = vi.fn<(message: string) => void>();
  const confirm = vi.fn<ExternalLinksOptions['confirm']>().mockResolvedValue(true);
  const openInBrowser = vi.fn<ExternalLinksOptions['openInBrowser']>().mockResolvedValue(undefined);
  const page = new ExternalLinks({ confirm, openInBrowser, log: { warn }, now: () => clock.now });
  return { clock, warn, confirm, openInBrowser, page };
}

/** An answer the test gives when it wants. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

describe('readWebAddress', () => {
  it.each([
    [ADDRESS, ADDRESS],
    ['HTTP://Example.org', 'http://example.org/'],
    ['https://example.org/été', 'https://example.org/%C3%A9t%C3%A9'],
  ])('gives the address of a web page: %s', (text, expected) => {
    expect(readWebAddress(text)?.href).toBe(expected);
  });

  it.each([
    '',
    'about:blank',
    'exemple',
    'file:///C:/Windows/System32/calc.exe',
    'javascript:alert(1)',
    'data:text/html,hello',
    'voyager://app/index.html',
    'ms-settings:privacy',
    String.raw`\\example.org\share`,
    'https://member:secret@example.org',
    'https://example.org@other.example',
  ])('refuses anything else: %s', (text) => {
    expect(readWebAddress(text)).toBeUndefined();
  });

  it('refuses an address too long for a browser', () => {
    expect(readWebAddress(`https://example.org/${'a'.repeat(2061)}`)).toBeDefined();
    expect(readWebAddress(`https://example.org/${'a'.repeat(2062)}`)).toBeUndefined();
  });
});

describe('ExternalLinks', () => {
  it('opens in the browser what the user clicks, once they accept its site', async () => {
    const { page, confirm, openInBrowser } = links();

    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);

    expect(confirm.mock.calls.map(([address]) => address.href)).toEqual([ADDRESS]);
    expect(openInBrowser).toHaveBeenCalledExactlyOnceWith(ADDRESS);
  });

  it('also opens with the middle button and the Enter key', async () => {
    const { page, openInBrowser } = links();

    page.gestures.onMouse({ type: 'mouseUp', button: 'middle' });
    await page.open(ADDRESS);
    page.gestures.onKey(ENTER);
    await page.open(ADDRESS);

    expect(openInBrowser).toHaveBeenCalledTimes(2);
  });

  it('asks once for each site', async () => {
    const { page, confirm, openInBrowser } = links();

    for (const address of [ADDRESS, 'https://example.org/prices', 'https://example.com', 'http://example.org']) {
      page.gestures.onMouse(CLICK);
      await page.open(address);
    }

    expect(confirm.mock.calls.map(([address]) => address.origin)).toEqual([
      'https://example.org',
      'https://example.com',
      'http://example.org',
    ]);
    expect(openInBrowser).toHaveBeenCalledTimes(4);
  });

  it('opens nothing when the user refuses, and asks again the next time', async () => {
    const { page, confirm, openInBrowser } = links();
    confirm.mockResolvedValue(false);

    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);
    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);

    expect(confirm).toHaveBeenCalledTimes(2);
    expect(openInBrowser).not.toHaveBeenCalled();
  });

  it('asks one question at a time', async () => {
    const { page, confirm, openInBrowser } = links();
    const answered = deferred<boolean>();
    confirm.mockReturnValueOnce(answered.promise);

    page.gestures.onMouse(CLICK);
    const first = page.open(ADDRESS);
    page.gestures.onMouse(CLICK);
    await page.open('https://example.com');
    answered.resolve(true);
    await first;

    expect(confirm).toHaveBeenCalledOnce();
    expect(openInBrowser).toHaveBeenCalledExactlyOnceWith(ADDRESS);
  });

  it('keeps one question at a time while another page is being opened', async () => {
    const { page, confirm, openInBrowser } = links();
    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);
    const opened = deferred<undefined>();
    const answered = deferred<boolean>();
    openInBrowser.mockReturnValueOnce(opened.promise);
    confirm.mockReturnValueOnce(answered.promise);

    page.gestures.onMouse(CLICK);
    const opening = page.open(ADDRESS);
    const asking = page.open('https://example.com');
    opened.resolve(undefined);
    await opening;
    await page.open('https://example.net');
    expect(confirm).toHaveBeenCalledTimes(2);

    answered.resolve(false);
    await asking;
  });

  it('asks each time for what it did not see the user follow, even of a site already accepted', async () => {
    const { page, confirm, openInBrowser, clock } = links();
    page.gestures.onTap();
    await page.open(ADDRESS);
    expect(confirm).toHaveBeenCalledTimes(1);

    const notFollowing = [
      () => undefined,
      () => {
        page.gestures.onMouse({ type: 'mouseDown', button: 'left' });
      },
      () => {
        page.gestures.onMouse({ type: 'mouseUp', button: 'right' });
      },
      () => {
        page.gestures.onKey({ ...ENTER, key: 'a' });
      },
      () => {
        page.gestures.onKey({ ...ENTER, isAutoRepeat: true });
      },
      () => {
        page.gestures.onKey({ ...ENTER, type: 'keyUp' });
      },
      () => {
        page.gestures.onMouse(CLICK);
        clock.now += 2_001;
      },
    ];
    for (const act of notFollowing) {
      act();
      await page.open(ADDRESS);
    }

    expect(confirm).toHaveBeenCalledTimes(1 + notFollowing.length);
    expect(openInBrowser).toHaveBeenCalledTimes(1 + notFollowing.length);
  });

  it('opens one page for each click without asking', async () => {
    const { page, confirm } = links();
    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);

    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);
    expect(confirm).toHaveBeenCalledTimes(1);

    await page.open('https://example.org/other');
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('lets the page ask nothing by itself for a while after a refusal', async () => {
    const { page, confirm, clock } = links();
    confirm.mockResolvedValue(false);

    await page.open(ADDRESS);
    await page.open(ADDRESS);
    expect(confirm).toHaveBeenCalledTimes(1);

    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);
    expect(confirm).toHaveBeenCalledTimes(2);

    clock.now += 30_000;
    await page.open(ADDRESS);
    expect(confirm).toHaveBeenCalledTimes(3);
  });

  it('writes no address to the log, and says a refusal once', async () => {
    const { page, warn, openInBrowser } = links();
    openInBrowser.mockRejectedValue(new Error(`Cannot open ${ADDRESS}`));

    await page.open('file:///C:/example.org.txt');
    await page.open('file:///C:/example.org.txt');
    page.gestures.onMouse(CLICK);
    await page.open(ADDRESS);

    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('example.org');
  });
});
