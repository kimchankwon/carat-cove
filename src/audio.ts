import { isNight } from './clock.ts';
import { clamp, pick } from './math.ts';

export type Effect = 'step' | 'sand' | 'wood' | 'pick' | 'coin' | 'place' | 'lift' | 'open' | 'close' | 'splash' | 'bite' | 'catch' | 'miss' | 'shake' | 'knock' | 'craft' | 'star' | 'error' | 'door' | 'chirp' | 'munch' | 'gong';
const note = (semitones: number) => 220 * 2 ** (semitones / 12);
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const CHORDS = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]];

export class Audio {
  private context: AudioContext | null = null;
  private music!: GainNode;
  private sound!: GainNode;
  private nextBeat = 0;
  private beat = 0;
  private melody = 4;
  private ducked = false;
  musicVolume = 0.6;
  soundVolume = 0.8;
  hour = 12;
  party = false;
  private beds: Record<'sea' | 'river' | 'rain', GainNode> | null = null;
  private wild = false;
  private chirpAt = 0;

  start() {
    if (this.context) {
      void this.context.resume();
      return;
    }
    this.context = new AudioContext();
    const squeeze = this.context.createDynamicsCompressor();
    squeeze.connect(this.context.destination);
    this.music = this.context.createGain();
    this.sound = this.context.createGain();
    const echo = this.context.createDelay(1);
    echo.delayTime.value = 0.36;
    const fade = this.context.createGain();
    fade.gain.value = 0.26;
    this.music.connect(squeeze);
    this.music.connect(echo);
    echo.connect(fade);
    fade.connect(echo);
    fade.connect(squeeze);
    this.sound.connect(squeeze);
    this.beds = { sea: this.bed(420, 0.4, 0.13), river: this.bed(1500, 0.7, 0.31), rain: this.bed(3400, 0.3, 0) };
    this.level();
    this.nextBeat = this.context.currentTime + 0.2;
    window.setInterval(() => this.schedule(), 120);
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.context!.suspend() : this.context!.resume()));
  }

  private bed(frequency: number, q: number, swell: number) {
    const context = this.context!;
    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = frequency > 3000 ? 'highpass' : 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const motion = context.createGain();
    if (swell) {
      const wave = context.createOscillator();
      const depth = context.createGain();
      wave.frequency.value = swell;
      depth.gain.value = 0.45;
      motion.gain.value = 0.55;
      wave.connect(depth).connect(motion.gain);
      wave.start();
    }
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(motion).connect(gain).connect(this.sound);
    source.start();
    return gain;
  }

  surroundings(sea: number, river: number, rain: number, wild: boolean) {
    this.wild = wild;
    if (!this.beds || !this.context) return;
    const now = this.context.currentTime;
    this.beds.sea.gain.setTargetAtTime(sea * sea * 0.42, now, 0.8);
    this.beds.river.gain.setTargetAtTime(river * river * 0.13, now, 0.8);
    this.beds.rain.gain.setTargetAtTime(rain * 0.09, now, 0.8);
  }

  private wildlife() {
    const { context } = this;
    if (!context || context.state !== 'running' || !this.wild || context.currentTime < this.chirpAt) return;
    const now = context.currentTime + 0.05;
    if (isNight(this.hour)) {
      for (let i = 0; i < 4; i++) this.tone(now + i * 0.055, 4300, 0.035, 0.022, 'sine', this.sound);
      this.chirpAt = now + 0.7 + Math.random() * 2.4;
      return;
    }
    const start = 2100 + Math.random() * 1300;
    const count = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) this.tone(now + i * 0.12, start * (1 + (i % 2) * 0.12), 0.08, 0.035, 'sine', this.sound, 1.25);
    this.chirpAt = now + 3 + Math.random() * 8;
  }

  private groove() {
    const pace = 0.23;
    const step = this.beat % 16;
    const bar = Math.floor(this.beat / 16) % CHORDS.length;
    const chord = CHORDS[bar];
    const at = this.nextBeat;
    if (step % 4 === 0) this.tone(at, 128, 0.2, 0.62, 'sine', this.music, 0.36);
    if (step % 8 === 4) this.tone(at, 330, 0.09, 0.22, 'triangle', this.music, 0.5);
    if (step % 2) this.tone(at, 6200, 0.025, 0.03, 'square', this.music);
    if (step % 4 !== 0) this.tone(at, note(chord[0] - 12 + (step % 8 > 5 ? 12 : 0)), pace * 0.9, 0.27, 'triangle', this.music);
    if ([0, 3, 6, 10, 12].includes(step)) chord.forEach((tone) => this.tone(at, note(tone + 12), pace * 1.3, 0.05, 'square', this.music));
    if (step % 2 === 0 || Math.random() < 0.3) {
      this.melody = clamp(this.melody + pick([-2, -1, 1, 1, 2]), 2, SCALE.length - 1);
      this.tone(at, note(SCALE[this.melody] + 24), pace * 1.7, 0.1, 'triangle', this.music);
    }
    this.nextBeat += pace;
    this.beat++;
  }

  level(music = this.musicVolume, sound = this.soundVolume) {
    this.musicVolume = music;
    this.soundVolume = sound;
    if (!this.context) return;
    this.music.gain.setTargetAtTime(this.ducked ? 0 : music * 0.3, this.context.currentTime, 0.4);
    this.sound.gain.setTargetAtTime(sound * 0.55, this.context.currentTime, 0.05);
  }

  duck(on: boolean) {
    this.ducked = on;
    this.level();
  }

  private tone(at: number, frequency: number, length: number, volume: number, type: OscillatorType, out: AudioNode, slide = 1) {
    const { context } = this;
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (slide !== 1) oscillator.frequency.exponentialRampToValueAtTime(frequency * slide, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + length + 0.05);
  }

  private schedule() {
    const { context } = this;
    this.wildlife();
    if (!context || context.state !== 'running' || this.ducked || this.musicVolume === 0) {
      if (context) this.nextBeat = Math.max(this.nextBeat, context.currentTime + 0.1);
      return;
    }
    const night = isNight(this.hour);
    const pace = night ? 0.44 : this.hour < 10 ? 0.36 : 0.31;
    while (this.nextBeat < context.currentTime + 0.5) {
      if (this.party) { this.groove(); continue; }
      const bar = Math.floor(this.beat / 8) % CHORDS.length;
      const step = this.beat % 8;
      const root = night ? -3 : this.hour < 10 ? 2 : 0;
      const chord = CHORDS[bar];
      if (step === 0) {
        this.tone(this.nextBeat, note(chord[0] + root - 12), pace * 6, 0.34, 'triangle', this.music);
        if (night) chord.forEach((tone) => this.tone(this.nextBeat, note(tone + root), pace * 7, 0.08, 'sine', this.music));
      }
      if (!night && step % 2 === 0) this.tone(this.nextBeat + (step % 4 ? 0.02 : 0), note(chord[(step / 2 + bar) % 4] + root), pace * 1.6, 0.13, 'triangle', this.music);
      if (Math.random() < (night ? 0.26 : 0.46) && (step !== 7 || !night)) {
        this.melody = clamp(this.melody + pick([-2, -1, -1, 1, 1, 2]), 0, SCALE.length - 1);
        this.tone(this.nextBeat, note(SCALE[this.melody] + root + 12), pace * 2.6, night ? 0.12 : 0.17, 'sine', this.music);
        this.tone(this.nextBeat, note(SCALE[this.melody] + root + 24), pace, 0.035, 'sine', this.music);
      }
      this.nextBeat += pace;
      this.beat++;
    }
  }

  private hiss(length: number, volume: number, frequency: number, q = 0.8) {
    const { context } = this;
    if (!context) return;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.sound);
    source.start();
  }

  play(effect: Effect) {
    const { context } = this;
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    const run = (tones: number[], gap: number, length: number, volume: number, type: OscillatorType = 'sine') => tones.forEach((tone, i) => this.tone(now + i * gap, note(tone), length, volume, type, this.sound));
    if (effect === 'step') this.hiss(0.05, 0.16, 900 + Math.random() * 500);
    else if (effect === 'sand') this.hiss(0.08, 0.14, 2600);
    else if (effect === 'wood') this.tone(now, 150 + Math.random() * 30, 0.06, 0.22, 'triangle', this.sound, 0.6);
    else if (effect === 'pick') run([12, 19], 0.06, 0.16, 0.24);
    else if (effect === 'coin') run([24, 28, 31], 0.05, 0.2, 0.16);
    else if (effect === 'place') { this.tone(now, 210, 0.12, 0.4, 'triangle', this.sound, 0.5); this.hiss(0.06, 0.2, 700); }
    else if (effect === 'lift') this.tone(now, 260, 0.12, 0.25, 'triangle', this.sound, 1.7);
    else if (effect === 'open') run([7, 12], 0.04, 0.12, 0.13);
    else if (effect === 'close') run([12, 7], 0.04, 0.12, 0.11);
    else if (effect === 'splash') { this.hiss(0.32, 0.36, 1300); this.tone(now, 420, 0.16, 0.14, 'sine', this.sound, 0.4); }
    else if (effect === 'bite') run([24, 24], 0.09, 0.09, 0.32, 'square');
    else if (effect === 'catch') run([12, 16, 19, 24, 28], 0.075, 0.34, 0.22);
    else if (effect === 'miss') run([4, 0], 0.12, 0.24, 0.18);
    else if (effect === 'shake') this.hiss(0.3, 0.3, 1900, 0.4);
    else if (effect === 'knock') { this.tone(now, 330, 0.09, 0.36, 'square', this.sound, 0.5); this.hiss(0.05, 0.4, 2400); }
    else if (effect === 'craft') { [0, 0.16, 0.32].forEach((delay) => this.tone(now + delay, 380, 0.07, 0.3, 'triangle', this.sound, 0.6)); run([12, 19, 24], 0.55 / 3, 0.2, 0.12); }
    else if (effect === 'star') run([12, 19, 24, 31], 0.1, 0.5, 0.18);
    else if (effect === 'chirp') run([31, 36, 33], 0.07, 0.11, 0.13, 'triangle');
    else if (effect === 'munch') [0, 0.13, 0.26].forEach((delay) => { this.tone(now + delay, 300 + delay * 200, 0.06, 0.2, 'triangle', this.sound, 0.7); });
    else if (effect === 'gong') { [98, 147, 233, 311].forEach((tone, i) => this.tone(now, tone, 1.5 - i * 0.25, 0.26 - i * 0.05, 'sine', this.sound, 0.97)); this.hiss(0.12, 0.3, 1600); }
    else if (effect === 'error') run([-2, -3], 0.07, 0.12, 0.2, 'triangle');
    else if (effect === 'door') { this.tone(now, 180, 0.16, 0.3, 'triangle', this.sound, 1.5); run([12, 16], 0.12, 0.3, 0.1); }
  }

  babble(pitch: number, letter: string) {
    const { context } = this;
    if (!context || context.state !== 'running' || !/[a-z]/i.test(letter)) return;
    const vowel = /[aeiou]/i.test(letter);
    this.tone(context.currentTime, pitch * (0.92 + (letter.toLowerCase().charCodeAt(0) % 9) * 0.035), vowel ? 0.09 : 0.055, vowel ? 0.24 : 0.13, vowel ? 'triangle' : 'square', this.sound, vowel ? 1.08 : 0.9);
  }
}
