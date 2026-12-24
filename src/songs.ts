export interface Song { file: string; title: string; artist: string; lyrics: string | null; local?: boolean }
interface Line { at: number; text: string }

export function parseLyrics(text: string): Line[] {
  const lines: Line[] = [];
  for (const row of text.split(/\r?\n/)) {
    const words = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const [, minutes, seconds] of row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) lines.push({ at: Number(minutes) * 60 + Number(seconds), text: words });
  }
  return lines.sort((a, b) => a.at - b.at);
}

export class Jukebox {
  songs: Song[] = [];
  playing: Song | null = null;
  line = '';
  onChange: () => void = () => undefined;
  private element = document.createElement('audio');
  private lyrics: Line[] = [];
  private localLyrics = new Map<string, string>();

  constructor() {
    this.element.addEventListener('ended', () => this.skip(1));
    this.element.addEventListener('error', () => { if (this.playing) this.stop(); });
  }

  async load() {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}songs/index.json`);
      if (response.ok) this.songs = (await response.json()) as Song[];
    } catch {
      this.songs = [];
    }
  }

  async addFiles(files: FileList) {
    const chosen = [...files];
    for (const file of chosen.filter((entry) => /\.lrc$/i.test(entry.name))) this.localLyrics.set(file.name.replace(/\.lrc$/i, ''), await file.text());
    for (const file of chosen.filter((entry) => entry.type.startsWith('audio/'))) {
      const stem = file.name.replace(/\.[^.]+$/, '');
      const [artist, ...title] = stem.split(' - ');
      this.songs.push({ file: URL.createObjectURL(file), title: title.join(' - ') || artist, artist: title.length ? artist : 'From this device', lyrics: this.localLyrics.has(stem) ? stem : null, local: true });
    }
    this.onChange();
  }

  volume(level: number) {
    this.element.volume = level;
  }

  async play(song: Song) {
    this.playing = song;
    this.lyrics = [];
    this.line = '';
    const folder = `${import.meta.env.BASE_URL}songs/`;
    this.element.src = song.local ? song.file : folder + encodeURIComponent(song.file);
    this.onChange();
    try {
      await this.element.play();
      if (song.lyrics) this.lyrics = parseLyrics(song.local ? this.localLyrics.get(song.lyrics) ?? '' : await (await fetch(folder + encodeURIComponent(song.lyrics))).text());
    } catch {
      if (this.playing === song) this.stop();
    }
  }

  skip(step: number) {
    if (!this.songs.length || !this.playing) return;
    const at = this.songs.indexOf(this.playing);
    void this.play(this.songs[(at + step + this.songs.length) % this.songs.length]);
  }

  stop() {
    this.element.pause();
    this.playing = null;
    this.line = '';
    this.onChange();
  }

  currentLine() {
    const time = this.element.currentTime;
    let text = '';
    for (const line of this.lyrics) {
      if (line.at > time) break;
      text = line.text;
    }
    return text;
  }
}
