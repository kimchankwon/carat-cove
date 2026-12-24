import type { OutlineColor } from './outline';
import type { Difficulty } from './rules';
import type { Quality } from './stage';

export interface Save {
  sfx: number; music: number; shake: number; quality: Quality | 'auto'; showFps: boolean; rumble: boolean;
  best: Record<string, number>; wins: Record<string, number>; runs: number; hero: string; difficulty: Difficulty; outline: OutlineColor;
}

const KEY = 'hushfall-save-v1';
const fresh = (): Save => ({ sfx: 0.8, music: 0.55, shake: 1, quality: 'auto', showFps: false, rumble: true, best: {}, wins: {}, runs: 0, hero: 'choitcherry', difficulty: 'easy', outline: 'red' });

export function loadSave(): Save {
  try {
    return { ...fresh(), ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>) };
  } catch {
    return fresh();
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    return;
  }
}
