// Tiny procedural sound engine (WebAudio). No assets required.

export type SfxName =
  | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper' | 'minigun' | 'rocket' | 'plasma'
  | 'grenade' | 'shredder' | 'arc_cannon' | 'railgun'
  | 'turret' | 'mortar' | 'zap' | 'flame' | 'missile' | 'die' | 'explode' | 'coin' | 'wall' | 'reload' | 'buy' | 'deny' | 'click' | 'enter'
  | 'win' | 'lose' | 'boss' | 'horde' | 'freeze' | 'heal' | 'spit' | 'jet' | 'throw';

const MIN_GAP: Partial<Record<SfxName, number>> = {
  die: 0.06, coin: 0.07, wall: 0.09, turret: 0.07, explode: 0.06, minigun: 0.035, shredder: 0.03, smg: 0.04, zap: 0.1, arc_cannon: 0.08, flame: 0.08, missile: 0.14, spit: 0.15,
};
const MAX_SFX_VOICES = 18;
const CRITICAL_SFX = new Set<SfxName>(['win', 'lose', 'boss', 'buy', 'click', 'enter', 'horde', 'flame']);

class SoundSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private brownBuf: AudioBuffer | null = null;
  private flameRig: {
    gain: GainNode;
    rumble: AudioBufferSourceNode;
    rush: AudioBufferSourceNode;
    lfo1: OscillatorNode;
    lfo2: OscillatorNode;
  } | null = null;
  private flameStopTimer: number | null = null;
  private flameLastCrackle = 0;
  private last: Partial<Record<SfxName, number>> = {};
  private wantsMenuMusic = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextStepAt = 0;
  private activeVoices = 0;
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
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.72;
        this.musicGain.connect(this.master);
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp);
        comp.connect(this.ctx.destination);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, len);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        // Seamless 2s brown-noise buffer for warm roaring fire combustion (no harsh white hiss)
        const bLen = len * 2;
        this.brownBuf = this.ctx.createBuffer(1, bLen, len);
        const bd = this.brownBuf.getChannelData(0);
        let acc = 0;
        for (let i = 0; i < bLen; i++) {
          acc = (acc + (Math.random() * 2 - 1) * 0.06) / 1.035;
          bd[i] = acc * 2.8;
        }
        // Crossfade loop seam so looping is completely click-free
        const fade = Math.floor(len * 0.08);
        for (let i = 0; i < fade; i++) {
          const w = i / fade;
          bd[i] = bd[i] * w + bd[bLen - fade + i] * (1 - w);
        }
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (this.wantsMenuMusic && this.ctx?.state === 'running' && this.musicTimer === null) {
            this.beginMusicLoop();
          }
        });
      } else if (this.wantsMenuMusic && this.ctx.state === 'running' && this.musicTimer === null) {
        this.beginMusicLoop();
      }
    } catch {
      this.ctx = null;
    }
  }

  startMenuMusic() {
    this.wantsMenuMusic = true;
    this.unlock();
    if (this.ctx?.state === 'running' && this.musicTimer === null) {
      this.beginMusicLoop();
    }
  }

  stopMenuMusic() {
    this.wantsMenuMusic = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx && this.musicGain) {
      const t = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(t);
      this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
      this.musicGain.gain.linearRampToValueAtTime(0.0001, t + 0.32);
    }
  }

  private beginMusicLoop() {
    if (!this.ctx || !this.musicGain || this.musicTimer !== null || !this.wantsMenuMusic) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setValueAtTime(0.0001, t);
    this.musicGain.gain.linearRampToValueAtTime(0.75, t + 0.55);
    this.musicStep = 0;
    this.nextStepAt = t + 0.05;
    this.pumpMusic();
    this.musicTimer = window.setInterval(() => this.pumpMusic(), 90);
  }

  private pumpMusic() {
    if (!this.ctx || !this.wantsMenuMusic || this.ctx.state !== 'running') return;
    const stepDur = 0.145; // ~103.4 BPM 16th/8th war march grid
    const horizon = this.ctx.currentTime + 0.28;
    while (this.nextStepAt < horizon) {
      this.scheduleMusicStep(this.musicStep, this.nextStepAt);
      this.musicStep = (this.musicStep + 1) % 64;
      this.nextStepAt += stepDur;
    }
  }

  private scheduleMusicStep(step: number, t: number) {
    if (!this.ctx || !this.musicGain) return;
    const barStep = step % 16;

    // 1. Heavy War Drums (taiko sub punch + double war stomp)
    if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 10 || (step >= 48 && barStep === 14)) {
      this.warDrum(t, barStep === 0 ? 1 : 0.76);
    }
    // 2. Metallic War Anvil / Snare Slam on backbeats & siege fills
    if (barStep === 4 || barStep === 12 || (barStep === 15 && step % 32 >= 16)) {
      this.warAnvil(t, barStep === 12 ? 0.85 : 0.65);
    }
    // 3. Marching Tension Low-Pass Bass Pulse (D Phrygian: D1, Eb1, F1, C#1, Bb0, A0)
    if (step % 2 === 0) {
      const roots = [36.71, 36.71, 38.89, 34.65]; // D1, D1, Eb1, C#1 per 16-step bar
      const bassHz = roots[Math.floor(step / 16)] ?? 36.71;
      const accent = barStep === 0 || barStep === 6 || barStep === 12 ? 0.2 : 0.12;
      this.warBass(t, bassHz, 0.22, accent);
    }
    // 4. Eerie Zombie Dread Choir / Tritone Moan Pad (starts each 16-step bar)
    if (barStep === 0) {
      const chords: [number, number, number][] = [
        [146.83, 174.61, 207.65], // D3 - F3 - Ab3 (undead tritone dread)
        [146.83, 155.56, 220.0],  // D3 - Eb3 - A3 (Phrygian tension)
        [116.54, 155.56, 207.65], // Bb2 - Eb3 - Ab3
        [110.0, 138.59, 174.61],  // A2 - C#3 - F3 (harmonic minor pull)
      ];
      const ch = chords[Math.floor(step / 16)] ?? chords[0];
      this.zombieChoir(t, ch, 2.28);
    }
    // 5. Urgent War String Ostinato (builds tension across bars)
    if (step >= 16 && barStep % 2 === 0) {
      const pat = [293.66, 311.13, 293.66, 349.23, 293.66, 277.18, 220.0, 233.08];
      const note = pat[(step / 2) % pat.length];
      this.warPulse(t, note, step >= 32 ? 0.085 : 0.05);
    }
  }

  private warDrum(t: number, intensity: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(98, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.24);
    g.gain.setValueAtTime(0.42 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
    o.connect(g);
    g.connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.3);

    if (this.noiseBuf) {
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(320, t);
      f.frequency.exponentialRampToValueAtTime(80, t + 0.16);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.24 * intensity, t);
      ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      s.connect(f);
      f.connect(ng);
      ng.connect(this.musicGain!);
      s.start(t);
      s.stop(t + 0.2);
    }
  }

  private warAnvil(t: number, intensity: number) {
    const c = this.ctx!;
    if (this.noiseBuf) {
      const s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1400, t);
      f.Q.value = 1.6;
      const g = c.createGain();
      g.gain.setValueAtTime(0.18 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.22);
      s.connect(f);
      f.connect(g);
      g.connect(this.musicGain!);
      s.start(t);
      s.stop(t + 0.24);
    }
    for (const freq of [410, 618]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.055 * intensity, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
      o.connect(g);
      g.connect(this.musicGain!);
      o.start(t);
      o.stop(t + 0.18);
    }
  }

  private warBass(t: number, hz: number, dur: number, vol: number) {
    const c = this.ctx!;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(360, t);
    f.frequency.exponentialRampToValueAtTime(140, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    f.connect(g);
    g.connect(this.musicGain!);

    for (const det of [-6, 6]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(hz, t);
      o.detune.setValueAtTime(det, t);
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  private zombieChoir(t: number, freqs: [number, number, number], dur: number) {
    const c = this.ctx!;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(520, t);
    f.frequency.linearRampToValueAtTime(780, t + dur * 0.55);
    f.frequency.linearRampToValueAtTime(440, t + dur);
    f.Q.value = 1.2;

    const g = c.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(0.095, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.07, t + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    f.connect(g);
    g.connect(this.musicGain!);

    freqs.forEach((hz, idx) => {
      const o = c.createOscillator();
      o.type = idx === 1 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(hz, t);
      o.frequency.linearRampToValueAtTime(hz * (idx === 1 ? 0.985 : 1.006), t + dur);
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.03);
    });
  }

  private warPulse(t: number, hz: number, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(hz, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1100, t);
    f.frequency.exponentialRampToValueAtTime(360, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
    o.connect(f);
    f.connect(g);
    g.connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.16);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
    if (m) this.stopFlame(true);
  }

  suspend() {
    this.stopFlame(true);
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  private pumpFlame() {
    const c = this.ctx;
    if (!c || !this.master || !this.noiseBuf || !this.brownBuf) return;
    const now = c.currentTime;

    if (!this.flameRig) {
      // Master smooth envelope for the entire roaring flame rig
      const gain = c.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.9, now + 0.06);
      gain.connect(this.master);

      // Layer 1: Deep pressurized combustion rumble (brown noise through modulated lowpass)
      const rumble = c.createBufferSource();
      rumble.buffer = this.brownBuf;
      rumble.loop = true;
      const rumbleLp = c.createBiquadFilter();
      rumbleLp.type = 'lowpass';
      rumbleLp.frequency.setValueAtTime(255, now);
      rumbleLp.Q.setValueAtTime(0.9, now);
      const rumbleG = c.createGain();
      rumbleG.gain.value = 0.62;
      const lfo1 = c.createOscillator();
      lfo1.type = 'sine';
      lfo1.frequency.value = 9.5;
      const lfo1Depth = c.createGain();
      lfo1Depth.gain.value = 72;
      lfo1.connect(lfo1Depth);
      lfo1Depth.connect(rumbleLp.frequency);
      rumble.connect(rumbleLp);
      rumbleLp.connect(rumbleG);
      rumbleG.connect(gain);

      // Layer 2: Turbulent gas rush / flame body (bandpass noise with flutter)
      const rush = c.createBufferSource();
      rush.buffer = this.noiseBuf;
      rush.loop = true;
      const rushBp = c.createBiquadFilter();
      rushBp.type = 'bandpass';
      rushBp.frequency.setValueAtTime(540, now);
      rushBp.Q.setValueAtTime(0.6, now);
      const rushG = c.createGain();
      rushG.gain.value = 0.2;
      const lfo2 = c.createOscillator();
      lfo2.type = 'triangle';
      lfo2.frequency.value = 13.5;
      const lfo2Depth = c.createGain();
      lfo2Depth.gain.value = 165;
      lfo2.connect(lfo2Depth);
      lfo2Depth.connect(rushBp.frequency);
      rush.connect(rushBp);
      rushBp.connect(rushG);
      rushG.connect(gain);

      // Soft warm ignition whoosh when the jet lights up
      this.noise(0.18, 0.24, 'lowpass', 920, 260);

      rumble.start(now, Math.random() * 1.4);
      rush.start(now, Math.random() * 0.6);
      lfo1.start(now);
      lfo2.start(now);
      this.flameRig = { gain, rumble, rush, lfo1, lfo2 };
    }

    // Subtle organic napalm crackles while jet is active
    if (now - this.flameLastCrackle > 0.11 + Math.random() * 0.08) {
      this.flameLastCrackle = now;
      this.noise(0.018, 0.055, 'highpass', 1800 + Math.random() * 1400, 900);
    }

    // Keep-alive watchdog: release cleanly 0.30s after the stream stops
    if (this.flameStopTimer !== null) window.clearTimeout(this.flameStopTimer);
    this.flameStopTimer = window.setTimeout(() => this.stopFlame(false), 300);
  }

  private stopFlame(immediate: boolean) {
    if (this.flameStopTimer !== null) {
      window.clearTimeout(this.flameStopTimer);
      this.flameStopTimer = null;
    }
    const rig = this.flameRig;
    if (!rig || !this.ctx) return;
    this.flameRig = null;
    const now = this.ctx.currentTime;
    const rel = immediate ? 0.02 : 0.16;
    rig.gain.gain.cancelScheduledValues(now);
    rig.gain.gain.setValueAtTime(Math.max(0.0001, rig.gain.gain.value), now);
    rig.gain.gain.exponentialRampToValueAtTime(0.0001, now + rel);
    const stopAt = now + rel + 0.03;
    try {
      rig.rumble.stop(stopAt);
      rig.rush.stop(stopAt);
      rig.lfo1.stop(stopAt);
      rig.lfo2.stop(stopAt);
    } catch {
      /* already stopped */
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.wantsMenuMusic && this.ctx?.state === 'running' && this.musicTimer === null) {
          this.beginMusicLoop();
        }
      });
    }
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
    this.activeVoices++;
    o.onended = () => {
      if (this.activeVoices > 0) this.activeVoices--;
    };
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
    this.activeVoices++;
    s.onended = () => {
      if (this.activeVoices > 0) this.activeVoices--;
    };
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  play(name: SfxName) {
    const c = this.ctx;
    if (!c || this.muted || c.state !== 'running') return;
    if (this.activeVoices >= MAX_SFX_VOICES && !CRITICAL_SFX.has(name)) return;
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
      case 'grenade':
        this.tone(185, 58, 0.18, 'sine', 0.42);
        this.noise(0.14, 0.36, 'lowpass', 950, 240);
        break;
      case 'shredder':
        this.noise(0.036, 0.3, 'bandpass', 1950, 820);
        this.tone(310, 95, 0.036, 'sawtooth', 0.14);
        break;
      case 'arc_cannon':
        this.noise(0.16, 0.34, 'highpass', 2600, 6800);
        this.tone(1600, 340, 0.14, 'sawtooth', 0.16);
        this.tone(820, 1900, 0.07, 'triangle', 0.12);
        break;
      case 'railgun':
        this.noise(0.42, 0.68, 'bandpass', 4200, 280);
        this.tone(1400, 90, 0.28, 'sawtooth', 0.26);
        this.tone(240, 38, 0.36, 'sine', 0.46);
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
      case 'flame':
        this.pumpFlame();
        break;
      case 'missile':
        this.noise(0.32, 0.34, 'bandpass', 900, 2900);
        this.tone(240, 680, 0.2, 'sawtooth', 0.12);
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
