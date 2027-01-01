// Before the window closes, the page that holds something not saved asks the user what to do with it (spec of the design,
// "La page d'une envie", "Cas limites"). A page that does not answer never keeps the window open: the button of Windows
// always closes it ("La fenêtre", rule 2).

/** How long the page has to say that it asks the user. */
export const ANSWER_TIMEOUT_MS = 2000;

/** The part of a page this module uses: the web contents of a view in the app, a fake in tests. */
export interface GuardedPage {
  readonly id: number;
  isDestroyed(): boolean;
}

export interface CloseGuardOptions<Page extends GuardedPage> {
  /** Closes the window for good: `onClosing` then lets it. */
  readonly closeWindow: () => void;
  /** Shows a page, and asks it to ask the user. */
  readonly ask: (page: Page) => void;
  /** The page shown, asked first; undefined for none. */
  readonly shownPage: () => number | undefined;
  /** A page did not answer in time: the window closes, and what it held is lost. */
  readonly onNoAnswer: () => void;
}

export class CloseGuard<Page extends GuardedPage> {
  readonly #options: CloseGuardOptions<Page>;
  /** The pages that hold something not saved. */
  readonly #holding = new Map<number, Page>();
  /** Those whose user said, since they last closed the window, that it can close. */
  readonly #released = new Set<number>();
  #asked: number | undefined;
  #timer: NodeJS.Timeout | undefined;
  #isClosing = false;

  public constructor(options: CloseGuardOptions<Page>) {
    this.#options = options;
  }

  /** A page says whether it holds something not saved. */
  public setUnsavedChanges(page: Page, hasUnsavedChanges: boolean): void {
    if (hasUnsavedChanges) {
      this.#holding.set(page.id, page);
    } else {
      this.#holding.delete(page.id);
    }
  }

  /** The user closes the window: says whether it can close now. */
  public onClosing(): boolean {
    if (this.#isClosing) {
      return true;
    }
    // They may have stayed the last time: every page is asked again.
    this.#released.clear();
    return !this.#askNext();
  }

  /** The page asks the user: it takes the time they need. */
  public acknowledge(page: Page): void {
    if (page.id === this.#asked) {
      clearTimeout(this.#timer);
    }
  }

  /** The user said, on the page that was asked, that the window can close. */
  public release(page: Page): void {
    if (page.id !== this.#asked) {
      return;
    }
    clearTimeout(this.#timer);
    this.#released.add(page.id);
    if (!this.#askNext()) {
      this.#close();
    }
  }

  /** The window is gone. */
  public dispose(): void {
    clearTimeout(this.#timer);
  }

  /** Asks the next page that holds something; false when none does. */
  #askNext(): boolean {
    clearTimeout(this.#timer);
    const pages = [...this.#holding.values()].filter((page) => !page.isDestroyed() && !this.#released.has(page.id));
    const shownId = this.#options.shownPage();
    const next = pages.find((page) => page.id === shownId) ?? pages[0];
    this.#asked = next?.id;
    if (next === undefined) {
      return false;
    }
    this.#timer = setTimeout(() => {
      this.#options.onNoAnswer();
      this.#close();
    }, ANSWER_TIMEOUT_MS);
    this.#options.ask(next);
    return true;
  }

  #close(): void {
    this.#isClosing = true;
    this.#options.closeWindow();
  }
}
