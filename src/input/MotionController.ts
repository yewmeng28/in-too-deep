import { MotionProcessor, type MotionConfig, type MotionInput } from './MotionProcessor';

export type MotionStatus =
  | 'OFF' // not started
  | 'NEEDS_PERMISSION' // iOS: waiting for an explicit user tap
  | 'WAITING_FOR_DATA' // listeners attached, no sample yet
  | 'ACTIVE'
  | 'DENIED'
  | 'UNSUPPORTED'; // no sensors (desktop) – touch/keyboard only

/** The slice of `window` the controller needs – injectable so it can be tested without a browser. */
export interface MotionHost {
  addEventListener(type: string, fn: (e: any) => void): void;
  removeEventListener(type: string, fn: (e: any) => void): void;
  DeviceOrientationEvent?: any;
  DeviceMotionEvent?: any;
  screen?: { orientation?: { angle?: number; addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void } };
  orientation?: number;
  document?: { hidden: boolean; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void };
  setTimeout(fn: () => void, ms: number): any;
  clearTimeout(id: any): void;
  performance?: { now(): number };
}

/**
 * Browser adapter around MotionProcessor: permission flow, listeners, screen orientation,
 * background pause. All maths lives in MotionProcessor.
 */
export class MotionController {
  readonly processor: MotionProcessor;
  status: MotionStatus = 'OFF';
  private listening = false;
  private noDataTimer: any = null;
  private onChange: (s: MotionStatus) => void = () => {};

  constructor(
    private readonly host: MotionHost | undefined = typeof window === 'undefined' ? undefined : (window as unknown as MotionHost),
    cfg: Partial<MotionConfig> = {},
  ) {
    this.processor = new MotionProcessor(cfg);
  }

  onStatus(fn: (s: MotionStatus) => void): void {
    this.onChange = fn;
  }

  private setStatus(s: MotionStatus): void {
    if (this.status === s) return;
    this.status = s;
    this.onChange(s);
  }

  /** true when the browser can ever deliver orientation events */
  get supported(): boolean {
    return !!this.host && typeof this.host.DeviceOrientationEvent !== 'undefined';
  }

  /** iOS 13+ gates sensors behind a permission prompt that must come from a user gesture. */
  get needsPermission(): boolean {
    const h = this.host;
    return !!h && (typeof h.DeviceOrientationEvent?.requestPermission === 'function' || typeof h.DeviceMotionEvent?.requestPermission === 'function');
  }

  /**
   * MUST be called from a user-gesture handler (tap). Requests permission if the platform needs it,
   * then starts listening. Never throws; failures map to a status.
   */
  async enable(): Promise<MotionStatus> {
    const h = this.host;
    if (!h || !this.supported) {
      this.setStatus('UNSUPPORTED');
      return this.status;
    }
    if (this.needsPermission) {
      try {
        // call both synchronously inside the gesture; iOS shares one grant between them
        const reqs: Promise<string>[] = [];
        if (typeof h.DeviceOrientationEvent?.requestPermission === 'function') reqs.push(h.DeviceOrientationEvent.requestPermission());
        if (typeof h.DeviceMotionEvent?.requestPermission === 'function') reqs.push(h.DeviceMotionEvent.requestPermission());
        const results = await Promise.all(reqs);
        if (results.some((r) => r !== 'granted')) {
          this.setStatus('DENIED');
          return this.status;
        }
      } catch {
        this.setStatus('DENIED');
        return this.status;
      }
    }
    this.start();
    return this.status;
  }

  start(): void {
    const h = this.host;
    if (!h || this.listening) return;
    this.listening = true;
    this.processor.reset();
    this.refreshScreenAngle();
    h.addEventListener('deviceorientation', this.handleOrientation);
    h.addEventListener('devicemotion', this.handleMotion);
    h.addEventListener('orientationchange', this.handleScreenChange);
    h.screen?.orientation?.addEventListener?.('change', this.handleScreenChange);
    h.document?.addEventListener('visibilitychange', this.handleVisibility);
    this.setStatus('WAITING_FOR_DATA');
    // Desktop browsers expose the event type but never fire it: detect that and fall back gracefully.
    this.noDataTimer = h.setTimeout(() => {
      if (!this.processor.hasData) this.setStatus('UNSUPPORTED');
    }, 2000);
  }

  stop(): void {
    const h = this.host;
    if (!h || !this.listening) return;
    this.listening = false;
    h.removeEventListener('deviceorientation', this.handleOrientation);
    h.removeEventListener('devicemotion', this.handleMotion);
    h.removeEventListener('orientationchange', this.handleScreenChange);
    h.screen?.orientation?.removeEventListener?.('change', this.handleScreenChange);
    h.document?.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.noDataTimer !== null) h.clearTimeout(this.noDataTimer);
    this.processor.reset();
    this.setStatus('OFF');
  }

  poll(): MotionInput {
    return this.processor.poll();
  }

  peek(): MotionInput {
    return this.processor.peek();
  }

  calibrate(): boolean {
    return this.processor.calibrate();
  }

  get active(): boolean {
    return this.status === 'ACTIVE';
  }

  private now(): number {
    return (this.host?.performance?.now() ?? Date.now()) / 1000;
  }

  private refreshScreenAngle(): void {
    const h = this.host;
    if (!h) return;
    // screen.orientation.angle (iOS 16.4+) – fall back to the legacy window.orientation
    const angle = h.screen?.orientation?.angle ?? h.orientation ?? 0;
    this.processor.setScreenAngle(angle);
  }

  private handleOrientation = (e: { beta: number | null; gamma: number | null }): void => {
    if (e.beta === null || e.gamma === null || e.beta === undefined || e.gamma === undefined) return;
    this.refreshScreenAngle();
    this.processor.onOrientation(e.beta, e.gamma, this.now());
    if (this.status === 'WAITING_FOR_DATA' || this.status === 'UNSUPPORTED') this.setStatus('ACTIVE');
  };

  private handleMotion = (e: { rotationRate?: { alpha: number | null; beta: number | null; gamma: number | null } | null; acceleration?: { x: number | null; y: number | null; z: number | null } | null }): void => {
    const r = e.rotationRate;
    const a = e.acceleration;
    const rate = r && r.alpha !== null && r.beta !== null && r.gamma !== null ? { alpha: r.alpha, beta: r.beta, gamma: r.gamma } : null;
    const acc = a && a.x !== null && a.y !== null && a.z !== null ? { x: a.x, y: a.y, z: a.z } : null;
    if (rate || acc) this.processor.onMotion(rate, acc, this.now());
  };

  private handleScreenChange = (): void => {
    this.processor.reset();
    this.refreshScreenAngle();
  };

  /** Backgrounded tabs get stale/zeroed sensor streams: drop state and re-baseline on return. */
  private handleVisibility = (): void => {
    this.processor.reset();
    if (!this.host?.document?.hidden && this.listening && this.status === 'ACTIVE') this.setStatus('WAITING_FOR_DATA');
  };
}
