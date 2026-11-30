import { describe, expect, it } from 'vitest';
import { MotionController, type MotionHost } from '../src/input/MotionController';

type Listener = (e: any) => void;

function fakeHost(opts: { permission?: 'granted' | 'denied' | 'throw' | 'none'; sensors?: boolean; angle?: number } = {}) {
  const listeners = new Map<string, Set<Listener>>();
  const docListeners = new Map<string, Set<() => void>>();
  const timers: { fn: () => void; ms: number; id: number }[] = [];
  const doc = {
    hidden: false,
    addEventListener: (t: string, f: () => void) => { (docListeners.get(t) ?? docListeners.set(t, new Set()).get(t)!).add(f); },
    removeEventListener: (t: string, f: () => void) => { docListeners.get(t)?.delete(f); },
  };
  let nowMs = 0;
  const requested: string[] = [];
  const perm = opts.permission ?? 'none';
  const makePerm = (name: string) =>
    perm === 'none'
      ? {}
      : { requestPermission: () => { requested.push(name); return perm === 'throw' ? Promise.reject(new Error('x')) : Promise.resolve(perm); } };
  const host: MotionHost & { fire(t: string, e?: any): void; fireDoc(t: string): void; timers: typeof timers; requested: string[]; doc: typeof doc; advance(ms: number): void; count(t: string): number } = {
    addEventListener: (t, f) => { (listeners.get(t) ?? listeners.set(t, new Set()).get(t)!).add(f); },
    removeEventListener: (t, f) => { listeners.get(t)?.delete(f); },
    DeviceOrientationEvent: opts.sensors === false ? undefined : Object.assign(function () {}, makePerm('orientation')),
    DeviceMotionEvent: opts.sensors === false ? undefined : Object.assign(function () {}, makePerm('motion')),
    screen: { orientation: { angle: opts.angle ?? 90 } },
    document: doc,
    setTimeout: (fn, ms) => { const id = timers.length + 1; timers.push({ fn, ms, id }); return id; },
    clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
    performance: { now: () => nowMs },
    fire: (t, e) => listeners.get(t)?.forEach((f) => f(e)),
    fireDoc: (t) => docListeners.get(t)?.forEach((f) => f()),
    timers,
    requested,
    doc,
    advance: (ms) => { nowMs += ms; },
    count: (t) => listeners.get(t)?.size ?? 0,
  };
  return host;
}

describe('MotionController', () => {
  it('iOS-style: requests BOTH permissions inside enable(), then goes ACTIVE on the first sample', async () => {
    const h = fakeHost({ permission: 'granted' });
    const c = new MotionController(h);
    expect(c.needsPermission).toBe(true);
    expect(c.status).toBe('OFF');
    const status = await c.enable();
    expect(h.requested.sort()).toEqual(['motion', 'orientation']);
    expect(status).toBe('WAITING_FOR_DATA');
    h.fire('deviceorientation', { beta: 0, gamma: -90 });
    expect(c.status).toBe('ACTIVE');
  });

  it('never requests permission until enable() is called', () => {
    const h = fakeHost({ permission: 'granted' });
    new MotionController(h);
    expect(h.requested).toEqual([]);
  });

  it('handles a denied permission without throwing – touch fallback stays available', async () => {
    const h = fakeHost({ permission: 'denied' });
    const c = new MotionController(h);
    expect(await c.enable()).toBe('DENIED');
    expect(c.active).toBe(false);
    expect(h.count('deviceorientation')).toBe(0);
    expect(c.poll()).toMatchObject({ horizontal: 0, vertical: 0, isCasting: false });
  });

  it('handles a permission request that throws', async () => {
    const c = new MotionController(fakeHost({ permission: 'throw' }));
    expect(await c.enable()).toBe('DENIED');
  });

  it('reports UNSUPPORTED when the browser has no sensor API at all', async () => {
    const c = new MotionController(fakeHost({ sensors: false }));
    expect(await c.enable()).toBe('UNSUPPORTED');
    const noHost = new MotionController(undefined);
    expect(await noHost.enable()).toBe('UNSUPPORTED');
  });

  it('desktop: API exists but no events ever arrive -> UNSUPPORTED after a timeout', async () => {
    const h = fakeHost();
    const c = new MotionController(h);
    await c.enable();
    expect(c.status).toBe('WAITING_FOR_DATA');
    h.timers[0].fn();
    expect(c.status).toBe('UNSUPPORTED');
  });

  it('ignores null orientation events (some desktops fire them)', async () => {
    const h = fakeHost();
    const c = new MotionController(h);
    await c.enable();
    h.fire('deviceorientation', { beta: null, gamma: null });
    expect(c.status).toBe('WAITING_FOR_DATA');
  });

  it('reads the screen angle so landscape axes are used', async () => {
    const h = fakeHost({ angle: 270 });
    const c = new MotionController(h);
    await c.enable();
    expect(c.processor.screenAngle).toBe(270);
  });

  it('falls back to window.orientation when screen.orientation is missing', async () => {
    const h = fakeHost();
    h.screen = undefined;
    h.orientation = 90;
    const c = new MotionController(h);
    await c.enable();
    expect(c.processor.screenAngle).toBe(90);
  });

  it('feeds events through to the processor', async () => {
    const h = fakeHost();
    const c = new MotionController(h);
    await c.enable();
    h.fire('deviceorientation', { beta: 0, gamma: -90 }); // upright landscape (screen angle 90)
    h.advance(500);
    h.fire('deviceorientation', { beta: 0, gamma: -90 });
    expect(c.peek().horizontal).toBe(0);
    c.calibrate();
    expect(c.processor.explicitlyCalibrated).toBe(true);
    h.fire('devicemotion', { rotationRate: { alpha: 0, beta: 0, gamma: 90 }, acceleration: null });
    expect(c.peek().angularVelocity).toBeCloseTo(90);
  });

  it('pauses/resets sensor input when the app goes to the background', async () => {
    const h = fakeHost();
    const c = new MotionController(h);
    await c.enable();
    h.fire('deviceorientation', { beta: 0, gamma: -90 });
    expect(c.status).toBe('ACTIVE');
    h.fire('devicemotion', { rotationRate: { alpha: 0, beta: 0, gamma: 200 }, acceleration: null });
    h.doc.hidden = true;
    h.fireDoc('visibilitychange');
    expect(c.processor.hasData).toBe(false);
    expect(c.peek()).toMatchObject({ horizontal: 0, vertical: 0, angularVelocity: 0 });
    h.doc.hidden = false;
    h.fireDoc('visibilitychange');
    expect(c.status).toBe('WAITING_FOR_DATA'); // waits for fresh samples before trusting input
    h.fire('deviceorientation', { beta: 0, gamma: -90 });
    expect(c.status).toBe('ACTIVE');
  });

  it('screen rotation resets the processor and re-reads the angle', async () => {
    const h = fakeHost({ angle: 90 });
    const c = new MotionController(h);
    await c.enable();
    h.fire('deviceorientation', { beta: 0, gamma: -90 });
    h.screen!.orientation!.angle = 270;
    h.fire('orientationchange');
    expect(c.processor.screenAngle).toBe(270);
    expect(c.processor.hasData).toBe(false);
  });

  it('stop() removes every listener', async () => {
    const h = fakeHost();
    const c = new MotionController(h);
    await c.enable();
    c.stop();
    expect(h.count('deviceorientation')).toBe(0);
    expect(h.count('devicemotion')).toBe(0);
    expect(c.status).toBe('OFF');
  });
});
