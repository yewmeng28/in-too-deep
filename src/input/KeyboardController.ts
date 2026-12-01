export interface KeyBindings {
  left: string[];
  right: string[];
  up: string[];
  down: string[];
  action: string[]; // cast / hook depending on state
  reel: string[];
  pause: string[];
  recalibrate: string[];
}

export const DEFAULT_KEYS: KeyBindings = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  action: ['Space'],
  reel: ['KeyE'],
  pause: ['Escape'],
  recalibrate: ['KeyC'],
};

export interface KeyTarget {
  addEventListener(type: 'keydown' | 'keyup' | 'blur', fn: (e: any) => void): void;
  removeEventListener(type: 'keydown' | 'keyup' | 'blur', fn: (e: any) => void): void;
}

/** Is this event aimed at a text field? Then the keys belong to the field, not the game. */
export function isTyping(target: unknown): boolean {
  const t = target as { tagName?: string; isContentEditable?: boolean } | null | undefined;
  const tag = t?.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!t?.isContentEditable;
}

/** Desktop development fallback. Space = cast / hook / fish again, hold E = reel, arrows = aim / counter. */
export class KeyboardController {
  private down = new Set<string>();
  private actionLatch = false;
  private pauseLatch = false;
  private recalLatch = false;
  private onWinBlur = () => this.down.clear();

  constructor(
    private readonly target: KeyTarget | undefined = typeof window === 'undefined' ? undefined : (window as unknown as KeyTarget),
    public bindings: KeyBindings = DEFAULT_KEYS,
  ) {
    target?.addEventListener('keydown', this.onKeyDown);
    target?.addEventListener('keyup', this.onKeyUp);
    target?.addEventListener('blur', this.onWinBlur);
  }

  dispose(): void {
    this.target?.removeEventListener('keydown', this.onKeyDown);
    this.target?.removeEventListener('keyup', this.onKeyUp);
    this.target?.removeEventListener('blur', this.onWinBlur);
  }

  private onKeyDown = (e: { code: string; repeat?: boolean; preventDefault?: () => void; target?: unknown }): void => {
    if (isTyping(e.target)) return; // typing in a text box (the email field): W A S D E C Space are just letters
    const b = this.bindings;
    const handled = [b.left, b.right, b.up, b.down, b.action, b.reel, b.pause, b.recalibrate].some((k) => k.includes(e.code));
    if (handled) e.preventDefault?.();
    if (e.repeat) return;
    this.down.add(e.code);
    if (b.action.includes(e.code)) this.actionLatch = true;
    if (b.pause.includes(e.code)) this.pauseLatch = true;
    if (b.recalibrate.includes(e.code)) this.recalLatch = true;
  };

  private onKeyUp = (e: { code: string }): void => {
    this.down.delete(e.code);
  };

  private any(keys: string[]): boolean {
    return keys.some((k) => this.down.has(k));
  }

  get horizontal(): number {
    return (this.any(this.bindings.right) ? 1 : 0) - (this.any(this.bindings.left) ? 1 : 0);
  }

  get vertical(): number {
    return (this.any(this.bindings.up) ? 1 : 0) - (this.any(this.bindings.down) ? 1 : 0);
  }

  get reel(): boolean {
    return this.any(this.bindings.reel);
  }

  pollTriggers(): { action: boolean; pause: boolean; recalibrate: boolean } {
    const out = { action: this.actionLatch, pause: this.pauseLatch, recalibrate: this.recalLatch };
    this.actionLatch = this.pauseLatch = this.recalLatch = false;
    return out;
  }
}
