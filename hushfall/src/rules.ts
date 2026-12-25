export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';

export interface Rules {
  name: string; line: string;
  hurt: number; dealt: number; bossHp: number; gauge: number; heal: number; mercy: number;
  speed: number; windup: number; rest: number; bossRest: number; shotSpeed: number; density: number; lead: number; pack: number; crowd: number; rage: number;
}

export const DIFFICULTIES: Record<Difficulty, Rules> = {
  easy: { name: 'Easy', line: 'Room to breathe between attacks.', hurt: 1, dealt: 1, bossHp: 1, gauge: 1, heal: 1, mercy: 1, speed: 1, windup: 1, rest: 1, bossRest: 1, shotSpeed: 1, density: 1, lead: 0, pack: 0, crowd: 1, rage: 0.5 },
  medium: { name: 'Medium', line: 'Bigger waves that hit a third harder.', hurt: 1.35, dealt: 0.86, bossHp: 1.2, gauge: 0.78, heal: 0.85, mercy: 0.92, speed: 1.08, windup: 0.87, rest: 0.78, bossRest: 0.8, shotSpeed: 1.12, density: 1.15, lead: 0.35, pack: 1, crowd: 1.15, rage: 0.6 },
  hard: { name: 'Hard', line: 'Monsters aim ahead of you and barely rest.', hurt: 1.85, dealt: 0.72, bossHp: 1.45, gauge: 0.58, heal: 0.65, mercy: 0.8, speed: 1.16, windup: 0.75, rest: 0.55, bossRest: 0.6, shotSpeed: 1.25, density: 1.35, lead: 0.75, pack: 3, crowd: 1.32, rage: 0.72 },
  extreme: { name: 'Extreme', line: 'Four or five hits end your run.', hurt: 2.6, dealt: 0.58, bossHp: 1.75, gauge: 0.4, heal: 0.45, mercy: 0.66, speed: 1.26, windup: 0.64, rest: 0.35, bossRest: 0.4, shotSpeed: 1.4, density: 1.6, lead: 1, pack: 6, crowd: 1.5, rage: 0.88 },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES) as Difficulty[];
export const recordKey = (hero: string, difficulty: Difficulty) => (difficulty === 'easy' ? hero : `${hero}:${difficulty}`);
