import { clamp, rand } from './math';
import { SIDES, TITLE, type Comp, type Song } from './songs';

type Wave = OscillatorType;
interface Tone { wave?: Wave; from: number; to?: number; time: number; gain?: number; at?: number; attack?: number; wet?: number; detune?: number }
interface Chip { pitches: number[]; duty: number; time: number; gain: number; at: number; rate?: number; hold?: number; vibrato?: number; slide?: number }
interface Hiss { kind?: BiquadFilterType; from: number; to?: number; q?: number; time: number; gain?: number; at?: number; attack?: number; wet?: number }

export type HitVoice = 'cloud' | 'storm' | 'tape' | 'radio' | 'cone' | 'sun' | 'speaker' | 'bucket' | 'glass';

const CHIPS: Record<Comp, { duty: number; lift: number; rate: number; length: number; gain: number }> = {
  brass: { duty: 0.25, lift: 0, rate: 0.018, length: 1.6, gain: 0.075 },
  rock: { duty: 0.5, lift: -12, rate: 0.016, length: 1.9, gain: 0.07 },
  guitar: { duty: 0.25, lift: 0, rate: 0.024, length: 1, gain: 0.07 },
  clav: { duty: 0.125, lift: 0, rate: 0.022, length: 0.7, gain: 0.09 },
  piano: { duty: 0.5, lift: 0, rate: 0.03, length: 1.8, gain: 0.05 },
  keys: { duty: 0.5, lift: 0, rate: 0.045, length: 3, gain: 0.04 },
  strings: { duty: 0.25, lift: 12, rate: 0.035, length: 3, gain: 0.04 },
  pluck: { duty: 0.125, lift: 12, rate: 0.05, length: 2.4, gain: 0.055 },
  synth: { duty: 0.5, lift: 0, rate: 0.028, length: 2, gain: 0.05 },
};
const LEAD_DUTY: Record<string, number> = { square: 0.5, sawtooth: 0.25, triangle: 0.5, sine: 0.5 };

const note = (semitone: number) => 440 * 2 ** ((semitone - 69) / 12);

export class Audio {
  private context: AudioContext | null = null;
  private sfx!: GainNode;
  private music!: GainNode;
  private pump!: GainNode;
  private reverb!: ConvolverNode;
  private muffle!: BiquadFilterNode;
  private musicSend!: GainNode;
  private noise!: AudioBuffer;
  private pulses = new Map<number, PeriodicWave>();
  private recent = new Map<string, number>();
  private song: Song = TITLE;
  private queued: Song | null = null;
  private step = 0;
  private nextStep = 0;
  private lastBeat = 0;
  private streak = 0;
  private streakAt = 0;
  private scheduler = 0;
  intensity = 0;
  sfxVolume = 0.8;
  musicVolume = 0.55;

  close() {
    window.clearInterval(this.scheduler);
    void this.context?.close();
  }

  unlock() {
    if (this.context?.state === 'closed') return;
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
    this.musicSend = context.createGain();
    this.musicSend.connect(this.reverb);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    this.applyVolume();
    this.nextStep = context.currentTime + 0.08;
    this.scheduler = window.setInterval(() => this.schedule(), 40);
    document.addEventListener('visibilitychange', () => { if (context.state !== 'closed') void (document.hidden ? context.suspend() : context.resume()); });
  }

  applyVolume() {
    if (!this.context) return;
    this.sfx.gain.setTargetAtTime(this.sfxVolume, this.context.currentTime, 0.02);
    this.music.gain.setTargetAtTime(this.musicVolume * 0.62 * this.song.level, this.context.currentTime, 0.05);
    this.musicSend.gain.setTargetAtTime(this.musicVolume * 0.62 * this.song.level, this.context.currentTime, 0.05);
  }

  setMuffled(muffled: boolean) {
    if (this.context) this.muffle.frequency.setTargetAtTime(muffled ? 520 : 18000, this.context.currentTime, 0.12);
  }

  play(name: 'title' | number, intensity = 1, side: 0 | 1 = 0) {
    this.intensity = intensity;
    this.queued = null;
    const song = name === 'title' ? TITLE : SIDES[(name - 1) % SIDES.length][side];
    if (this.song === song) return;
    this.song = song;
    this.step = 0;
    this.applyVolume();
  }

