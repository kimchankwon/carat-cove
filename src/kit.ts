import { Sculpt, forms as f } from './sculpt.ts';

export const WOOD = 0xb9825a;
export const PALE = 0xe2b98a;
export const STONE = 0xb4bccd;
export const DARK = 0x4a4058;
export const CREAM = 0xfff4e6;
export const ROSE = 0xf7a8b4;
export const SKY = 0x92a8d1;
export const GOLD = 0xffcf5a;
export const LAMP = 0xffe6a6;

export const start = () => new Sculpt();
export const legs = (sculpt: Sculpt, w: number, d: number, h: number, color = WOOD) => {
  for (const x of [-w, w]) for (const z of [-d, d]) sculpt.add(f.stick, { color, at: [x, h / 2, z], scale: [0.07, h, 0.07] });
  return sculpt;
};

export function building(w: number, d: number, tall: number, wall: number, extra: (sculpt: Sculpt) => void) {
  const front = d / 2 - 0.35;
  const sculpt = start()
    .add(f.box, { color: STONE, at: [0, 0.15, 0], scale: [w - 0.2, 0.5, d - 0.3] })
    .add(f.box, { color: wall, top: CREAM, at: [0, tall / 2 + 0.2, 0], scale: [w - 0.6, tall, d - 0.7] })
    .add(f.roof, { color: 0xe4e4e4, top: 0xffffff, paint: true, at: [0, tall + 0.05, 0], scale: [d + 0.5, 1.9, w + 0.1], turn: [0, Math.PI / 2, 0] })
    .add(f.box, { color: 0xd2ccd8, top: 0xffffff, paint: true, at: [0, tall + 1.92, 0], scale: [w + 0.2, 0.2, 0.42] })
    .add(f.box, { color: 0xffffff, at: [0, tall + 0.12, d / 2 + 0.16], scale: [w + 0.14, 0.2, 0.16] })
    .add(f.box, { color: WOOD, top: PALE, at: [0, 1.2, front], scale: [1.35, 2.1, 0.16] })
    .add(f.box, { color: 0xffffff, paint: true, at: [0, 1.15, front + 0.05], scale: [1.08, 1.85, 0.14] })
    .add(f.blob, { color: GOLD, at: [0.36, 1.1, front + 0.17], scale: 0.09 })
    .add(f.box, { color: STONE, at: [0, 0.1, d / 2 + 0.05], scale: [1.7, 0.2, 0.7] });
  const run = (d + 0.5) * 0.44;
  const slope = Math.atan2(1.9, run);
  for (let i = 1; i < 4; i++) {
    const along = i / 4;
    sculpt.add(f.box, { color: 0xc9c3d0, top: 0xf0edf4, paint: true, at: [0, tall + 0.05 + along * 1.9 + 0.03, (d + 0.5) / 2 - along * run + 0.03], scale: [w - 0.05, 0.05, 0.2], turn: [slope, 0, 0] });
  }
  for (const x of [-w * 0.3, w * 0.3]) {
    sculpt.add(f.box, { color: 0xffffff, at: [x, 1.6, front], scale: [1.12, 1.12, 0.14] })
      .add(f.box, { color: LAMP, glow: 1, at: [x, 1.6, front + 0.04], scale: [0.9, 0.9, 0.12] })
      .add(f.slab, { color: 0xffffff, at: [x, 1.6, front + 0.1], scale: [0.07, 0.9, 0.05] })
      .add(f.box, { color: WOOD, at: [x, 0.92, front + 0.2], scale: [1.2, 0.26, 0.34] })
      .add(f.blob, { leaf: true, at: [x - 0.3, 1.1, front + 0.22], scale: 0.2 })
      .add(f.blob, { color: ROSE, at: [x, 1.14, front + 0.24], scale: 0.19 })
      .add(f.blob, { leaf: true, at: [x + 0.3, 1.1, front + 0.22], scale: 0.2 });
  }
  extra(sculpt);
  return sculpt.build();
}
