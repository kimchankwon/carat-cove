import { clamp, rand } from './math';

type Wave = OscillatorType;
interface Tone { wave?: Wave; from: number; to?: number; time: number; gain?: number; at?: number; attack?: number; wet?: number; detune?: number }
interface Hiss { kind?: BiquadFilterType; from: number; to?: number; q?: number; time: number; gain?: number; at?: number; attack?: number; wet?: number }

export type HitVoice = 'goo' | 'static' | 'metal' | 'wing' | 'glass' | 'stone' | 'cloth' | 'boss';

const note = (semitone: number) => 440 * 2 ** ((semitone - 69) / 12);

interface Song { tempo: number; roots: number[]; chords: number[][]; scale: number[]; lead: Wave; bass: number[]; melody: (number | null)[] }

const SONGS: Record<string, Song> = {
  garden: { tempo: 116, roots: [53, 50, 55, 48], chords: [[0, 4, 7, 11], [0, 3, 7, 10], [0, 4, 7, 9], [0, 4, 7, 14]], scale: [0, 2, 4, 7, 9], lead: 'triangle', bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], melody: [4, null, 2, null, null, 3, null, 1, null, null, 2, null, 0, null, null, null] },
  night: { tempo: 124, roots: [45, 53, 48, 52], chords: [[0, 3, 7, 14], [0, 4, 7, 11], [0, 4, 7, 14], [0, 3, 7, 10]], scale: [0, 3, 5, 7, 10], lead: 'square', bass: [1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0], melody: [0, null, null, 3, null, 4, null, null, 2, null, 3, null, null, 1, null, null] },
  stage: { tempo: 134, roots: [50, 46, 53, 48], chords: [[0, 3, 7, 10], [0, 4, 7, 11], [0, 4, 7, 9], [0, 4, 7, 14]], scale: [0, 3, 5, 7, 10], lead: 'sawtooth', bass: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1], melody: [4, null, 4, null, 3, null, 2, null, null, 2, null, 3, null, 0, null, 1] },
  boss: { tempo: 146, roots: [50, 50, 46, 51], chords: [[0, 3, 7], [0, 3, 6], [0, 4, 7], [0, 4, 7]], scale: [0, 1, 3, 7, 8], lead: 'sawtooth', bass: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1], melody: [0, null, 0, 1, null, 0, null, 3, null, 0, null, 2, null, 1, null, 4] },
  title: { tempo: 92, roots: [53, 57, 50, 48], chords: [[0, 4, 7, 11], [0, 3, 7, 10], [0, 3, 7, 14], [0, 4, 7, 14]], scale: [0, 2, 4, 7, 9], lead: 'sine', bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], melody: [2, null, null, null, 4, null, null, 3, null, null, 1, null, null, null, 0, null] },
};
export type SongName = keyof typeof SONGS;

