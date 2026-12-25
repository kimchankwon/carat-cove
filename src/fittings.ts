import type * as THREE from 'three';
import { CREAM, ROSE, start } from './kit.ts';
import { forms as f } from './sculpt.ts';

export const FITTINGS: Record<string, () => THREE.BufferGeometry> = {
  petcushion: () => start().add(f.ball, { color: 0xffffff, paint: true, at: [0, 0.16, 0], scale: [0.48, 0.18, 0.44] }).add(f.ball, { color: CREAM, top: ROSE, at: [0, 0.24, 0], scale: [0.34, 0.12, 0.3] }).build(),
};