  flip() {
    const album = SIDES.find(([first]) => first === this.song);
    if (!album) return;
    this.queued = album[1];
    if (this.context?.state === 'running') {
      this.hiss({ from: 3200, to: 260, q: 3, time: 0.5, gain: 0.22, attack: 0.03 }, this.muffle);
      this.hiss({ from: 2400, q: 5, time: 0.05, gain: 0.4, at: 0.5 }, this.muffle);
    }
  }

  get bar() { return 240 / this.song.tempo; }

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
      send.gain.value = bus === this.muffle ? wet : wet * this.sfxVolume;
      envelope.connect(send).connect(bus === this.muffle ? this.musicSend : this.reverb);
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
    if (voice === 'cloud' || voice === 'storm') {
      this.hiss({ kind: 'lowpass', from: 1500, to: 300, time: 0.13, gain: 0.55 * loud });
      this.tone({ from: 520 * lift, to: 300, time: 0.09, gain: 0.2 * loud });
      if (voice === 'storm') this.hiss({ kind: 'lowpass', from: 420, to: 90, time: 0.3, gain: 0.5 * loud, wet: 0.2 });
    } else if (voice === 'tape') {
      this.hiss({ from: 2400, to: 1300, q: 5, time: 0.05, gain: 0.6 * loud });
      this.tone({ wave: 'sawtooth', from: 760 * lift, to: 1500, time: 0.07, gain: 0.07 * loud, at: 0.02 });
    } else if (voice === 'radio') {
      this.hiss({ from: 1200, to: 4200, q: 9, time: 0.1, gain: 0.6 * loud });
      this.tone({ wave: 'square', from: note(76 + ((this.streak * 2) % 7)), time: 0.05, gain: 0.07 * loud });
    } else if (voice === 'cone') {
      this.tone({ wave: 'triangle', from: 340 * lift, to: 215, time: 0.15, gain: 0.42 * loud });
      this.hiss({ from: 900, q: 3, time: 0.05, gain: 0.3 * loud });
    } else if (voice === 'sun') {
      for (const ratio of [1, 2, 3.01]) this.tone({ wave: 'triangle', from: 880 * ratio * lift, time: 0.2 / ratio, gain: 0.12 * loud, wet: 0.3 });
    } else if (voice === 'speaker') {
      this.tone({ from: 95, to: 34, time: 0.26, gain: 0.75 * loud });
      this.hiss({ kind: 'lowpass', from: 700, to: 200, time: 0.12, gain: 0.45 * loud });
    } else if (voice === 'bucket') {
      for (const ratio of [1, 2.7, 4.9]) this.tone({ from: 430 * ratio * lift, time: 0.22 / ratio ** 0.4, gain: 0.11 * loud, wet: 0.15 });
      this.hiss({ from: 700, to: 1700, q: 3, time: 0.1, gain: 0.3 * loud });
    } else for (const ratio of [1, 1.5, 2.3]) this.tone({ wave: 'triangle', from: 1450 * ratio * lift, time: 0.16, gain: 0.09 * loud, wet: 0.35 });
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
    if (voice === 'cloud' || voice === 'storm') {
      this.hiss({ kind: 'lowpass', from: 2200, to: 260, time: 0.3 * depth, gain: 0.7 });
      this.tone({ from: 380, to: 900, time: 0.11, gain: 0.26 });
      if (voice === 'storm') this.hiss({ kind: 'lowpass', from: 900, to: 60, time: 1.5, gain: 0.9, wet: 0.5 });
    } else if (voice === 'tape') {
      this.tone({ wave: 'sawtooth', from: 300, to: 2600, time: 0.3, gain: 0.11 });
      this.tone({ wave: 'square', from: 420, to: 3300, time: 0.26, gain: 0.05, at: 0.03 });
      this.hiss({ from: 1600, q: 6, time: 0.06, gain: 0.7, at: 0.31 });
    } else if (voice === 'radio') {
      this.hiss({ from: 500, to: 6200, q: 7, time: 0.34, gain: 0.55 });
      [7, 4, 0].forEach((step, i) => this.tone({ wave: 'square', from: note(72 + step), time: 0.07, gain: 0.08, at: i * 0.07 }));
    } else if (voice === 'cone') [360, 300, 240].forEach((from, i) => this.tone({ wave: 'triangle', from, to: from * 0.72, time: 0.12, gain: 0.36 - i * 0.08, at: i * 0.1 }));
    else if (voice === 'sun') [84, 88, 91, 96].forEach((step, i) => this.tone({ wave: 'triangle', from: note(step), time: 0.34, gain: 0.11, at: i * 0.045, wet: 0.5 }));
    else if (voice === 'speaker') {
      this.tone({ from: 110, to: 24, time: 0.7 * depth, gain: 0.95 });
      this.hiss({ from: 3200, to: 160, q: 2, time: 0.5, gain: 0.5, wet: 0.3 });
    } else if (voice === 'bucket') {
      this.hiss({ from: 420, to: 2100, q: 3, time: 0.26, gain: 0.65 });
      for (let i = 0; i < 4; i++) this.tone({ from: 520 + i * 210, time: 0.16, gain: 0.11, at: i * 0.075, wet: 0.3 });
    } else {
      for (let i = 0; i < 9; i++) this.tone({ wave: 'triangle', from: rand(1500, 5200), time: 0.13, gain: 0.09, at: i * 0.024, wet: 0.5 });
      this.hiss({ kind: 'highpass', from: 4200, time: 0.26, gain: 0.32, wet: 0.3 });
    }
  }

  private clap(at: number, gain: number, bus: AudioNode = this.sfx) {
    for (const [late, share] of [[0, 0.6], [0.012, 0.7], [0.026, 1]]) this.hiss({ from: 1350, q: 1.1, time: 0.03 + share * 0.09, gain: gain * share, at: at + late }, bus);
  }

  clapNow() {
    if (this.ready('clap-now', 0.1)) { this.clap(0, 0.7); this.clap(0.02, 0.5); this.hiss({ from: 1800, to: 700, time: 0.4, gain: 0.25, wet: 0.6 }); }
  }

  crack() {
    if (!this.ready('crack', 0.1)) return;
    this.hiss({ from: 2600, q: 2, time: 0.05, gain: 0.7, wet: 0.3 });
    this.tone({ wave: 'triangle', from: 980, to: 620, time: 0.09, gain: 0.4 });
  }

  strum() {
    if (!this.ready('strum', 0.2)) return;
    [40, 47, 52, 56, 59, 64].forEach((step, i) => this.tone({ wave: 'sawtooth', from: note(step), time: 1.1, gain: 0.09, at: i * 0.035, wet: 0.3 }));
  }

  pop() {
    if (this.ready('pop', 0.1)) { this.tone({ from: 420, to: 980, time: 0.07, gain: 0.2 }); this.tone({ wave: 'square', from: 1180, time: 0.04, gain: 0.05, at: 0.06 }); }
  }

  private shout(at: number, gain: number, bus: AudioNode = this.sfx, pitch = 220) {
    const context = this.context!;
    const start = context.currentTime + at;
    const mouth = [[480, 360, 1], [1900, 2300, 0.55]].map(([from, to, share]) => {
      const formant = context.createBiquadFilter();
      formant.type = 'bandpass';
      formant.Q.value = 5;
      formant.frequency.setValueAtTime(from, start);
      formant.frequency.linearRampToValueAtTime(to, start + 0.16);
      this.envelope(formant, start, 0.24, gain * share, 0.018, 0.25, bus);
      return formant;
    });
    for (const spread of [0.75, 0.99, 1.01, 1.26, 1.5]) {
      const voice = context.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch * spread * 0.92, start);
      voice.frequency.linearRampToValueAtTime(pitch * spread * 1.06, start + 0.05);
      voice.frequency.linearRampToValueAtTime(pitch * spread * 0.86, start + 0.24);
      mouth.forEach((formant) => voice.connect(formant));
      voice.start(start);
      voice.stop(start + 0.28);
    }
  }

  chant() {
    if (!this.ready('chant', 0.5)) return;
    [0, 0.2, 0.4].forEach((at, i) => { this.clap(at, 0.3); this.shout(at, 0.42, this.sfx, 210 + i * 24); });
  }

  cheer(size: number) {
    if (!this.ready('cheer', 0.4)) return;
    this.hiss({ from: 900, to: 1500, q: 0.7, time: 0.8 + size, gain: 0.2 * size + 0.08, attack: 0.22, wet: 0.5 });
    this.hiss({ from: 2300, to: 1800, q: 1.4, time: 0.7 + size, gain: 0.1 * size + 0.04, attack: 0.3, wet: 0.5 });
    for (let i = 0; i < 10 * size; i++) this.clap(rand(0.1, 0.9 + size * 0.5), rand(0.04, 0.1));
    if (size >= 1) this.shout(0.12, 0.3, this.sfx, 240);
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

  ui(kind: 'move' | 'pick' | 'deny' | 'clear' | 'heal' | 'over' | 'win' | 'light') {
    if (!this.ready(`ui-${kind}`, 0.04)) return;
    const chime = (steps: number[], gap: number, gain: number, base = 72) => steps.forEach((s, i) => this.tone({ wave: 'triangle', from: note(base + s), time: 0.42, gain, at: i * gap, wet: 0.5 }));
    if (kind === 'move') this.tone({ from: 720, to: 900, time: 0.05, gain: 0.09 });
    else if (kind === 'pick') chime([0, 7, 12], 0.05, 0.15);
    else if (kind === 'deny') this.tone({ wave: 'square', from: 190, to: 140, time: 0.13, gain: 0.12 });
    else if (kind === 'clear') chime([0, 4, 7, 12, 16], 0.075, 0.18);
    else if (kind === 'heal') chime([0, 5, 9, 12], 0.06, 0.13, 76);
    else if (kind === 'light') { chime([0, 4, 7, 11, 14, 19], 0.045, 0.13, 74); this.tone({ from: 180, to: 720, time: 0.35, gain: 0.14, attack: 0.1 }); }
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
    while (this.nextStep < context.currentTime + 0.16) {
      if (this.queued && this.step % 8 === 0) {
        this.song = this.queued;
        this.queued = null;
        this.step = 0;
        this.applyVolume();
      }
      const span = 60 / this.song.tempo / 4;
      this.playStep(this.step, this.nextStep - context.currentTime, span);
      this.step = (this.step + 1) % 256;
      this.nextStep += span;
    }
  }

  private pulse(duty: number) {
    let wave = this.pulses.get(duty);
    if (!wave) {
      const real = new Float32Array(40);
      const imaginary = new Float32Array(40);
      for (let n = 1; n < 40; n++) {
        real[n] = Math.sin(2 * Math.PI * n * duty) / (n * Math.PI);
        imaginary[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (n * Math.PI);
      }
      wave = this.context!.createPeriodicWave(real, imaginary);
      this.pulses.set(duty, wave);
    }
    return wave;
  }

  private chip({ pitches, duty, time, gain, at, rate = 0, hold = 0.7, vibrato = 0, slide = 0 }: Chip) {
    const context = this.context!;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.setPeriodicWave(this.pulse(duty));
    const envelope = context.createGain();
    if (rate) for (let i = 0; i * rate < time; i++) oscillator.frequency.setValueAtTime(note(pitches[i % pitches.length]), start + i * rate);
    else {
      const pitch = note(pitches[0]);
      oscillator.frequency.setValueAtTime(pitch * 2 ** (slide / 12), start);
      if (slide) oscillator.frequency.setValueAtTime(pitch, start + 0.028);
      if (vibrato) for (let i = 0; i * 0.035 < time - 0.12; i++) oscillator.frequency.setValueAtTime(pitch * (i % 4 < 2 ? 1 + vibrato : 1 - vibrato), start + 0.12 + i * 0.035);
    }
    envelope.gain.setValueAtTime(gain, start);
    for (let level = 1; level < 5; level++) envelope.gain.setValueAtTime(gain * (1 - (level / 5) * (1 - hold * 0.5)), start + (time * level) / 6);
    envelope.gain.setValueAtTime(gain * hold * 0.4, start + time * 0.88);
    envelope.gain.linearRampToValueAtTime(0, start + time);
    oscillator.connect(envelope).connect(this.pump);
    oscillator.start(start);
    oscillator.stop(start + time + 0.01);
  }

  private stab(kind: Comp, root: number, chord: number[], at: number, span: number) {
    const { duty, lift, rate, length, gain } = CHIPS[kind];
    const pitches = chord.map((interval) => root + lift + interval);
    this.chip({ pitches, duty, time: span * length, gain, at, rate });
    if (kind === 'rock' || kind === 'brass') this.chip({ pitches: [root + lift - 12], duty: 0.5, time: span * length, gain: gain * 0.6, at, slide: -1 });
  }

  private playStep(step: number, onGrid: number, span: number) {
    const { song, pump, intensity } = this;
    const beat = step % 16;
    const bar = Math.floor(step / 16);
    const at = onGrid + (beat % 2 ? span * song.swing * 2 : 0);
    const root = song.roots[bar % 4];
    const chord = song.chords[bar % 4];
    const context = this.context!;
    const playing = intensity > 0;
    if (beat % 4 === 0) this.lastBeat = context.currentTime + at;
    const full = playing && (bar % 8 > 1 || intensity > 1);
    if (beat === 0) for (const interval of chord) this.tone({ wave: 'triangle', from: note(root + 12 + interval), time: span * 17, gain: (song === TITLE ? 0.045 : 0.018) * song.pad, at, attack: 0.16 }, pump);
    if (song.bass[beat]) {
      const low = root - (song.bass[beat] === 2 ? 0 : 12);
      this.tone({ wave: 'triangle', from: note(low + (playing ? 12 : 0)), to: note(low), time: span * 1.7, gain: 0.27, at }, pump);
      if (playing) this.chip({ pitches: [low], duty: 0.25, time: span * 0.9, gain: 0.05 + intensity * 0.012, at });
    }
    if (song.stab[beat] && full) this.stab(song.comp, root + 12, chord, at, span);
    if (song !== TITLE && (playing || beat % 4 === 0)) {
      const run = [...chord, chord[1] + 12, chord[2], chord[1]];
      this.chip({ pitches: [root + 24 + run[step % run.length]], duty: 0.125, time: span * 0.8, gain: bar % 16 > 7 ? 0.03 : 0.02, at, hold: 0.2 });
    }
    if (playing && bar % 4 === 3 && (beat === 10 || beat === 14)) this.shout(at, 0.15, this.muffle, note(root + 9));
    if (playing) {
      if (song.kick[beat]) {
        this.tone({ from: 148, to: 43, time: 0.19, gain: 0.55, at }, this.muffle);
        pump.gain.setValueAtTime(0.5, context.currentTime + at);
        pump.gain.linearRampToValueAtTime(1, context.currentTime + at + span * 1.8);
      }
      if (song.snare[beat]) {
        this.hiss({ kind: 'highpass', from: 1100, time: 0.12, gain: 0.2, at }, this.muffle);
        this.clap(at, 0.14, this.muffle);
        this.tone({ wave: 'square', from: 330, to: 110, time: 0.06, gain: 0.07, at }, this.muffle);
      }
      if (song.hat[beat]) this.hiss({ kind: 'highpass', from: 7200, time: song.hat[beat] === 2 ? 0.09 : 0.022, gain: 0.08, at }, this.muffle);
      if (bar % 8 === 7 && beat > 11) this.tone({ wave: 'triangle', from: 260 - (beat - 12) * 36, to: 110, time: 0.13, gain: 0.24, at }, this.muffle);
    }
    if (song === TITLE) {
      const arp = chord[(step * 3) % chord.length];
      if (step % 2 === 0) this.tone({ from: note(root + 24 + arp), time: span * 2.4, gain: 0.035, at }, pump);
    }
    const pitch = song.melody[bar % 4][beat];
    if (pitch === null) return;
    if (song === TITLE || !playing) {
      this.tone({ wave: song.lead, from: note(pitch), time: span * 3, gain: song.lead === 'sine' || song.lead === 'triangle' ? 0.09 : 0.03, at, attack: 0.008 }, pump);
      return;
    }
    if (!full) return;
    const line = song.melody[bar % 4];
    let length = 1;
    while (length < 6 && beat + length < 16 && line[beat + length] === null) length++;
    const duty = LEAD_DUTY[song.lead];
    this.chip({ pitches: [pitch], duty, time: span * length * 0.95, gain: 0.085, at, vibrato: length > 2 ? 0.006 : 0, slide: length > 1 ? -1 : 0 });
    this.chip({ pitches: [pitch], duty, time: span * Math.min(length, 2) * 0.9, gain: 0.026, at: at + span * 3, hold: 0.3 });
    if (bar % 16 > 7) this.chip({ pitches: [pitch + 12], duty: 0.125, time: span * length * 0.8, gain: 0.034, at });
  }
}
