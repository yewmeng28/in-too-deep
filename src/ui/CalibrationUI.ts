import type { GameApp } from '../GameApp';

type Step = 'WAIT' | 'HOLD' | 'NEUTRAL' | 'LR' | 'FB' | 'DONE';

/**
 * Guided calibration: hold landscape → record neutral → confirm tilt left/right and forward/back
 * register in the right direction (with one-tap axis flips if they don't).
 */
export class CalibrationUI {
  private step: Step = 'WAIT';
  private stepT = 0;
  private raf = 0;
  private done: () => void = () => {};
  private seen = { left: false, right: false, fwd: false, back: false };
  private el: HTMLElement;

  constructor(
    private readonly app: GameApp,
    host: HTMLElement,
  ) {
    this.el = document.createElement('div');
    this.el.className = 'overlay calib hidden';
    this.el.innerHTML = `
      <div class="panel">
        <h2>Calibrate motion controls</h2>
        <p class="calib-text" data-r="text"></p>
        <div class="calib-meters" data-r="meters">
          <div class="meter"><span class="lbl">◀ LEFT</span><div class="track"><i data-r="mh"></i></div><span class="lbl">RIGHT ▶</span></div>
          <div class="meter"><span class="lbl">▼ BACK</span><div class="track"><i data-r="mv"></i></div><span class="lbl">FWD ▲</span></div>
        </div>
        <div class="checks" data-r="checks"></div>
        <div class="row" data-r="actions"></div>
        <p class="small" data-r="dbg"></p>
        <button class="link" data-r="skip">Skip — use touch controls</button>
      </div>`;
    host.appendChild(this.el);
    this.q('skip').addEventListener('click', () => this.close());
  }

  private q(r: string): HTMLElement {
    return this.el.querySelector(`[data-r="${r}"]`) as HTMLElement;
  }

  get open(): boolean {
    return !this.el.classList.contains('hidden');
  }

  show(done: () => void): void {
    this.done = done;
    this.seen = { left: false, right: false, fwd: false, back: false };
    this.setStep('WAIT');
    this.el.classList.remove('hidden');
    const tick = (): void => {
      this.frame();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  close(): void {
    cancelAnimationFrame(this.raf);
    this.el.classList.add('hidden');
    this.done();
  }

  private setStep(s: Step): void {
    this.step = s;
    this.stepT = 0;
    const actions = this.q('actions');
    actions.innerHTML = '';
    const add = (label: string, fn: () => void, cls = ''): void => {
      const b = document.createElement('button');
      b.className = `btn ${cls}`;
      b.textContent = label;
      b.addEventListener('click', () => {
        this.app.audio.play('click');
        fn();
      });
      actions.appendChild(b);
    };
    this.q('meters').style.display = s === 'LR' || s === 'FB' ? '' : 'none';
    const text = this.q('text');
    switch (s) {
      case 'WAIT':
        text.textContent = 'Waiting for motion sensors…';
        break;
      case 'HOLD':
        text.textContent = 'Hold your iPhone in LANDSCAPE, in the position you normally fish from — screen facing you, comfortable and relaxed.';
        add('I’m ready', () => this.setStep('NEUTRAL'), 'primary');
        break;
      case 'NEUTRAL':
        text.textContent = 'Hold still…';
        break;
      case 'LR':
        text.textContent = 'Tilt the phone LEFT, then RIGHT (like turning a steering wheel). The bar should follow your tilt.';
        add('Bar moves the wrong way — flip', () => this.flip('invertHorizontal'));
        break;
      case 'FB':
        text.textContent = 'Now tilt it FORWARD (top edge away from you), then BACK. The bar should follow.';
        add('Bar moves the wrong way — flip', () => this.flip('invertVertical'));
        break;
      case 'DONE':
        text.textContent = 'All set! You can recalibrate any time from ⚙ or by pressing C. Flick your wrist back-then-forward to cast, and flick up to set the hook.';
        add('Start fishing', () => this.close(), 'primary');
        break;
    }
    this.renderChecks();
  }

  private flip(key: 'invertHorizontal' | 'invertVertical'): void {
    this.app.updateSettings(key === 'invertHorizontal' ? { invertHorizontal: !this.app.settings.invertHorizontal } : { invertVertical: !this.app.settings.invertVertical });
    if (key === 'invertHorizontal') this.seen.left = this.seen.right = false;
    else this.seen.fwd = this.seen.back = false;
    this.renderChecks();
  }

  private renderChecks(): void {
    const c = this.q('checks');
    const tick = (ok: boolean, t: string): string => `<span class="chk ${ok ? 'ok' : ''}">${ok ? '✔' : '○'} ${t}</span>`;
    c.innerHTML =
      this.step === 'LR' ? tick(this.seen.left, 'Left') + tick(this.seen.right, 'Right')
      : this.step === 'FB' ? tick(this.seen.fwd, 'Forward') + tick(this.seen.back, 'Back')
      : '';
  }

  private frame(): void {
    this.stepT += 1 / 60;
    const m = this.app.motion;
    const p = m.peek();
    const dbg = m.processor.debug();
    this.q('dbg').textContent = `sensors: ${m.status} · screen angle ${dbg.angle}° · roll ${dbg.roll.toFixed(1)}° pitch ${dbg.pitch.toFixed(1)}°`;
    const bar = (el: HTMLElement, v: number): void => {
      el.style.left = `${50 + v * 48}%`;
    };
    bar(this.q('mh'), p.horizontal);
    bar(this.q('mv'), p.vertical);

    if (this.step === 'WAIT') {
      if (m.status === 'ACTIVE') this.setStep('HOLD');
      else if (m.status === 'UNSUPPORTED' || m.status === 'DENIED') {
        this.app.ui.toast(m.status === 'DENIED' ? 'Motion access denied – using touch controls.' : 'No motion sensors – using touch / keyboard controls.');
        this.close();
      }
    } else if (this.step === 'NEUTRAL') {
      if (this.stepT > 1.6) {
        this.app.motion.calibrate();
        this.setStep('LR');
      }
    } else if (this.step === 'LR') {
      if (p.horizontal < -0.5) this.seen.left = true;
      if (p.horizontal > 0.5) this.seen.right = true;
      this.renderChecks();
      if (this.seen.left && this.seen.right) this.setStep('FB');
    } else if (this.step === 'FB') {
      if (p.vertical > 0.5) this.seen.fwd = true;
      if (p.vertical < -0.5) this.seen.back = true;
      this.renderChecks();
      if (this.seen.fwd && this.seen.back) this.setStep('DONE');
    }
  }
}
