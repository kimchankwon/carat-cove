import type * as THREE from 'three';
import type { ActorMaterial } from './shading';

export const MONSTER_IDS = ['hushling', 'echo', 'static', 'feedback', 'moth', 'muffler', 'lantern', 'warden', 'metronome', 'hollow'] as const;
export type MonsterId = (typeof MONSTER_IDS)[number];
export type MonsterPhase = 'spawn' | 'idle' | 'move' | 'windup' | 'strike' | 'recover' | 'death';

export interface MonsterPose {
  phase: MonsterPhase;
  progress: number;
  time: number;
  speed: number;
}

export interface MonsterBody {
  root: THREE.Group;
  materials: ActorMaterial[];
  height: number;
  animate(pose: MonsterPose, dt: number): void;
}

export type MonsterBuilder = () => MonsterBody;
