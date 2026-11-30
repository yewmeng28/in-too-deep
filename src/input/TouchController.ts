/** Virtual-button state for the on-screen controls. The DOM layer (FishingUI) calls press/release. */
export type TouchButton = 'left' | 'right' | 'up' | 'down' | 'reel';

export class TouchController {
  private held = new Set<TouchButton>();
  private castLatch = false;
  private hookLatch = false;
  private aimLatch = false;

  press(b: TouchButton): void {
    this.held.add(b);
  }

  release(b: TouchButton): void {
    this.held.delete(b);
  }

  releaseAll(): void {
    this.held.clear();
  }

  isHeld(b: TouchButton): boolean {
    return this.held.has(b);
  }

  triggerCast(): void {
    this.castLatch = true;
  }

  triggerHook(): void {
    this.hookLatch = true;
  }

  triggerAim(): void {
    this.aimLatch = true;
  }

  get horizontal(): number {
    return (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
  }

  get vertical(): number {
    return (this.held.has('up') ? 1 : 0) - (this.held.has('down') ? 1 : 0);
  }

  get reel(): boolean {
    return this.held.has('reel');
  }

  /** consume one-shot triggers */
  pollTriggers(): { cast: boolean; hook: boolean; aim: boolean } {
    const out = { cast: this.castLatch, hook: this.hookLatch, aim: this.aimLatch };
    this.castLatch = this.hookLatch = this.aimLatch = false;
    return out;
  }
}
