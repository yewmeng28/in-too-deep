/**
 * Synthesised sound effects (Web Audio). The repo has no sound assets yet, so every cue is generated;
 * swap `play*` bodies for sample playback later without touching callers.
 */
type Ctor = typeof AudioContext;

export type SfxName = 'cast' | 'splash' | 'bite' | 'hookGood' | 'hookPerfect' | 'reelTick' | 'warning' | 'burst' | 'escape' | 'caught' | 'nibble' | 'click' | 'eerie' | 'discovery';

export class AudioFx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private lastReel = 0;
  private lastWarn = 0;
  muted = false;

  /** Must be called from a user gesture (iOS keeps the context suspended until then). */
  unlock(): void {
    try {
      if (!this.ctx) {
        const C: Ctor | undefined = (window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor }).AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
        if (!C) return;
        this.ctx = new C();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* audio is optional */
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  private get ok(): boolean {
    return !!this.ctx && !!this.master && !this.muted && this.ctx.state === 'running';
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, slideTo?: number, delay = 0): void {
    if (!this.ok) return;
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, f0: number, f1: number, vol = 0.3, type: BiquadFilterType = 'bandpass', delay = 0): void {
    if (!this.ok) return;
    const c = this.ctx!;
    if (!this.noiseBuf) {
      this.noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    f.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master!);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  play(name: SfxName): void {
    switch (name) {
      case 'click':
        this.tone(660, 0.05, 'square', 0.08);
        break;
      case 'eerie': // low dissonant swell: something is wrong with this fish
        this.tone(110, 0.9, 'sawtooth', 0.12, 98);
        this.tone(117, 0.9, 'sawtooth', 0.1, 104);
        this.tone(311, 0.5, 'sine', 0.08, 233, 0.15);
        this.noise(0.6, 300, 120, 0.12, 'lowpass');
        break;
      case 'discovery':
        [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.13, undefined, i * 0.09));
        break;
      case 'cast': // whoosh
        this.noise(0.45, 400, 2600, 0.35);
        break;
      case 'splash':
        this.noise(0.32, 3200, 500, 0.32, 'lowpass');
        this.tone(220, 0.12, 'sine', 0.12, 90);
        break;
      case 'nibble':
        this.tone(520, 0.05, 'sine', 0.09, 420);
        break;
      case 'bite': // two urgent tones + plop
        this.noise(0.18, 2200, 600, 0.3, 'lowpass');
        this.tone(740, 0.12, 'triangle', 0.3);
        this.tone(988, 0.16, 'triangle', 0.3, undefined, 0.11);
        break;
      case 'hookGood':
        this.tone(440, 0.1, 'square', 0.16, 660);
        break;
      case 'hookPerfect':
        this.tone(523, 0.09, 'square', 0.16);
        this.tone(784, 0.09, 'square', 0.16, undefined, 0.08);
        this.tone(1046, 0.18, 'square', 0.16, undefined, 0.16);
        break;
      case 'reelTick': {
        const now = performance.now();
        if (now - this.lastReel < 85) return;
        this.lastReel = now;
        this.tone(1900, 0.025, 'square', 0.05);
        break;
      }
      case 'warning': {
        const now = performance.now();
        if (now - this.lastWarn < 320) return;
        this.lastWarn = now;
        this.tone(1250, 0.09, 'sawtooth', 0.12);
        break;
      }
      case 'burst':
        this.noise(0.3, 1500, 300, 0.3);
        this.tone(180, 0.25, 'sawtooth', 0.12, 90);
        break;
      case 'escape':
        this.tone(440, 0.4, 'triangle', 0.24, 110);
        this.noise(0.25, 2400, 400, 0.2, 'lowpass');
        break;
      case 'caught':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'square', 0.15, undefined, i * 0.1));
        break;
    }
  }
}
