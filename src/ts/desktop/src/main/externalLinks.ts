// Opens the web pages the user clicks in their own browser, never in the app (spec of the details of a wish, "Les liens",
// rule 4). A module of a plugin runs in the page too, and could ask for an address of its own when the user clicks or
// types: to send away what it reads, or to start another program. So only web pages open, and the app itself, out of reach
// of the page, asks the user first: for each new site, and whenever it did not see them follow a link, as with some
// assistive tools.

/** The longest wait between what the user does and the page asking for the opening: a busy page answers late. */
const MAXIMUM_DELAY_MS = 2000;

/** How long the page can ask nothing by itself after the user refused: they must stay in control of the app. */
const PAUSE_AFTER_REFUSAL_MS = 30_000;

/** The longest address Windows gives to a browser (Electron, `shell.openExternal`). */
const MAXIMUM_ADDRESS_LENGTH = 2081;

/**
 * Reads the address to give to the browser; undefined for anything but a web page, for an address that is too long, and
 * for one that holds a user name or a password, which can hide the site it leads to.
 */
export function readWebAddress(text: string): URL | undefined {
  const url = URL.parse(text);
  if (url === null || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
    return undefined;
  }
  return url.username === '' && url.password === '' && url.href.length <= MAXIMUM_ADDRESS_LENGTH ? url : undefined;
}

/** What the user did with the mouse, as Electron's `before-mouse-event` tells it. */
export interface MouseAction {
  readonly type: string;
  readonly button?: string;
}

/** What the user did with the keyboard, as Electron's `before-input-event` tells it. */
export interface KeyAction {
  readonly type: string;
  readonly key: string;
  readonly isAutoRepeat: boolean;
}

export interface ExternalLinksOptions {
  /** Asks the user whether to open an address; false when they refuse. */
  readonly confirm: (address: URL) => Promise<boolean>;
  /** Gives an address to the browser of the user. */
  readonly openInBrowser: (address: string) => Promise<void>;
  /** Never receives an address: it is personal data. */
  readonly log: { readonly warn: (message: string) => void };
  /** The time now, in milliseconds. */
  readonly now: () => number;
}

/** The links of one page, which shows one server: the sites the user accepts there say nothing of the other servers. */
export class ExternalLinks {
  readonly #options: ExternalLinksOptions;
  /** The sites the user accepted since the app started. */
  readonly #acceptedSites = new Set<string>();
  #followedAt: number | undefined;
  #refusedAt: number | undefined;
  #asking = false;
  #refusalLogged = false;

  public constructor(options: ExternalLinksOptions) {
    this.#options = options;
  }

  /** Notes a click with the button that follows a link, or that opens it in another tab. */
  public onMouse({ type, button }: MouseAction): void {
    if (type === 'mouseUp' && (button === 'left' || button === 'middle')) {
      this.#followedAt = this.#options.now();
    }
  }

  /** Notes the key that follows a link; held down, it counts once. */
  public onKey({ type, key, isAutoRepeat }: KeyAction): void {
    if (type === 'keyDown' && key === 'Enter' && !isAutoRepeat) {
      this.#followedAt = this.#options.now();
    }
  }

  /** Notes a tap on a touch screen, which makes no click of the mouse. */
  public onTap(): void {
    this.#followedAt = this.#options.now();
  }

  /** Opens an address the page asks for in the browser, once the user accepts it; or does nothing. */
  public async open(text: string): Promise<void> {
    const { log, openInBrowser } = this.#options;
    const address = readWebAddress(text);
    const followed = this.#takeFollowing();
    if (address === undefined || this.#asking || (!followed && this.#isPaused())) {
      this.#logRefusal();
      return;
    }
    try {
      if (!followed || !this.#acceptedSites.has(address.origin)) {
        if (!(await this.#ask(address))) {
          this.#refusedAt = this.#options.now();
          return;
        }
        this.#acceptedSites.add(address.origin);
      }
      await openInBrowser(address.href);
    } catch {
      // Without the error: its message may hold the address.
      log.warn('A web page could not be opened in the browser of the user.');
    }
  }

  /** Asks the user; one question at a time. */
  async #ask(address: URL): Promise<boolean> {
    this.#asking = true;
    try {
      return await this.#options.confirm(address);
    } finally {
      this.#asking = false;
    }
  }

  #isPaused(): boolean {
    return this.#refusedAt !== undefined && this.#options.now() - this.#refusedAt < PAUSE_AFTER_REFUSAL_MS;
  }

  /** Whether the user just followed something; each click counts for one page. */
  #takeFollowing(): boolean {
    const followedAt = this.#followedAt;
    this.#followedAt = undefined;
    return followedAt !== undefined && this.#options.now() - followedAt <= MAXIMUM_DELAY_MS;
  }

  /** Once for each page: a module that keeps asking must not push the rest out of the log. */
  #logRefusal(): void {
    if (!this.#refusalLogged) {
      this.#refusalLogged = true;
      this.#options.log.warn('The page asked to open an address that is not allowed, or asked too often.');
    }
  }
}
