// Tiny procedural sound engine (WebAudio). No assets required.

export type SfxName =
  | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper' | 'minigun' | 'rocket' | 'plasma'
  | 'turret' | 'mortar' | 'zap' | 'die' | 'explode' | 'coin' | 'wall' | 'reload' | 'buy' | 'deny' | 'click' | 'enter'
  | 'win' | 'lose' | 'boss' | 'horde' | 'freeze' | 'heal' | 'spit' | 'jet' | 'throw';

const MIN_GAP: Partial<Record<SfxName, number>> = {
  die: 0.06, coin: 0.07, wall: 0.09, turret: 0.07, explode: 0.06, minigun: 0.035, smg: 0.04, zap: 0.1, spit: 0.15,
};

class SoundSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last: Partial<Record<SfxName, number>> = {};
  muted = false;

  unlock() {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined =
          window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.5;
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, len);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    g.connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, ftype: BiquadFilterType, f0: number, f1: number, delay = 0) {
    const c = this.ctx!;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = ftype;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  play(name: SfxName) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== 'running') return;
    const now = c.currentTime;
    const gap = MIN_GAP[name] ?? 0.02;
    if (now - (this.last[name] ?? -1) < gap) return;
    this.last[name] = now;
    switch (name) {
      case 'pistol':
        this.noise(0.09, 0.5, 'highpass', 1800, 700);
        this.tone(320, 70, 0.08, 'square', 0.22);
        break;
      case 'smg':
        this.noise(0.05, 0.32, 'highpass', 2400, 1200);
        this.tone(420, 120, 0.04, 'square', 0.12);
        break;
      case 'minigun':
        this.noise(0.045, 0.3, 'bandpass', 1500, 700);
        this.tone(260, 90, 0.04, 'sawtooth', 0.13);
        break;
      case 'rifle':
        this.noise(0.08, 0.42, 'highpass', 1500, 500);
        this.tone(260, 60, 0.07, 'square', 0.2);
        break;
      case 'shotgun':
        this.noise(0.28, 0.75, 'lowpass', 3200, 300);
        this.tone(160, 40, 0.2, 'square', 0.3);
        break;
      case 'sniper':
        this.noise(0.45, 0.7, 'lowpass', 5000, 200);
        this.tone(220, 35, 0.3, 'sawtooth', 0.3);
        break;
      case 'rocket':
        this.noise(0.5, 0.5, 'bandpass', 400, 2400);
        this.tone(120, 50, 0.3, 'sawtooth', 0.2);
        break;
      case 'plasma':
        this.tone(1100, 220, 0.13, 'sawtooth', 0.16);
        this.tone(600, 1400, 0.06, 'sine', 0.12);
        break;
      case 'turret':
        this.noise(0.04, 0.16, 'highpass', 2600, 1500);
        break;
      case 'mortar':
        this.tone(140, 50, 0.22, 'sine', 0.4);
        this.noise(0.12, 0.25, 'lowpass', 900, 200);
        break;
      case 'zap':
        this.noise(0.14, 0.25, 'highpass', 3000, 6000);
        this.tone(1800, 300, 0.12, 'sawtooth', 0.1);
        break;
      case 'die':
        this.tone(170 + Math.random() * 60, 55, 0.24, 'sawtooth', 0.14);
        this.noise(0.1, 0.12, 'lowpass', 700, 200);
        break;
      case 'explode':
        this.noise(0.6, 0.9, 'lowpass', 1400, 60);
        this.tone(95, 28, 0.45, 'sine', 0.6);
        break;
      case 'coin':
        this.tone(1250, 1250, 0.05, 'sine', 0.09);
        this.tone(1850, 1850, 0.08, 'sine', 0.09, 0.05);
        break;
      case 'wall':
        this.tone(85, 38, 0.16, 'sine', 0.5);
        this.noise(0.1, 0.22, 'lowpass', 500, 120);
        break;
      case 'reload':
        this.noise(0.03, 0.25, 'bandpass', 2400, 2000);
        this.noise(0.04, 0.3, 'bandpass', 1500, 1200, 0.14);
        break;
      case 'buy':
        this.tone(660, 660, 0.07, 'triangle', 0.2);
        this.tone(880, 880, 0.07, 'triangle', 0.2, 0.07);
        this.tone(1320, 1320, 0.14, 'triangle', 0.2, 0.14);
        break;
      case 'deny':
        this.tone(150, 110, 0.16, 'square', 0.14);
        break;
      case 'click':
        this.tone(700, 500, 0.04, 'triangle', 0.14);
        break;
      case 'enter':
        this.noise(0.035, 0.28, 'bandpass', 2600, 1900);
        this.noise(0.045, 0.34, 'bandpass', 1700, 1100, 0.09);
        this.tone(96, 42, 0.55, 'sine', 0.36, 0.04);
        this.tone(144, 108, 0.42, 'triangle', 0.12, 0.06);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.22, 'triangle', 0.22, i * 0.11));
        break;
      case 'lose':
        [330, 262, 196, 131].forEach((f, i) => this.tone(f, f * 0.94, 0.4, 'sawtooth', 0.16, i * 0.2));
        break;
      case 'boss':
        this.tone(75, 42, 1.0, 'sawtooth', 0.4);
        this.tone(112, 60, 0.9, 'square', 0.14);
        this.noise(0.8, 0.2, 'lowpass', 500, 90);
        break;
      case 'horde':
        this.tone(110, 147, 0.6, 'sawtooth', 0.16);
        this.tone(165, 220, 0.6, 'triangle', 0.14);
        break;
      case 'freeze':
        this.noise(0.6, 0.35, 'highpass', 800, 7000);
        this.tone(1600, 2800, 0.4, 'sine', 0.08);
        break;
      case 'heal':
        this.tone(440, 880, 0.3, 'sine', 0.2);
        this.tone(660, 1320, 0.3, 'sine', 0.12, 0.08);
        break;
      case 'spit':
        this.noise(0.12, 0.14, 'bandpass', 900, 400);
        break;
      case 'jet':
        this.noise(1.6, 0.5, 'bandpass', 300, 1800);
        break;
      case 'throw':
        this.noise(0.14, 0.14, 'bandpass', 600, 1600);
        break;
    }
  }
}

export const sound = new SoundSystem();