export class Audio {
  private context: AudioContext | null = null;
  private sfx!: GainNode;
  private music!: GainNode;
  private pump!: GainNode;
  private reverb!: ConvolverNode;
  private muffle!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private recent = new Map<string, number>();
  private song: Song = SONGS.title;
  private step = 0;
  private nextStep = 0;
  private lastBeat = 0;
  private streak = 0;
  private streakAt = 0;
  intensity = 0;
  sfxVolume = 0.8;
  musicVolume = 0.55;

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended' && !document.hidden) void this.context.resume();
      return;
    }
    const context = (this.context = new AudioContext({ latencyHint: 'interactive' }));
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;
    limiter.connect(context.destination);
    this.sfx = context.createGain();
    this.sfx.connect(limiter);
    this.muffle = context.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 18000;
    this.music = context.createGain();
    this.pump = context.createGain();
    this.pump.connect(this.muffle).connect(this.music).connect(limiter);
    this.reverb = context.createConvolver();
    const length = context.sampleRate * 1.7;
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
    }
    this.reverb.buffer = impulse;
    const wet = context.createGain();
    wet.gain.value = 0.42;
    this.reverb.connect(wet).connect(limiter);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.applyVolume();
    this.nextStep = context.currentTime + 0.08;
    window.setInterval(() => this.schedule(), 40);
    document.addEventListener('visibilitychange', () => void (document.hidden ? context.suspend() : context.resume()));
  }

  applyVolume() {
    if (!this.context) return;
    this.sfx.gain.setTargetAtTime(this.sfxVolume, this.context.currentTime, 0.02);
    this.music.gain.setTargetAtTime(this.musicVolume * 0.62, this.context.currentTime, 0.05);
  }

  setMuffled(muffled: boolean) {
    if (this.context) this.muffle.frequency.setTargetAtTime(muffled ? 520 : 18000, this.context.currentTime, 0.12);
  }

  play(name: SongName, intensity = 1) {
    this.intensity = intensity;
    if (this.song === SONGS[name]) return;
    this.song = SONGS[name];
    this.step = 0;
  }

  get beat() {
    if (!this.context) return 0;
    const span = 60 / this.song.tempo;
    return clamp(1 - (this.context.currentTime - this.lastBeat) / span, 0, 1) ** 2;
  }

  private tone(options: Tone, bus: AudioNode = this.sfx) {
    const context = this.context!;
    const { wave = 'sine', from, to = from, time, gain = 0.3, at = 0, attack = 0.002, wet = 0, detune = 0 } = options;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.type = wave;
    oscillator.detune.value = detune;
    oscillator.frequency.setValueAtTime(Math.max(20, from), start);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
    this.envelope(oscillator, start, time, gain, attack, wet, bus);
    oscillator.start(start);
    oscillator.stop(start + time + 0.03);
  }

  private hiss(options: Hiss, bus: AudioNode = this.sfx) {
    const context = this.context!;
    const { kind = 'bandpass', from, to = from, q = 1, time, gain = 0.3, at = 0, attack = 0.001, wet = 0 } = options;
    const start = context.currentTime + at;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = kind;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, start);
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + time);
    source.connect(filter);
    this.envelope(filter, start, time, gain, attack, wet, bus);
    source.start(start, Math.random() * 0.8);
    source.stop(start + time + 0.03);
  }

  private envelope(node: AudioNode, start: number, time: number, gain: number, attack: number, wet: number, bus: AudioNode) {
    const context = this.context!;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(attack + 0.01, time));
    node.connect(envelope).connect(bus);
    if (wet > 0) {
      const send = context.createGain();
      send.gain.value = wet * this.sfxVolume;
      envelope.connect(send).connect(this.reverb);
    }
  }

  private ready(name: string, gap = 0.035) {
    if (!this.context || this.context.state !== 'running') return false;
    const now = this.context.currentTime;
    if (now - (this.recent.get(name) ?? -1) < gap) return false;
    this.recent.set(name, now);
    return true;
  }

  hit(voice: HitVoice, power: number, critical = false) {
    if (!this.ready(`hit-${voice}`, 0.028)) return;
    const now = this.context!.currentTime;
    this.streak = now - this.streakAt < 0.7 ? Math.min(12, this.streak + 1) : 0;
    this.streakAt = now;
    const lift = 2 ** (this.streak / 26) * rand(0.95, 1.05);
    const loud = clamp(0.5 + power * 0.3, 0.45, 1);
    this.tone({ from: 190 * lift, to: 46, time: 0.12 + power * 0.04, gain: 0.55 * loud });
    this.hiss({ kind: 'highpass', from: 2600, time: 0.035, gain: 0.26 * loud });
    if (voice === 'goo') {
      this.tone({ from: 420 * lift, to: 130, time: 0.13, gain: 0.3 * loud });
      this.hiss({ from: 700, to: 260, q: 4, time: 0.14, gain: 0.5 * loud });
    } else if (voice === 'static') {
      this.tone({ wave: 'square', from: 980 * lift, to: 160, time: 0.07, gain: 0.13 * loud });
      this.hiss({ from: 5200, to: 1800, q: 6, time: 0.1, gain: 0.5 * loud });
    } else if (voice === 'metal') {
      for (const ratio of [1, 2.76, 5.4]) this.tone({ from: 390 * ratio * lift, time: 0.24 / ratio ** 0.3, gain: 0.12 * loud, wet: 0.2 });
    } else if (voice === 'wing') {
      this.hiss({ from: 2200, to: 700, q: 2, time: 0.11, gain: 0.45 * loud });
      this.tone({ wave: 'triangle', from: 820 * lift, to: 380, time: 0.09, gain: 0.2 * loud });
    } else if (voice === 'glass') {
      for (const ratio of [1, 1.5, 2.3]) this.tone({ wave: 'triangle', from: 1450 * ratio * lift, time: 0.16, gain: 0.09 * loud, wet: 0.35 });
    } else if (voice === 'stone') {
      this.tone({ wave: 'triangle', from: 130 * lift, to: 38, time: 0.22, gain: 0.6 * loud });
      this.hiss({ kind: 'lowpass', from: 900, to: 180, time: 0.17, gain: 0.55 * loud });
    } else if (voice === 'cloth') {
      this.hiss({ kind: 'lowpass', from: 1500, to: 280, time: 0.12, gain: 0.6 * loud });
    } else {
      this.tone({ wave: 'sawtooth', from: 160 * lift, to: 50, time: 0.18, gain: 0.24 * loud });
      this.hiss({ from: 1500, to: 400, q: 2, time: 0.15, gain: 0.42 * loud });
    }
    if (critical) {
      this.tone({ wave: 'triangle', from: 1760 * lift, to: 2640, time: 0.16, gain: 0.17, wet: 0.5 });
      this.tone({ from: 90, to: 32, time: 0.28, gain: 0.6 });
    }
  }

  death(voice: HitVoice, large: boolean) {
    if (!this.ready(`death-${voice}`, 0.05)) return;
    const depth = large ? 1.3 : 0.9;
    this.tone({ from: 150, to: 34, time: 0.3 * depth, gain: 0.6 });
    [0, 4, 7, 12].forEach((step, i) => this.tone({ wave: 'triangle', from: note(84 + step), time: 0.28, gain: 0.07, at: 0.05 + i * 0.035, wet: 0.6 }));
    if (voice === 'goo') {
      this.tone({ from: 240, to: 720, time: 0.1, gain: 0.35 });
      this.hiss({ from: 380, to: 1500, q: 5, time: 0.2, gain: 0.6 });
    } else if (voice === 'static') {
      for (let i = 0; i < 6; i++) this.tone({ wave: 'square', from: rand(200, 2400), time: 0.035, gain: 0.12, at: i * 0.036 });
      this.hiss({ kind: 'highpass', from: 6000, to: 700, time: 0.28, gain: 0.35 });
    } else if (voice === 'metal') {
      this.hiss({ from: 900, to: 120, time: 0.36, gain: 0.7, wet: 0.3 });
      for (let i = 0; i < 4; i++) this.tone({ from: rand(500, 1900), time: 0.2, gain: 0.1, at: i * 0.05, wet: 0.4 });
    } else if (voice === 'wing') {
      this.tone({ wave: 'triangle', from: 1200, to: 170, time: 0.42, gain: 0.25, wet: 0.3 });
      this.hiss({ from: 3000, to: 500, q: 2, time: 0.32, gain: 0.3 });
    } else if (voice === 'glass') {
      for (let i = 0; i < 9; i++) this.tone({ wave: 'triangle', from: rand(1500, 5200), time: 0.13, gain: 0.09, at: i * 0.024, wet: 0.5 });
      this.hiss({ kind: 'highpass', from: 4200, time: 0.26, gain: 0.32, wet: 0.3 });
    } else {
      this.hiss({ kind: 'lowpass', from: 1400, to: 90, time: 0.6 * depth, gain: 0.85, wet: 0.3 });
      this.tone({ from: 84, to: 26, time: 0.6 * depth, gain: 0.75 });
    }
  }

  swing(style: 'heavy' | 'swift' | 'voice', combo: number) {
    if (!this.ready('swing', 0.04)) return;
    if (style === 'heavy') {
      this.hiss({ from: 380 + combo * 90, to: 1500, q: 1.4, time: 0.17, gain: 0.42, attack: 0.03 });
      this.tone({ from: 120, to: 68, time: 0.13, gain: 0.25 });
    } else if (style === 'swift') this.hiss({ from: 1500 + combo * 260, to: 4600, q: 2.4, time: 0.1, gain: 0.32, attack: 0.02 });
    else {
      this.tone({ wave: 'triangle', from: note(76 + [0, 4, 7][combo % 3]), time: 0.16, gain: 0.2, wet: 0.35 });
      this.tone({ from: note(88 + [0, 4, 7][combo % 3]), time: 0.08, gain: 0.1 });
    }
  }

  dash() {
    if (!this.ready('dash')) return;
    this.hiss({ from: 700, to: 3600, q: 1.2, time: 0.2, gain: 0.45, attack: 0.02 });
    this.tone({ from: 260, to: 760, time: 0.14, gain: 0.16 });
  }

  step2(alternate: boolean) {
    if (!this.ready('step', 0.12)) return;
    this.hiss({ kind: 'lowpass', from: alternate ? 520 : 640, time: 0.045, gain: 0.13 });
  }

  skill(color: number) {
    if (!this.ready('skill', 0.05)) return;
    const root = 60 + (color % 7);
    [0, 7, 12, 16].forEach((step, i) => this.tone({ wave: i % 2 ? 'triangle' : 'sawtooth', from: note(root + step), to: note(root + step + 12), time: 0.32, gain: 0.08, at: i * 0.028, wet: 0.5 }));
    this.tone({ from: 110, to: 40, time: 0.32, gain: 0.5 });
    this.hiss({ from: 900, to: 5200, time: 0.28, gain: 0.3, attack: 0.05 });
  }

  ultimate() {
    if (!this.ready('ultimate')) return;
    this.hiss({ from: 260, to: 6000, q: 1.2, time: 0.55, gain: 0.5, attack: 0.45, wet: 0.4 });
    [0, 4, 7, 11, 14].forEach((step, i) => this.tone({ wave: 'sawtooth', from: note(57 + step), time: 1.4, gain: 0.08, at: 0.5, wet: 0.7, detune: (i - 2) * 6 }));
    this.tone({ from: 96, to: 24, time: 1.1, gain: 0.95, at: 0.5 });
    this.hiss({ kind: 'lowpass', from: 3800, to: 110, time: 0.9, gain: 0.7, at: 0.5, wet: 0.4 });
  }

  boom(size: number) {
    if (!this.ready('boom', 0.05)) return;
    this.tone({ from: 130, to: 26, time: 0.35 + size * 0.2, gain: 0.6 + size * 0.15 });
    this.hiss({ kind: 'lowpass', from: 2400, to: 90, time: 0.32 + size * 0.15, gain: 0.55, wet: 0.25 });
  }

  element(kind: 'spark' | 'frost' | 'bloom' | 'bass') {
    if (!this.ready(kind, 0.07)) return;
    if (kind === 'spark') this.hiss({ from: 6200, to: 2400, q: 7, time: 0.13, gain: 0.42 });
    else if (kind === 'frost') [0, 5, 9].forEach((s, i) => this.tone({ wave: 'triangle', from: note(93 + s), time: 0.2, gain: 0.07, at: i * 0.03, wet: 0.5 }));
    else if (kind === 'bloom') this.tone({ wave: 'triangle', from: 520, to: 880, time: 0.16, gain: 0.12, wet: 0.4 });
    else this.tone({ from: 100, to: 34, time: 0.28, gain: 0.6 });
  }

  hurt() {
    if (!this.ready('hurt', 0.1)) return;
    this.tone({ wave: 'sawtooth', from: 320, to: 74, time: 0.26, gain: 0.32 });
    this.tone({ from: 140, to: 36, time: 0.3, gain: 0.75 });
    this.hiss({ from: 1100, to: 260, time: 0.2, gain: 0.5 });
  }

  enemyShot() {
    if (this.ready('enemy-shot', 0.06)) this.tone({ wave: 'square', from: 620, to: 210, time: 0.13, gain: 0.08 });
  }

  warn() {
    if (!this.ready('warn', 0.14)) return;
    this.tone({ wave: 'square', from: 640, time: 0.06, gain: 0.07 });
    this.tone({ wave: 'square', from: 860, time: 0.07, gain: 0.07, at: 0.075 });
  }

  pickup(chain: number) {
    if (!this.ready('pickup', 0.03)) return;
    const pitch = note(79 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, chain)]);
    this.tone({ from: pitch, time: 0.1, gain: 0.13, wet: 0.2 });
    this.tone({ from: pitch * 2, time: 0.07, gain: 0.06, at: 0.03 });
  }

  ui(kind: 'move' | 'pick' | 'deny' | 'clear' | 'heal' | 'over' | 'win') {
    if (!this.ready(`ui-${kind}`, 0.04)) return;
    const chime = (steps: number[], gap: number, gain: number, base = 72) => steps.forEach((s, i) => this.tone({ wave: 'triangle', from: note(base + s), time: 0.42, gain, at: i * gap, wet: 0.5 }));
    if (kind === 'move') this.tone({ from: 720, to: 900, time: 0.05, gain: 0.09 });
    else if (kind === 'pick') chime([0, 7, 12], 0.05, 0.15);
    else if (kind === 'deny') this.tone({ wave: 'square', from: 190, to: 140, time: 0.13, gain: 0.12 });
    else if (kind === 'clear') chime([0, 4, 7, 12, 16], 0.075, 0.18);
    else if (kind === 'heal') chime([0, 5, 9, 12], 0.06, 0.13, 76);
    else if (kind === 'over') chime([12, 8, 5, 0], 0.22, 0.17, 57);
    else chime([0, 4, 7, 12, 11, 12, 16, 19, 24], 0.13, 0.19, 67);
  }

  roar() {
    if (!this.ready('roar', 0.3)) return;
    this.tone({ wave: 'sawtooth', from: 96, to: 48, time: 1.1, gain: 0.34, attack: 0.12, wet: 0.6 });
    this.tone({ wave: 'sawtooth', from: 101, to: 43, time: 1.1, gain: 0.3, attack: 0.12, wet: 0.6 });
    this.hiss({ kind: 'lowpass', from: 1300, to: 200, time: 1, gain: 0.55, attack: 0.1, wet: 0.4 });
  }

  private schedule() {
    const context = this.context!;
    if (context.state !== 'running') return;
    if (this.nextStep < context.currentTime - 0.3) this.nextStep = context.currentTime + 0.05;
    const span = 60 / this.song.tempo / 4;
    while (this.nextStep < context.currentTime + 0.16) {
      this.playStep(this.step, this.nextStep - context.currentTime, span);
      this.step = (this.step + 1) % 256;
      this.nextStep += span;
    }
  }

  private playStep(step: number, at: number, span: number) {
    const { song, pump, intensity } = this;
    const beat = step % 16;
    const bar = Math.floor(step / 16);
    const root = song.roots[bar % 4];
    const chord = song.chords[bar % 4];
    const context = this.context!;
    if (beat % 4 === 0) this.lastBeat = context.currentTime + at;
    if (beat === 0) for (const interval of chord) {
      this.tone({ wave: 'triangle', from: note(root + 12 + interval), time: span * 17, gain: 0.05, at, attack: 0.16 }, pump);
      this.tone({ wave: 'sawtooth', from: note(root + 12 + interval), time: span * 15, gain: 0.011, at, attack: 0.25, detune: 9 }, pump);
    }
    if (song.bass[beat]) {
      this.tone({ wave: 'triangle', from: note(root - 12), time: span * 1.7, gain: 0.26, at, attack: 0.006 }, pump);
      if (intensity > 1) this.tone({ wave: 'sawtooth', from: note(root), time: span, gain: 0.04, at }, pump);
    }
    if (intensity > 0) {
      if (beat % 4 === 0) {
        this.tone({ from: 148, to: 43, time: 0.19, gain: 0.55, at }, this.muffle);
        pump.gain.setValueAtTime(0.5, context.currentTime + at);
        pump.gain.linearRampToValueAtTime(1, context.currentTime + at + span * 2.8);
      }
      if (beat % 8 === 4) {
        this.hiss({ from: 1900, q: 0.8, time: 0.16, gain: 0.26, at }, this.muffle);
        this.tone({ wave: 'triangle', from: 220, to: 150, time: 0.09, gain: 0.16, at }, this.muffle);
      }
      if (beat % 2 === 0 || intensity > 1) this.hiss({ kind: 'highpass', from: 8200, time: beat % 4 === 2 ? 0.085 : 0.028, gain: 0.07, at }, this.muffle);
    }
    if (intensity > 0 || song === SONGS.title) {
      const arp = chord[(step * 3) % chord.length];
      if (step % 2 === 0) this.tone({ from: note(root + 24 + arp), time: span * 2.4, gain: 0.035, at }, pump);
    }
    const degree = song.melody[(beat + (bar % 2) * 3) % 16];
    if (degree !== null && (bar % 8 > 1 || intensity > 1)) {
      const key = song.roots[0] + 24 + song.scale[(degree + (bar % 4 === 3 ? 1 : 0)) % 5];
      this.tone({ wave: song.lead, from: note(key), time: span * 3, gain: song.lead === 'sine' ? 0.1 : song.lead === 'triangle' ? 0.085 : 0.032, at, attack: 0.008 }, pump);
    }
  }
}
