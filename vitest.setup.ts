import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom has no ResizeObserver, which some Fluent UI components (MessageBar) need to lay themselves out.
const environment: Partial<Pick<typeof globalThis, 'ResizeObserver'>> = globalThis;
environment.ResizeObserver ??= class {
  observe(): void {
    // Nothing to observe: jsdom does not lay out the page.
  }
  unobserve(): void {
    // Nothing to stop observing.
  }
  disconnect(): void {
    // Nothing to disconnect.
  }
};

// Nor an IntersectionObserver: everything is on screen, as far as a test knows.
const screenWatcher: Partial<Pick<typeof globalThis, 'IntersectionObserver'>> = globalThis;
screenWatcher.IntersectionObserver ??= class implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly scrollMargin = '';
  readonly thresholds = [];
  readonly #callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.#callback = callback;
  }
  observe(target: Element): void {
    this.#callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this);
  }
  unobserve(): void {
    // Nothing to stop observing.
  }
  disconnect(): void {
    // Nothing to disconnect.
  }
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
};

// Unmounts what each React test rendered, so tests do not see each other's screens.
afterEach(() => {
  cleanup();
});
