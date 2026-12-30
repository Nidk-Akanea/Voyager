// What the user really did in a page, as Electron tells it: a script of the page, such as a module of a plugin, cannot
// make these events. So the app knows whether the page asks for something because the user just used a link or a
// button.

/** The longest wait between what the user does and the page asking for something: a busy page answers late. */
const MAXIMUM_DELAY_MS = 2000;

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

export interface UserGesturesOptions {
  /** The buttons of the mouse that count. */
  readonly buttons: readonly string[];
  /** The keys that count. */
  readonly keys: readonly string[];
  /** The time now, in milliseconds. */
  readonly now: () => number;
}

/** The last gesture of the user in one page; each counts once. */
export class UserGestures {
  readonly #options: UserGesturesOptions;
  #madeAt: number | undefined;

  public constructor(options: UserGesturesOptions) {
    this.#options = options;
  }

  /** Notes a click, once the button is released. */
  public onMouse({ type, button }: MouseAction): void {
    if (type === 'mouseUp' && button !== undefined && this.#options.buttons.includes(button)) {
      this.#note();
    }
  }

  /** Notes a key; held down, it counts once. */
  public onKey({ type, key, isAutoRepeat }: KeyAction): void {
    if (type === 'keyDown' && this.#options.keys.includes(key) && !isAutoRepeat) {
      this.#note();
    }
  }

  /** Notes a tap on a touch screen, which makes no click of the mouse. */
  public onTap(): void {
    this.#note();
  }

  /** Whether the user just made a gesture, which then counts for nothing else. */
  public take(): boolean {
    const madeAt = this.#madeAt;
    this.#madeAt = undefined;
    return madeAt !== undefined && this.#options.now() - madeAt <= MAXIMUM_DELAY_MS;
  }

  #note(): void {
    this.#madeAt = this.#options.now();
  }
}
