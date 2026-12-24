import * as THREE from 'three';
import { TAU } from './math';
import { Sculpt, forms } from './sculpt';

export type Biome = 'garden' | 'night' | 'stage';

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

const shapes = {
  hex: new THREE.CylinderGeometry(1, 1, 1, 6),
  oct: new THREE.CylinderGeometry(1, 1, 1, 8),
  disc: new THREE.CylinderGeometry(1, 1, 1, 12),
  cone6: new THREE.CylinderGeometry(0.62, 1, 1, 6),
  cone8: new THREE.CylinderGeometry(0.28, 1, 1, 8),
  bead: new THREE.IcosahedronGeometry(1, 0),
  cap: new THREE.SphereGeometry(1, 10, 5, 0, TAU, 0, Math.PI / 2),
  hoop: new THREE.TorusGeometry(1, 0.14, 6, 16),
  thinHoop: new THREE.TorusGeometry(1, 0.08, 6, 18),
  arch: new THREE.TorusGeometry(1, 0.15, 6, 14, Math.PI),
  crescent: new THREE.TorusGeometry(1, 0.15, 6, 14, Math.PI * 1.38),
};

type Vec3 = [number, number, number];

function finish(sculpt: Sculpt) {
  const geo = sculpt.build();
  geo.computeBoundingBox();
  const minY = geo.boundingBox!.min.y;
  if (Math.abs(minY) > 0.0001) geo.translate(0, -minY, 0);
  return geo;
}

function addRod(
  s: Sculpt,
  from: Vec3,
  to: Vec3,
  radius: number,
  color: number,
  topColor = color,
  glow = 0,
  sway = 0,
  form: THREE.BufferGeometry = shapes.hex,
) {
  tmpA.set(from[0], from[1], from[2]);
  tmpB.set(to[0], to[1], to[2]);
  tmpDir.subVectors(tmpB, tmpA);
  const len = tmpDir.length();
  if (len < 0.0001) return;
  tmpMid.addVectors(tmpA, tmpB).multiplyScalar(0.5);
  tmpDir.divideScalar(len);
  if (tmpDir.y < -0.9999) {
    tmpEuler.set(Math.PI, 0, 0);
  } else {
    tmpQuat.setFromUnitVectors(UP, tmpDir);
    tmpEuler.setFromQuaternion(tmpQuat, 'XYZ');
  }
  s.add(form, {
    color,
    topColor,
    at: [tmpMid.x, tmpMid.y, tmpMid.z],
    scale: [radius, len, radius],
    turn: [tmpEuler.x, tmpEuler.y, tmpEuler.z],
    glow,
    sway,
  });
}

function addPlinth(
  s: Sculpt,
  radius: number,
  height: number,
  baseColor: number,
  topColor: number,
  trimColor: number,
  trimGlow = 0,
) {
  s.add(shapes.oct, {
    color: baseColor,
    topColor,
    at: [0, height * 0.3, 0],
    scale: [radius, height * 0.6, radius],
  });
  s.add(shapes.oct, {
    color: trimColor,
    topColor: trimColor,
    at: [0, height * 0.66, 0],
    scale: [radius * 0.92, height * 0.16, radius * 0.92],
    glow: trimGlow,
  });
  s.add(shapes.oct, {
    color: baseColor,
    topColor,
    at: [0, height * 0.87, 0],
    scale: [radius * 0.84, height * 0.26, radius * 0.84],
  });
}

function addCrystalRing(
  s: Sculpt,
  cx: number,
  cy: number,
  cz: number,
  count: number,
  ringRadius: number,
  scaleX: number,
  scaleY: number,
  tilt: number,
  color: number,
  topColor: number,
  glow: number,
  phase = 0,
) {
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * TAU;
    const h = scaleY * (0.82 + 0.32 * ((i * 7) % 3) / 2);
    const w = scaleX * (0.88 + 0.22 * (i % 2));
    s.add(forms.crystal, {
      color,
      topColor,
      at: [cx + Math.cos(a) * ringRadius, cy, cz + Math.sin(a) * ringRadius],
      scale: [w, h, w],
      turn: [Math.sin(a) * tilt, a, -Math.cos(a) * tilt],
      glow,
    });
  }
}

function addMotes(
  s: Sculpt,
  count: number,
  radius: number,
  yMin: number,
  yMax: number,
  size: number,
  color: number,
  topColor: number,
  sway: number,
  phase = 0,
) {
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * TAU;
    const t = count > 1 ? i / (count - 1) : 0.5;
    const y = yMin + (yMax - yMin) * t;
    const r = radius * (0.82 + 0.18 * Math.sin(i * 2.1));
    s.add(forms.gem, {
      color,
      topColor,
      at: [Math.cos(a) * r, y, Math.sin(a) * r],
      scale: [size, size * 1.4, size],
      turn: [0.3 * i, a, 0.25],
      glow: 0.95,
      sway,
    });
  }
}

function addGlassLily(
  s: Sculpt,
  cx: number,
  cy: number,
  cz: number,
  scale: number,
  outerColor: number,
  innerColor: number,
  tipColor: number,
  coreColor: number,
  sway: number,
) {
  s.add(shapes.cone6, {
    color: 0x38588f,
    topColor: outerColor,
    at: [cx, cy + 0.08 * scale, cz],
    scale: [0.32 * scale, 0.16 * scale, 0.32 * scale],
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    s.add(forms.gem, {
      color: outerColor,
      topColor: tipColor,
      at: [cx + Math.cos(a) * 0.44 * scale, cy + 0.26 * scale, cz + Math.sin(a) * 0.44 * scale],
      scale: [0.22 * scale, 0.56 * scale, 0.1 * scale],
      turn: [Math.sin(a) * 0.88, -a + Math.PI / 2, -Math.cos(a) * 0.88],
      glow: 0.45,
      sway: sway * 0.7,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    s.add(forms.gem, {
      color: innerColor,
      topColor: 0xffffff,
      at: [cx + Math.cos(a) * 0.28 * scale, cy + 0.46 * scale, cz + Math.sin(a) * 0.28 * scale],
      scale: [0.18 * scale, 0.54 * scale, 0.09 * scale],
      turn: [Math.sin(a) * 0.48, -a + Math.PI / 2, -Math.cos(a) * 0.48],
      glow: 0.65,
      sway,
    });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    addRod(
      s,
      [cx, cy + 0.18 * scale, cz],
      [cx + Math.cos(a) * 0.18 * scale, cy + 0.76 * scale, cz + Math.sin(a) * 0.18 * scale],
      0.028 * scale,
      0x9bf0ff,
      coreColor,
      0.75,
      sway,
      forms.cube,
    );
    s.add(forms.gem, {
      color: coreColor,
      topColor: 0xffffff,
      at: [cx + Math.cos(a) * 0.18 * scale, cy + 0.8 * scale, cz + Math.sin(a) * 0.18 * scale],
      scale: [0.065 * scale, 0.095 * scale, 0.065 * scale],
      glow: 1,
      sway: sway * 1.2,
    });
  }
  s.add(forms.gem, {
    color: coreColor,
    topColor: 0xffffff,
    at: [cx, cy + 0.68 * scale, cz],
    scale: [0.14 * scale, 0.22 * scale, 0.14 * scale],
    glow: 1,
    sway: sway * 1.3,
  });
}

function addSpeakerCabinet(
  s: Sculpt,
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
  accent: number,
  secondary: number,
) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const rot = (lx: number, ly: number, lz: number): Vec3 => [
    cx + lx * cos + lz * sin,
    cy + ly,
    cz - lx * sin + lz * cos,
  ];
  s.add(forms.cube, {
    color: 0x20243a,
    topColor: 0x353d60,
    at: [cx, cy, cz],
    scale: [w, h, d],
    turn: [0, yaw, 0],
  });
  s.add(forms.cube, {
    color: 0x8e9dbb,
    topColor: 0xdce6fa,
    at: rot(0, h * 0.5 + 0.03, 0),
    scale: [w * 1.03, 0.06, d * 1.03],
    turn: [0, yaw, 0],
  });
  s.add(forms.cube, {
    color: accent,
    topColor: 0xffffff,
    at: rot(0, h * 0.5 + 0.075, d * 0.45),
    scale: [w * 0.82, 0.04, 0.05],
    turn: [0, yaw, 0],
    glow: 0.95,
  });
  s.add(shapes.oct, {
    color: 0x151828,
    topColor: 0x252b45,
    at: rot(0, -h * 0.06, d * 0.49),
    scale: [w * 0.36, 0.06, w * 0.36],
    turn: [Math.PI / 2, 0, -yaw],
  });
  s.add(shapes.oct, {
    color: accent,
    topColor: secondary,
    at: rot(0, -h * 0.06, d * 0.52),
    scale: [w * 0.3, 0.05, w * 0.3],
    turn: [Math.PI / 2, 0, -yaw],
    glow: 0.85,
  });
  s.add(shapes.bead, {
    color: 0x2a314f,
    topColor: 0x9cb0d6,
    at: rot(0, -h * 0.06, d * 0.54),
    scale: [w * 0.14, w * 0.14, 0.08],
    turn: [0, yaw, 0],
  });
  for (const sx of [-1, 1]) {
    s.add(forms.cube, {
      color: 0x99a8c7,
      topColor: 0xe6eeff,
      at: rot(sx * w * 0.49, 0, d * 0.48),
      scale: [0.06, h * 0.92, 0.06],
      turn: [0, yaw, 0],
    });
    s.add(forms.cube, {
      color: secondary,
      topColor: 0xffffff,
      at: rot(sx * w * 0.32, h * 0.34, d * 0.51),
      scale: [w * 0.18, h * 0.08, 0.04],
      turn: [0, yaw, 0],
      glow: 0.9,
    });
  }
}

function addSpotlightHead(
  s: Sculpt,
  cx: number,
  cy: number,
  cz: number,
  scale: number,
  yaw: number,
  pitch: number,
  beamColor: number,
  beamLength: number,
) {
  s.add(forms.cube, {
    color: 0x7d8cad,
    topColor: 0xd8e4fa,
    at: [cx, cy + 0.16 * scale, cz],
    scale: [0.46 * scale, 0.08 * scale, 0.16 * scale],
    turn: [0, yaw, 0],
  });
  const dirX = Math.sin(yaw) * Math.cos(pitch);
  const dirY = Math.sin(pitch);
  const dirZ = Math.cos(yaw) * Math.cos(pitch);
  const headFrom: Vec3 = [cx - dirX * 0.24 * scale, cy - dirY * 0.24 * scale, cz - dirZ * 0.24 * scale];
  const headTo: Vec3 = [cx + dirX * 0.26 * scale, cy + dirY * 0.26 * scale, cz + dirZ * 0.26 * scale];
  addRod(s, headFrom, headTo, 0.2 * scale, 0x232942, 0x485482, 0, 0, shapes.oct);
  const ringFrom: Vec3 = [cx + dirX * 0.22 * scale, cy + dirY * 0.22 * scale, cz + dirZ * 0.22 * scale];
  const ringTo: Vec3 = [cx + dirX * 0.32 * scale, cy + dirY * 0.32 * scale, cz + dirZ * 0.32 * scale];
  addRod(s, ringFrom, ringTo, 0.23 * scale, 0xb8c8e6, 0xffffff, 0.25, 0, shapes.oct);
  const lensPos: Vec3 = [cx + dirX * 0.33 * scale, cy + dirY * 0.33 * scale, cz + dirZ * 0.33 * scale];
  s.add(shapes.bead, {
    color: beamColor,
    topColor: 0xffffff,
    at: lensPos,
    scale: 0.16 * scale,
    glow: 1,
  });
  if (beamLength > 0) {
    const beamEnd: Vec3 = [
      cx + dirX * (0.34 * scale + beamLength),
      cy + dirY * (0.34 * scale + beamLength),
      cz + dirZ * (0.34 * scale + beamLength),
    ];
    addRod(s, beamEnd, lensPos, 0.36 * scale, beamColor, 0xffffff, 0.55, 0.02, shapes.cone8);
  }
}

function gardenCrystalObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.94, 0.34, 0xe8d0bc, 0xfff8ee, 0xf2c879);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.25;
    s.add(shapes.bead, {
      color: 0x7bc2a0,
      topColor: 0xc2f0d8,
      at: [Math.cos(a) * 0.72, 0.36, Math.sin(a) * 0.72],
      scale: [0.18, 0.12, 0.18],
      sway: 0.02,
    });
  }
  s.add(forms.crystal, {
    color: 0xe66a9e,
    topColor: 0xfff0f6,
    at: [0, 0.3, 0],
    scale: [0.46, 1.05, 0.46],
    glow: 0.32,
  });
  addCrystalRing(s, 0, 0.28, 0, 5, 0.32, 0.26, 0.64, 0.34, 0xf48cb8, 0xffe4f0, 0.25, 0.2);
  addCrystalRing(s, 0, 0.28, 0, 4, 0.5, 0.18, 0.36, 0.52, 0xffc6aa, 0xfff4ea, 0.38, 0.8);
  s.add(forms.gem, {
    color: 0xffd2e6,
    topColor: 0xffffff,
    at: [0, 2.74, 0],
    scale: [0.14, 0.22, 0.14],
    glow: 1,
    sway: 0.045,
  });
  addMotes(s, 4, 0.76, 1.1, 2.25, 0.08, 0xffe0ef, 0xfff7cc, 0.04, 0.4);
  return finish(s);
}

function gardenTopiaryObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.82, 0.26, 0xe8cfb8, 0xfff7ec, 0xf0c574);
  s.add(forms.taper, {
    color: 0xf0dac8,
    topColor: 0xfff8f0,
    at: [0, 0.54, 0],
    scale: [0.58, 0.52, 0.58],
    turn: [Math.PI, 0, 0],
  });
  s.add(shapes.oct, {
    color: 0xf4c772,
    topColor: 0xffe9b0,
    at: [0, 0.82, 0],
    scale: [0.64, 0.1, 0.64],
  });
  s.add(shapes.hex, {
    color: 0xb8846a,
    topColor: 0xe3b89d,
    at: [0, 1.28, 0],
    scale: [0.14, 0.9, 0.14],
  });
  s.add(forms.pebble, {
    color: 0x76c49e,
    topColor: 0xcdf5df,
    at: [0, 1.48, 0],
    scale: [0.68, 0.54, 0.68],
    sway: 0.025,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    s.add(shapes.bead, {
      color: i % 2 === 0 ? 0xf78bb7 : 0xffcfb3,
      topColor: 0xfff2f8,
      at: [Math.cos(a) * 0.62, 1.46 + (i % 2) * 0.12, Math.sin(a) * 0.62],
      scale: 0.2,
      glow: 0.22,
      sway: 0.03,
    });
  }
  s.add(forms.pebble, {
    color: 0xf599bf,
    topColor: 0xffe8f3,
    at: [0, 2.18, 0],
    scale: [0.46, 0.42, 0.46],
    sway: 0.035,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    s.add(shapes.bead, {
      color: 0xfff3d4,
      topColor: 0xffffff,
      at: [Math.cos(a) * 0.44, 2.18, Math.sin(a) * 0.44],
      scale: 0.11,
      glow: 0.85,
      sway: 0.04,
    });
  }
  s.add(forms.gem, {
    color: 0xffa6cb,
    topColor: 0xffffff,
    at: [0, 2.7, 0],
    scale: [0.16, 0.24, 0.16],
    glow: 0.95,
    sway: 0.045,
  });
  return finish(s);
}

function gardenHarpObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.9, 0.32, 0xe8d0bc, 0xfff8ee, 0xf2c879);
  addCrystalRing(s, 0, 0.28, 0, 4, 0.62, 0.14, 0.28, 0.45, 0xf28db8, 0xffe8f3, 0.35, 0.4);
  s.add(shapes.oct, {
    color: 0xf2d9c2,
    topColor: 0xfffaf2,
    at: [0, 0.46, 0],
    scale: [0.56, 0.26, 0.34],
  });
  addRod(s, [-0.46, 0.44, 0], [-0.46, 2.26, 0], 0.1, 0xe0ae58, 0xffe7aa, 0.1);
  s.add(shapes.bead, {
    color: 0xf599bf,
    topColor: 0xfff0f7,
    at: [-0.46, 2.38, 0],
    scale: 0.18,
    glow: 0.35,
  });
  s.add(forms.gem, {
    color: 0xffc6df,
    topColor: 0xffffff,
    at: [-0.46, 2.66, 0],
    scale: [0.12, 0.18, 0.12],
    glow: 0.95,
    sway: 0.035,
  });
  addRod(s, [0.38, 0.44, 0], [0.58, 1.48, 0], 0.11, 0xf4dec9, 0xfff8ee);
  addRod(s, [0.58, 1.48, 0], [0.36, 2.12, 0], 0.1, 0xf2c672, 0xfff1c4);
  addRod(s, [-0.46, 2.26, 0], [-0.04, 2.46, 0], 0.095, 0xf0c26b, 0xfff0c2);
  addRod(s, [-0.04, 2.46, 0], [0.36, 2.12, 0], 0.095, 0xf0c26b, 0xfff0c2);
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 7;
    const x = -0.36 + t * 0.72;
    const topY = 2.28 + Math.sin(t * Math.PI) * 0.16 - t * 0.14;
    addRod(s, [x, 0.56, 0], [x, topY, 0], 0.018, 0xffe4a0, 0xffffff, 0.9, 0.02);
  }
  addMotes(s, 3, 0.68, 1.3, 2.35, 0.075, 0xffcbe2, 0xfff5cc, 0.045, 0.6);
  return finish(s);
}

function nightReedObstacle() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x3f7fb8,
    topColor: 0x7ef2f7,
    at: [0, 0.04, 0],
    scale: [0.95, 0.08, 0.95],
    glow: 0.42,
  });
  s.add(shapes.oct, {
    color: 0x2a3963,
    topColor: 0x5873ad,
    at: [0, 0.18, 0],
    scale: [0.72, 0.24, 0.72],
  });
  const stalks: [number, number, number, number, number][] = [
    [0, 0, 2.45, 0.16, 0.2],
    [0.36, 0.18, 2.05, 0.34, 0.7],
    [-0.38, 0.2, 2.18, 0.36, 2.4],
    [0.16, -0.38, 1.85, 0.32, 4.9],
    [-0.24, -0.34, 1.72, 0.3, 3.8],
    [0.44, -0.14, 1.56, 0.42, 5.7],
  ];
  for (let i = 0; i < stalks.length; i++) {
    const [bx, bz, h, lean, a] = stalks[i];
    const mx = bx + Math.cos(a) * lean * 0.55;
    const mz = bz + Math.sin(a) * lean * 0.55;
    const tx = bx + Math.cos(a) * lean;
    const tz = bz + Math.sin(a) * lean;
    addRod(s, [bx, 0.18, bz], [mx, h * 0.55, mz], 0.06, 0x2b4b75, 0x5b96bd, 0.08, 0.015);
    addRod(s, [mx, h * 0.55, mz], [tx, h, tz], 0.048, 0x5b96bd, 0x9cf4fa, 0.25, 0.035);
    s.add(shapes.bead, {
      color: i % 2 === 0 ? 0x6ceef7 : 0xffe8a6,
      topColor: 0xffffff,
      at: [tx, h + 0.08, tz],
      scale: [0.13, 0.22, 0.13],
      glow: 0.95,
      sway: 0.045,
    });
    s.add(forms.gem, {
      color: 0x6398cc,
      topColor: 0xb8f3ff,
      at: [mx * 1.15, h * 0.45, mz * 1.15],
      scale: [0.09, 0.38, 0.05],
      turn: [Math.sin(a) * 0.65, a, -Math.cos(a) * 0.65],
      glow: 0.2,
      sway: 0.03,
    });
  }
  addMotes(s, 4, 0.72, 1.0, 2.3, 0.065, 0x96f7ff, 0xfff0b8, 0.05, 0.3);
  return finish(s);
}

function nightGlassLilyObstacle() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x3b76b0,
    topColor: 0x82f0f7,
    at: [0, 0.04, 0],
    scale: [0.96, 0.08, 0.96],
    glow: 0.45,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    s.add(shapes.oct, {
      color: 0x2f5f87,
      topColor: 0x6ca8c7,
      at: [Math.cos(a) * 0.44, 0.12 + (i % 2) * 0.03, Math.sin(a) * 0.44],
      scale: [0.46, 0.08, 0.46],
      turn: [0, a, 0],
      sway: 0.015,
    });
  }
  s.add(shapes.cone6, {
    color: 0x304578,
    topColor: 0x6f8ec9,
    at: [0, 0.44, 0],
    scale: [0.48, 0.62, 0.48],
  });
  addGlassLily(s, 0, 0.74, 0, 1.12, 0x7ba4e6, 0xb5d6ff, 0xe8f6ff, 0xffe8a3, 0.032);
  addMotes(s, 4, 0.72, 1.05, 2.05, 0.065, 0xa8f5ff, 0xffffff, 0.045, 0.7);
  return finish(s);
}

function nightMoonGateObstacle() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x3a70a8,
    topColor: 0x7decf7,
    at: [0, 0.04, 0],
    scale: [0.95, 0.08, 0.95],
    glow: 0.4,
  });
  s.add(forms.cube, {
    color: 0x2c3b66,
    topColor: 0x627db8,
    at: [0, 0.18, 0],
    scale: [1.46, 0.24, 0.72],
  });
  s.add(shapes.hoop, {
    color: 0x435b94,
    topColor: 0xb7cff5,
    at: [0, 1.28, 0],
    scale: [0.84, 0.92, 0.88],
  });
  s.add(shapes.thinHoop, {
    color: 0x7eeeff,
    topColor: 0xffffff,
    at: [0, 1.28, 0],
    scale: [0.68, 0.74, 0.7],
    glow: 0.85,
  });
  for (const sx of [-1, 1]) {
    s.add(shapes.oct, {
      color: 0x344778,
      topColor: 0x8da9de,
      at: [sx * 0.72, 0.46, 0],
      scale: [0.22, 0.44, 0.26],
    });
    s.add(forms.crystal, {
      color: 0x68d4eb,
      topColor: 0xe6fbff,
      at: [sx * 0.74, 0.26, 0.24],
      scale: [0.12, 0.3, 0.12],
      turn: [0.25, 0, -sx * 0.2],
      glow: 0.65,
    });
  }
  s.add(forms.cube, {
    color: 0x3c5085,
    topColor: 0xaac4f0,
    at: [0, 2.26, 0],
    scale: [0.76, 0.14, 0.38],
  });
  s.add(forms.gem, {
    color: 0xffe6a1,
    topColor: 0xffffff,
    at: [0, 2.52, 0],
    scale: [0.14, 0.22, 0.14],
    glow: 1,
    sway: 0.035,
  });
  addRod(s, [0, 2.02, 0], [0, 1.56, 0], 0.022, 0xb8d4ff, 0xffffff, 0.7, 0.025);
  s.add(forms.gem, {
    color: 0x7ef2ff,
    topColor: 0xffffff,
    at: [0, 1.44, 0],
    scale: [0.14, 0.2, 0.14],
    glow: 0.95,
    sway: 0.04,
  });
  return finish(s);
}

function stageSpeakerObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.94, 0.26, 0x1c2036, 0x3a4369, 0x5ef2ff, 0.85);
  addSpeakerCabinet(s, 0, 0.82, 0, 1.18, 1.06, 0.9, 0.12, 0xff6ec7, 0x5ef2ff);
  addSpeakerCabinet(s, 0, 1.78, 0.02, 0.96, 0.78, 0.74, -0.14, 0x5ef2ff, 0xb47dff);
  for (const sx of [-1, 1]) {
    s.add(forms.cube, {
      color: 0x8e9dbb,
      topColor: 0xe6eeff,
      at: [sx * 0.64, 0.82, 0],
      scale: [0.09, 0.42, 0.22],
      turn: [0, 0.12, 0],
    });
    s.add(forms.cube, {
      color: sx < 0 ? 0xff6ec7 : 0x5ef2ff,
      topColor: 0xffffff,
      at: [sx * 0.55, 1.78, 0.02],
      scale: [0.08, 0.34, 0.18],
      turn: [0, -0.14, 0],
      glow: 0.85,
    });
  }
  for (let i = -2; i <= 2; i++) {
    const h = 0.2 + (2 - Math.abs(i)) * 0.12;
    s.add(forms.cube, {
      color: i % 2 === 0 ? 0xff6ec7 : 0x5ef2ff,
      topColor: 0xffffff,
      at: [i * 0.16, 2.24 + h * 0.5, 0],
      scale: [0.1, h, 0.12],
      glow: 0.95,
      sway: 0.03,
    });
  }
  s.add(forms.gem, {
    color: 0xd8f5ff,
    topColor: 0xffffff,
    at: [0, 2.74, 0],
    scale: [0.14, 0.2, 0.14],
    glow: 1,
    sway: 0.04,
  });
  return finish(s);
}

function stageSpotlightObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.92, 0.3, 0x1c2036, 0x3a446b, 0xff6ec7, 0.85);
  const corners: [number, number][] = [
    [-0.24, -0.24],
    [0.24, -0.24],
    [0.24, 0.24],
    [-0.24, 0.24],
  ];
  for (const [x, z] of corners) {
    addRod(s, [x, 0.28, z], [x * 0.72, 1.66, z * 0.72], 0.06, 0x8d9bb8, 0xe8f0ff, 0, 0, forms.cube);
  }
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = corners[i];
    const [x2, z2] = corners[(i + 1) % 4];
    addRod(s, [x1, 0.36, z1], [x2 * 0.86, 1.0, z2 * 0.86], 0.034, 0x7685a3, 0xcbd8f0, 0, 0, forms.cube);
    addRod(s, [x2 * 0.86, 1.0, z2 * 0.86], [x1 * 0.74, 1.6, z1 * 0.74], 0.034, 0x7685a3, 0xcbd8f0, 0, 0, forms.cube);
  }
  s.add(shapes.oct, {
    color: 0x2a3152,
    topColor: 0x62709c,
    at: [0, 1.72, 0],
    scale: [0.42, 0.14, 0.42],
  });
  s.add(shapes.oct, {
    color: 0x5ef2ff,
    topColor: 0xffffff,
    at: [0, 1.81, 0],
    scale: [0.36, 0.05, 0.36],
    glow: 0.95,
  });
  addSpotlightHead(s, 0, 2.04, 0, 0.96, 0.45, -0.58, 0x7ef5ff, 0.48);
  s.add(forms.gem, {
    color: 0xff8ad6,
    topColor: 0xffffff,
    at: [0, 2.52, 0],
    scale: [0.14, 0.22, 0.14],
    glow: 0.95,
    sway: 0.035,
  });
  return finish(s);
}

function stageDiscoCrystalObstacle() {
  const s = new Sculpt();
  addPlinth(s, 0.92, 0.38, 0x1d2238, 0x3f4870, 0xb084ff, 0.85);
  s.add(shapes.oct, {
    color: 0x5ef2ff,
    topColor: 0xffffff,
    at: [0, 0.46, 0],
    scale: [0.68, 0.08, 0.68],
    glow: 0.9,
  });
  s.add(shapes.cone6, {
    color: 0x2a3254,
    topColor: 0xa6b8db,
    at: [0, 0.66, 0],
    scale: [0.58, 0.34, 0.58],
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    s.add(forms.cube, {
      color: i % 2 === 0 ? 0xff6ec7 : 0x5ef2ff,
      topColor: 0xffffff,
      at: [Math.cos(a) * 0.64, 0.6, Math.sin(a) * 0.64],
      scale: [0.09, 0.42, 0.09],
      turn: [0, -a, 0],
      glow: 0.9,
    });
  }
  s.add(forms.gem, {
    color: 0x8aefff,
    topColor: 0xffffff,
    at: [0, 1.66, 0],
    scale: [0.46, 0.72, 0.46],
    glow: 0.78,
    sway: 0.035,
  });
  s.add(forms.gem, {
    color: 0xff80d0,
    topColor: 0xdcf7ff,
    at: [0, 1.66, 0],
    scale: [0.54, 0.48, 0.54],
    turn: [0, Math.PI / 4, 0],
    glow: 0.68,
    sway: 0.035,
  });
  s.add(shapes.thinHoop, {
    color: 0xb8c8e8,
    topColor: 0xffffff,
    at: [0, 1.66, 0],
    scale: [0.76, 0.76, 0.76],
    turn: [0.62, 0.4, 0.35],
    glow: 0.45,
    sway: 0.025,
  });
  s.add(shapes.thinHoop, {
    color: 0x6ef4ff,
    topColor: 0xffa6e2,
    at: [0, 1.66, 0],
    scale: [0.68, 0.68, 0.68],
    turn: [-0.62, -0.35, 0.5],
    glow: 0.75,
    sway: 0.025,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    s.add(forms.gem, {
      color: i % 2 === 0 ? 0xffe485 : 0x6ef4ff,
      topColor: 0xffffff,
      at: [Math.cos(a) * 0.78, 1.66 + (i % 2 === 0 ? 0.32 : -0.24), Math.sin(a) * 0.78],
      scale: [0.12, 0.2, 0.12],
      turn: [0.3, a, 0.3],
      glow: 0.95,
      sway: 0.045,
    });
  }
  s.add(forms.gem, {
    color: 0xffe599,
    topColor: 0xffffff,
    at: [0, 2.58, 0],
    scale: [0.14, 0.22, 0.14],
    glow: 1,
    sway: 0.045,
  });
  return finish(s);
}

function gardenBlossomTree() {
  const s = new Sculpt();
  s.add(shapes.oct, {
    color: 0x7bc29e,
    topColor: 0xc2f0d6,
    at: [0, 0.16, 0],
    scale: [1.55, 0.32, 1.55],
  });
  addCrystalRing(s, 0, 0.18, 0, 5, 1.05, 0.24, 0.46, 0.42, 0xf288b6, 0xffeaf4, 0.35, 0.3);
  addRod(s, [0, 0.2, 0], [0.16, 1.65, -0.08], 0.42, 0xb8866c, 0xe8c4ad);
  addRod(s, [0.16, 1.65, -0.08], [-0.08, 3.15, 0.1], 0.3, 0xc99a80, 0xf5dac6);
  const branches: [Vec3, Vec3, number][] = [
    [[0.08, 2.15, 0], [1.22, 3.45, 0.56], 0.2],
    [[-0.04, 2.45, 0.05], [-1.2, 3.65, 0.44], 0.19],
    [[0.04, 2.75, -0.04], [0.18, 3.85, -1.16], 0.18],
    [[-0.06, 3.05, 0.08], [0, 4.65, 0.12], 0.18],
  ];
  for (const [a, b, r] of branches) {
    addRod(s, a, b, r, 0xc99a80, 0xf7e0ce);
  }
  const clouds: [number, number, number, number, number, number, number][] = [
    [0, 4.95, 0.08, 1.24, 0.9, 0xf48fb9, 0xfff0f7],
    [1.22, 3.72, 0.56, 0.94, 0.7, 0xf7a2c6, 0xfff4f9],
    [-1.2, 3.88, 0.44, 0.92, 0.7, 0xee7eae, 0xffe4f0],
    [0.18, 4.02, -1.16, 0.92, 0.68, 0xf79ec4, 0xfff0f6],
    [-0.52, 4.45, -0.62, 0.82, 0.6, 0xffbdd8, 0xfff8fb],
    [0.66, 4.42, -0.32, 0.8, 0.6, 0xffb3d2, 0xfff6fa],
  ];
  for (const [cx, cy, cz, rx, ry, col, top] of clouds) {
    s.add(forms.pebble, {
      color: col,
      topColor: top,
      at: [cx, cy, cz],
      scale: [rx, ry, rx],
      sway: 0.035,
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    const lx = Math.cos(a) * 1.4;
    const lz = Math.sin(a) * 1.4;
    addRod(s, [lx, 3.35, lz], [lx, 2.75, lz], 0.025, 0xf5cf82, 0xfff5d4, 0.5, 0.03, forms.cube);
    s.add(forms.gem, {
      color: 0xffd2e6,
      topColor: 0xfff7cc,
      at: [lx, 2.62, lz],
      scale: [0.16, 0.24, 0.16],
      glow: 0.95,
      sway: 0.05,
    });
  }
  addMotes(s, 5, 1.82, 1.4, 4.4, 0.1, 0xffcce4, 0xffffff, 0.055, 0.5);
  return finish(s);
}

function gardenQuartzSpire() {
  const s = new Sculpt();
  addPlinth(s, 2.05, 0.62, 0xe8cfb8, 0xfff8ee, 0xf0c472);
  addPlinth(s, 1.45, 0.98, 0xf0dac6, 0xfffaf2, 0xf6d388);
  s.add(forms.crystal, {
    color: 0xe2669a,
    topColor: 0xfff2f8,
    at: [0, 0.9, 0],
    scale: [0.85, 2.28, 0.85],
    glow: 0.34,
  });
  addCrystalRing(s, 0, 0.86, 0, 6, 0.72, 0.46, 1.38, 0.32, 0xf287b4, 0xffe8f3, 0.28, 0.1);
  addCrystalRing(s, 0, 0.54, 0, 6, 1.32, 0.34, 0.86, 0.48, 0xffbfaa, 0xfff5ed, 0.38, 0.6);
  s.add(shapes.thinHoop, {
    color: 0xf4c975,
    topColor: 0xfff4cf,
    at: [0, 3.85, 0],
    scale: [1.32, 1.32, 1.32],
    turn: [1.18, 0.2, 0.22],
    glow: 0.65,
    sway: 0.03,
  });
  s.add(forms.gem, {
    color: 0xffd0e6,
    topColor: 0xffffff,
    at: [0, 6.2, 0],
    scale: [0.24, 0.38, 0.24],
    glow: 1,
    sway: 0.045,
  });
  addMotes(s, 6, 1.75, 2.1, 5.4, 0.12, 0xffd4e8, 0xfff6cc, 0.045, 0.2);
  return finish(s);
}

function gardenTopiaryArch() {
  const s = new Sculpt();
  for (const sx of [-1, 1]) {
    s.add(shapes.oct, {
      color: 0xe8cfb8,
      topColor: 0xfff8ee,
      at: [sx * 1.46, 0.24, 0],
      scale: [0.76, 0.48, 0.76],
    });
    s.add(shapes.oct, {
      color: 0xf2c874,
      topColor: 0xffebb8,
      at: [sx * 1.46, 0.54, 0],
      scale: [0.8, 0.12, 0.8],
    });
    s.add(forms.taper, {
      color: 0xf2dcc8,
      topColor: 0xfffaf2,
      at: [sx * 1.46, 0.9, 0],
      scale: [0.64, 0.62, 0.64],
      turn: [Math.PI, 0, 0],
    });
    s.add(shapes.hex, {
      color: 0xb9866d,
      topColor: 0xe8c4ad,
      at: [sx * 1.46, 1.95, 0],
      scale: [0.18, 1.65, 0.18],
    });
    s.add(forms.pebble, {
      color: 0x73c29c,
      topColor: 0xc9f2dc,
      at: [sx * 1.46, 1.85, 0],
      scale: [0.66, 0.62, 0.66],
      sway: 0.025,
    });
  }
  s.add(shapes.arch, {
    color: 0xf2c874,
    topColor: 0xfff2c7,
    at: [0, 2.55, 0],
    scale: [1.46, 1.38, 1.1],
  });
  const archNodes = 5;
  for (let i = 0; i < archNodes; i++) {
    const t = i / (archNodes - 1);
    const a = t * Math.PI;
    const x = Math.cos(a) * 1.46;
    const y = 2.65 + Math.sin(a) * 1.38;
    const isRose = i % 2 === 1;
    s.add(forms.pebble, {
      color: isRose ? 0xf594bc : 0x76c7a0,
      topColor: isRose ? 0xffeef6 : 0xd2f7e2,
      at: [x, y, 0],
      scale: [0.68, 0.6, 0.64],
      sway: 0.03,
    });
    s.add(forms.gem, {
      color: 0xfff2cc,
      topColor: 0xffffff,
      at: [x, y + 0.36, 0.44],
      scale: [0.16, 0.22, 0.14],
      glow: 0.85,
      sway: 0.035,
    });
  }
  s.add(forms.crystal, {
    color: 0xea74a8,
    topColor: 0xfff2f8,
    at: [0, 4.18, 0],
    scale: [0.34, 0.52, 0.34],
    glow: 0.6,
    sway: 0.03,
  });
  for (const dx of [-0.68, 0, 0.68]) {
    const topY = 3.72 - Math.abs(dx) * 0.3;
    addRod(s, [dx, topY, 0], [dx, topY - 0.62, 0], 0.025, 0xf2ca78, 0xfff4cf, 0.5, 0.025, forms.cube);
    s.add(forms.gem, {
      color: 0xffb8d9,
      topColor: 0xffffff,
      at: [dx, topY - 0.74, 0],
      scale: [0.16, 0.24, 0.16],
      glow: 0.95,
      sway: 0.045,
    });
  }
  return finish(s);
}

function gardenGrandHarp() {
  const s = new Sculpt();
  addPlinth(s, 1.86, 0.58, 0xe8d0bc, 0xfff8ee, 0xf2c878);
  addCrystalRing(s, 0, 0.52, 0, 6, 1.28, 0.26, 0.58, 0.42, 0xf28ab8, 0xffe8f4, 0.35, 0.25);
  s.add(shapes.oct, {
    color: 0xf4dec9,
    topColor: 0xfffaf2,
    at: [0, 0.84, 0],
    scale: [1.18, 0.44, 0.64],
  });
  addRod(s, [-0.94, 0.82, 0], [-0.94, 4.55, 0], 0.2, 0xe0ae58, 0xffebb3, 0.12);
  s.add(shapes.oct, {
    color: 0xf4c974,
    topColor: 0xfff4cc,
    at: [-0.94, 4.66, 0],
    scale: [0.34, 0.22, 0.34],
  });
  s.add(forms.crystal, {
    color: 0xee79ac,
    topColor: 0xfff2f8,
    at: [-0.94, 4.74, 0],
    scale: [0.3, 0.46, 0.3],
    glow: 0.65,
    sway: 0.025,
  });
  addRod(s, [0.76, 0.82, 0], [1.16, 2.75, 0], 0.22, 0xf0d5be, 0xfff8ee);
  addRod(s, [1.16, 2.75, 0], [0.72, 4.22, 0], 0.19, 0xedc068, 0xfff0c2);
  addRod(s, [-0.94, 4.55, 0], [-0.08, 4.96, 0], 0.18, 0xedc068, 0xfff2c7);
  addRod(s, [-0.08, 4.96, 0], [0.72, 4.22, 0], 0.18, 0xedc068, 0xfff2c7);
  for (let i = 0; i < 8; i++) {
    const t = (i + 1) / 9;
    const x = -0.76 + t * 1.44;
    const topY = 4.56 + Math.sin(t * Math.PI) * 0.36 - t * 0.28;
    addRod(s, [x, 1.02, 0], [x, topY, 0], 0.028, 0xffe49c, 0xffffff, 0.92, 0.022);
  }
  addMotes(s, 6, 1.55, 1.8, 4.8, 0.11, 0xffcbe2, 0xfff6cc, 0.045, 0.5);
  return finish(s);
}

function gardenGazebo() {
  const s = new Sculpt();
  addPlinth(s, 2.15, 0.54, 0xe8cfb8, 0xfff8ee, 0xf2c874);
  s.add(shapes.disc, {
    color: 0xf7a1c4,
    topColor: 0xffeaf4,
    at: [0, 0.56, 0],
    scale: [1.62, 0.12, 1.62],
    glow: 0.55,
  });
  s.add(forms.crystal, {
    color: 0xed76a8,
    topColor: 0xfff2f8,
    at: [0, 0.56, 0],
    scale: [0.42, 0.72, 0.42],
    glow: 0.55,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const cx = Math.cos(a) * 1.52;
    const cz = Math.sin(a) * 1.52;
    addRod(s, [cx, 0.52, cz], [cx, 3.12, cz], 0.16, 0xf0d9c5, 0xfffaf2);
    s.add(shapes.oct, {
      color: 0xf2c772,
      topColor: 0xfff0c4,
      at: [cx, 3.14, cz],
      scale: [0.28, 0.18, 0.28],
    });
    const na = ((i + 1) / 4) * TAU + Math.PI / 4;
    const mx = (cx + Math.cos(na) * 1.52) * 0.5;
    const mz = (cz + Math.sin(na) * 1.52) * 0.5;
    s.add(forms.pebble, {
      color: 0xf698bf,
      topColor: 0xffeaf4,
      at: [mx, 3.06, mz],
      scale: [0.58, 0.28, 0.38],
      turn: [0, -(a + Math.PI / 4), 0],
      sway: 0.03,
    });
  }
  s.add(shapes.oct, {
    color: 0xf2c874,
    topColor: 0xfff2c7,
    at: [0, 3.3, 0],
    scale: [1.98, 0.22, 1.98],
  });
  s.add(shapes.cap, {
    color: 0xf595bd,
    topColor: 0xfff2f8,
    at: [0, 3.36, 0],
    scale: [1.86, 1.25, 1.86],
  });
  s.add(forms.crystal, {
    color: 0xf078ab,
    topColor: 0xffffff,
    at: [0, 4.5, 0],
    scale: [0.34, 0.52, 0.34],
    glow: 0.78,
    sway: 0.03,
  });
  addMotes(s, 5, 1.9, 1.5, 3.8, 0.1, 0xffd2e8, 0xfff5cc, 0.045, 0.3);
  return finish(s);
}

function nightGrandMoonGate() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x3569a6,
    topColor: 0x7df0fa,
    at: [0, 0.08, 0],
    scale: [2.25, 0.16, 2.25],
    glow: 0.45,
  });
  s.add(forms.cube, {
    color: 0x2a3963,
    topColor: 0x5c78b5,
    at: [0, 0.36, 0],
    scale: [3.6, 0.48, 1.38],
  });
  s.add(shapes.hoop, {
    color: 0x3f578f,
    topColor: 0xb7d0f7,
    at: [0, 2.58, 0],
    scale: [1.82, 1.95, 1.5],
  });
  s.add(shapes.thinHoop, {
    color: 0x7ef2ff,
    topColor: 0xffffff,
    at: [0, 2.58, 0],
    scale: [1.5, 1.62, 1.2],
    glow: 0.85,
  });
  for (const sx of [-1, 1]) {
    s.add(shapes.oct, {
      color: 0x314373,
      topColor: 0x8aa8de,
      at: [sx * 1.62, 0.96, 0],
      scale: [0.46, 0.92, 0.56],
    });
    addRod(s, [sx * 1.96, 0.2, 0.52], [sx * 2.18, 2.25, 0.62], 0.075, 0x2b4b75, 0x8ef2fa, 0.25, 0.03);
    s.add(shapes.bead, {
      color: 0x78f0ff,
      topColor: 0xffffff,
      at: [sx * 2.18, 2.38, 0.62],
      scale: [0.16, 0.26, 0.16],
      glow: 0.95,
      sway: 0.045,
    });
  }
  s.add(forms.cube, {
    color: 0x33477a,
    topColor: 0x9ab8ed,
    at: [0, 4.72, 0],
    scale: [2.1, 0.26, 0.82],
  });
  s.add(forms.cube, {
    color: 0x455f9c,
    topColor: 0xcfe2ff,
    at: [0, 5.04, 0],
    scale: [1.38, 0.28, 0.66],
  });
  s.add(forms.gem, {
    color: 0xffe8a3,
    topColor: 0xffffff,
    at: [0, 5.56, 0],
    scale: [0.24, 0.36, 0.24],
    glow: 1,
    sway: 0.035,
  });
  for (const dx of [-0.62, 0, 0.62]) {
    const topY = 4.18 - Math.abs(dx) * 0.28;
    addRod(s, [dx, topY, 0], [dx, topY - 0.78, 0], 0.03, 0xa8ccff, 0xffffff, 0.7, 0.025);
    s.add(forms.gem, {
      color: dx === 0 ? 0xffe8a3 : 0x7ef2ff,
      topColor: 0xffffff,
      at: [dx, topY - 0.96, 0],
      scale: [0.18, 0.28, 0.18],
      glow: 0.95,
      sway: 0.045,
    });
  }
  return finish(s);
}

function nightGiantLily() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x366fa8,
    topColor: 0x82f2fa,
    at: [0, 0.08, 0],
    scale: [2.32, 0.16, 2.32],
    glow: 0.45,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    s.add(shapes.oct, {
      color: 0x2b5a82,
      topColor: 0x6ca9c9,
      at: [Math.cos(a) * 1.15, 0.22 + (i % 2) * 0.05, Math.sin(a) * 1.15],
      scale: [0.95, 0.14, 0.95],
      turn: [0, a, 0],
      sway: 0.015,
    });
  }
  s.add(shapes.cone6, {
    color: 0x2d4275,
    topColor: 0x7091cf,
    at: [0, 0.72, 0],
    scale: [1.05, 1.05, 1.05],
  });
  addGlassLily(s, 0, 1.18, 0, 2.45, 0x759fe3, 0xb5d6ff, 0xf0f9ff, 0xffe8a3, 0.032);
  addGlassLily(s, 1.25, 0.36, 0.85, 0.95, 0x6592d6, 0x9fcaff, 0xe8f6ff, 0x82f4ff, 0.035);
  addGlassLily(s, -1.22, 0.38, -0.78, 0.9, 0x8094e3, 0xc7b8ff, 0xf2f0ff, 0xffe8a3, 0.035);
  addMotes(s, 6, 1.85, 1.6, 3.8, 0.11, 0x94f5ff, 0xfff3c4, 0.05, 0.4);
  return finish(s);
}

function nightReedGrove() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x356da6,
    topColor: 0x7df0fa,
    at: [0, 0.08, 0],
    scale: [2.18, 0.16, 2.18],
    glow: 0.42,
  });
  s.add(shapes.oct, {
    color: 0x283863,
    topColor: 0x5c7ab8,
    at: [0, 0.36, 0],
    scale: [1.55, 0.56, 1.55],
  });
  const grove: [number, number, number, number, number][] = [
    [0, 0, 5.55, 0.32, 0.4],
    [0.68, 0.38, 4.75, 0.65, 0.55],
    [-0.72, 0.42, 4.92, 0.68, 2.5],
    [0.36, -0.78, 4.35, 0.62, 5.1],
    [-0.58, -0.68, 4.1, 0.58, 3.9],
    [1.12, -0.25, 3.55, 0.72, 6.0],
    [-1.08, -0.12, 3.4, 0.7, 3.1],
    [0.12, 0.98, 3.85, 0.65, 1.5],
  ];
  for (let i = 0; i < grove.length; i++) {
    const [bx, bz, h, lean, a] = grove[i];
    const mx = bx + Math.cos(a) * lean * 0.55;
    const mz = bz + Math.sin(a) * lean * 0.55;
    const tx = bx + Math.cos(a) * lean;
    const tz = bz + Math.sin(a) * lean;
    addRod(s, [bx, 0.42, bz], [mx, h * 0.56, mz], 0.11, 0x294a75, 0x5c97bf, 0.1, 0.015);
    addRod(s, [mx, h * 0.56, mz], [tx, h, tz], 0.085, 0x5c97bf, 0xa2f6ff, 0.28, 0.035);
    s.add(shapes.bead, {
      color: i % 3 === 0 ? 0xffe8a3 : 0x6eeef7,
      topColor: 0xffffff,
      at: [tx, h + 0.14, tz],
      scale: [0.22, 0.38, 0.22],
      glow: 0.96,
      sway: 0.048,
    });
    s.add(forms.gem, {
      color: 0x5c94c7,
      topColor: 0xbaf5ff,
      at: [mx * 1.12, h * 0.44, mz * 1.12],
      scale: [0.16, 0.72, 0.08],
      turn: [Math.sin(a) * 0.68, a, -Math.cos(a) * 0.68],
      glow: 0.22,
      sway: 0.032,
    });
  }
  addMotes(s, 7, 1.85, 1.6, 5.2, 0.11, 0x94f7ff, 0xfff0b8, 0.055, 0.2);
  return finish(s);
}

function nightTidalLantern() {
  const s = new Sculpt();
  s.add(shapes.disc, {
    color: 0x356aa3,
    topColor: 0x7ef0fa,
    at: [0, 0.08, 0],
    scale: [2.05, 0.16, 2.05],
    glow: 0.42,
  });
  addPlinth(s, 1.65, 0.72, 0x2b3b66, 0x6682bd, 0x86f0ff, 0.75);
  s.add(shapes.cone6, {
    color: 0x34487d,
    topColor: 0x7b98d1,
    at: [0, 1.68, 0],
    scale: [0.95, 1.48, 0.95],
  });
  s.add(shapes.hex, {
    color: 0x7ef2ff,
    topColor: 0xffffff,
    at: [0, 2.9, 0],
    scale: [0.68, 1.05, 0.68],
    glow: 0.92,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    addRod(
      s,
      [Math.cos(a) * 0.78, 2.34, Math.sin(a) * 0.78],
      [Math.cos(a) * 0.78, 3.46, Math.sin(a) * 0.78],
      0.09,
      0x394e87,
      0xb2ccf7,
    );
  }
  s.add(shapes.cone6, {
    color: 0x34487d,
    topColor: 0xa6c2f2,
    at: [0, 3.74, 0],
    scale: [1.46, 0.56, 1.46],
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    s.add(forms.gem, {
      color: 0x86f0ff,
      topColor: 0xffffff,
      at: [Math.cos(a) * 1.38, 3.56, Math.sin(a) * 1.38],
      scale: [0.14, 0.24, 0.14],
      glow: 0.9,
      sway: 0.03,
    });
    addRod(
      s,
      [Math.cos(a + 0.3) * 1.65, 0.18, Math.sin(a + 0.3) * 1.65],
      [Math.cos(a + 0.3) * 1.88, 1.65 + (i % 2) * 0.35, Math.sin(a + 0.3) * 1.88],
      0.06,
      0x2b4b75,
      0x8ef2fa,
      0.25,
      0.025,
      forms.cube,
    );
    s.add(forms.gem, {
      color: i % 2 === 0 ? 0x78f0ff : 0xffe8a3,
      topColor: 0xffffff,
      at: [Math.cos(a + 0.3) * 1.88, 1.78 + (i % 2) * 0.35, Math.sin(a + 0.3) * 1.88],
      scale: [0.14, 0.22, 0.14],
      glow: 0.95,
      sway: 0.04,
    });
  }
  s.add(shapes.cone6, {
    color: 0x455f9e,
    topColor: 0xd6e6ff,
    at: [0, 4.26, 0],
    scale: [0.96, 0.56, 0.96],
  });
  s.add(shapes.crescent, {
    color: 0xffe49c,
    topColor: 0xffffff,
    at: [0, 5.45, 0],
    scale: [0.76, 0.76, 0.65],
    turn: [0, 0.3, 0.9],
    glow: 0.92,
    sway: 0.032,
  });
  s.add(forms.gem, {
    color: 0x86f5ff,
    topColor: 0xffffff,
    at: [0, 5.45, 0],
    scale: [0.24, 0.4, 0.24],
    glow: 1,
    sway: 0.04,
  });
  addMotes(s, 5, 1.65, 2.2, 5.4, 0.1, 0x9cf7ff, 0xfff0ba, 0.045, 0.5);
  return finish(s);
}

function nightMirrorPool() {
  const s = new Sculpt();
  s.add(shapes.oct, {
    color: 0x2c3c69,
    topColor: 0x627eb8,
    at: [0, 0.28, 0],
    scale: [2.25, 0.56, 2.25],
  });
  s.add(shapes.disc, {
    color: 0x4ea3db,
    topColor: 0x9ef7ff,
    at: [0, 0.56, 0],
    scale: [1.85, 0.1, 1.85],
    glow: 0.68,
  });
  for (const sx of [-1, 1]) {
    addRod(s, [sx * 1.56, 0.48, 0], [sx * 1.82, 2.45, 0], 0.22, 0x354b82, 0x8eaade);
    addRod(s, [sx * 1.82, 2.45, 0], [sx * 1.05, 4.18, 0], 0.18, 0x6f8ec9, 0xd8e8ff);
    s.add(forms.gem, {
      color: 0xffe6a1,
      topColor: 0xffffff,
      at: [sx * 1.05, 4.46, 0],
      scale: [0.18, 0.28, 0.18],
      glow: 0.95,
      sway: 0.035,
    });
  }
  s.add(forms.gem, {
    color: 0x8af4ff,
    topColor: 0xffffff,
    at: [0, 2.75, 0],
    scale: [0.56, 0.95, 0.22],
    glow: 0.88,
    sway: 0.04,
  });
  s.add(shapes.thinHoop, {
    color: 0xc2dcff,
    topColor: 0xffffff,
    at: [0, 2.75, 0],
    scale: [1.05, 1.05, 0.8],
    turn: [0.18, 0, 0],
    glow: 0.72,
    sway: 0.03,
  });
  addGlassLily(s, 0.75, 0.58, 0.88, 0.88, 0x76a0e3, 0xb8d8ff, 0xf2faff, 0xffe8a3, 0.03);
  addGlassLily(s, -0.82, 0.58, -0.82, 0.85, 0x76a0e3, 0xb8d8ff, 0xf2faff, 0x82f5ff, 0.03);
  addMotes(s, 5, 1.72, 1.4, 4.2, 0.1, 0x9cf7ff, 0xffffff, 0.045, 0.3);
  return finish(s);
}

function stageTrussTower() {
  const s = new Sculpt();
  addPlinth(s, 1.85, 0.52, 0x1b1f36, 0x3b446e, 0x5ef2ff, 0.85);
  const half = 0.62;
  const corners: [number, number][] = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  for (const [x, z] of corners) {
    addRod(s, [x, 0.5, z], [x * 0.78, 5.45, z * 0.78], 0.11, 0x8b9ab8, 0xeef4ff, 0, 0, forms.cube);
  }
  const levels = [0.65, 1.85, 3.05, 4.25, 5.38];
  for (let l = 0; l < levels.length - 1; l++) {
    const y0 = levels[l];
    const y1 = levels[l + 1];
    const s0 = 1 - (l / 4) * 0.22;
    const s1 = 1 - ((l + 1) / 4) * 0.22;
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = corners[i];
      const [x2, z2] = corners[(i + 1) % 4];
      addRod(s, [x1 * s0, y0, z1 * s0], [x2 * s1, y1, z2 * s1], 0.055, 0x7382a1, 0xcbd8f0, 0, 0, forms.cube);
      addRod(s, [x1 * s1, y1, z1 * s1], [x2 * s1, y1, z2 * s1], 0.065, 0x9aa9c7, 0xf0f5ff, 0, 0, forms.cube);
    }
  }
  addRod(s, [-1.62, 5.35, 0], [1.62, 5.35, 0], 0.16, 0x96a6c7, 0xf0f5ff, 0, 0, forms.cube);
  addSpotlightHead(s, -1.28, 5.05, 0.26, 1.1, 0.25, -0.45, 0xff70cb, 0.95);
  addSpotlightHead(s, 1.28, 5.05, 0.26, 1.1, -0.25, -0.45, 0x5ef2ff, 0.95);
  addSpotlightHead(s, 0, 5.05, 0.42, 1.15, 0, -0.35, 0xffe485, 1.05);
  s.add(forms.gem, {
    color: 0xdcf7ff,
    topColor: 0xffffff,
    at: [0, 6.22, 0],
    scale: [0.3, 0.5, 0.3],
    glow: 1,
    sway: 0.035,
  });
  return finish(s);
}

function stageMegaStack() {
  const s = new Sculpt();
  addPlinth(s, 2.22, 0.46, 0x1a1e33, 0x39426b, 0xff6ec7, 0.85);
  addSpeakerCabinet(s, -0.82, 1.26, 0.12, 1.48, 1.56, 1.18, 0.24, 0xff6ec7, 0x5ef2ff);
  addSpeakerCabinet(s, 0.82, 1.26, 0.12, 1.48, 1.56, 1.18, -0.24, 0x5ef2ff, 0xb080ff);
  addSpeakerCabinet(s, 0, 2.76, -0.04, 1.64, 1.32, 1.08, 0, 0xb080ff, 0xff6ec7);
  addSpeakerCabinet(s, 0, 3.96, 0.04, 1.22, 0.98, 0.86, 0, 0x5ef2ff, 0xffe485);
  for (const sx of [-1, 1]) {
    addRod(s, [sx * 1.66, 0.44, -0.45], [sx * 1.66, 4.78, -0.45], 0.1, 0x8e9dbb, 0xedf3ff);
    for (let i = 0; i < 4; i++) {
      s.add(forms.cube, {
        color: i % 2 === 0 ? 0xff6ec7 : 0x5ef2ff,
        topColor: 0xffffff,
        at: [sx * 1.66, 1.3 + i * 0.88, -0.28],
        scale: [0.16, 0.36, 0.14],
        glow: 0.95,
        sway: 0.02,
      });
    }
  }
  addRod(s, [-1.72, 4.78, -0.45], [1.72, 4.78, -0.45], 0.11, 0x99a8c7, 0xf2f7ff);
  s.add(forms.gem, {
    color: 0xd8f5ff,
    topColor: 0xffffff,
    at: [0, 5.18, 0],
    scale: [0.3, 0.48, 0.3],
    glow: 1,
    sway: 0.04,
  });
  return finish(s);
}

function stageDiscoMonument() {
  const s = new Sculpt();
  addPlinth(s, 2.15, 0.62, 0x1b1f36, 0x3b446e, 0x5ef2ff, 0.88);
  addPlinth(s, 1.48, 1.02, 0x262c4d, 0x515d91, 0xff6ec7, 0.88);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.3;
    addRod(
      s,
      [Math.cos(a) * 1.55, 0.62, Math.sin(a) * 1.55],
      [Math.cos(a) * 1.85, 3.25, Math.sin(a) * 1.85],
      0.16,
      0x8c9cb8,
      0xf0f6ff,
    );
    s.add(forms.gem, {
      color: i === 0 ? 0xff6ec7 : i === 1 ? 0x5ef2ff : 0xffe485,
      topColor: 0xffffff,
      at: [Math.cos(a) * 1.85, 3.62, Math.sin(a) * 1.85],
      scale: [0.22, 0.36, 0.22],
      glow: 0.95,
      sway: 0.035,
    });
  }
  s.add(forms.gem, {
    color: 0x8ef2ff,
    topColor: 0xffffff,
    at: [0, 3.75, 0],
    scale: [1.05, 1.65, 1.05],
    glow: 0.8,
    sway: 0.035,
  });
  s.add(forms.gem, {
    color: 0xff78ce,
    topColor: 0xdcf7ff,
    at: [0, 3.75, 0],
    scale: [1.22, 1.1, 1.22],
    turn: [0, Math.PI / 4, 0],
    glow: 0.72,
    sway: 0.035,
  });
  s.add(shapes.thinHoop, {
    color: 0xd6e4fa,
    topColor: 0xffffff,
    at: [0, 3.75, 0],
    scale: [1.72, 1.72, 1.72],
    turn: [0.72, 0.3, 0.25],
    glow: 0.55,
    sway: 0.025,
  });
  s.add(shapes.thinHoop, {
    color: 0x5ef2ff,
    topColor: 0xff9be0,
    at: [0, 3.75, 0],
    scale: [1.56, 1.56, 1.56],
    turn: [-0.65, -0.4, 0.45],
    glow: 0.75,
    sway: 0.025,
  });
  addMotes(s, 6, 1.95, 2.2, 5.4, 0.16, 0xffe485, 0x8af5ff, 0.05, 0.2);
  s.add(forms.gem, {
    color: 0xffffff,
    topColor: 0x9cf7ff,
    at: [0, 5.95, 0],
    scale: [0.28, 0.46, 0.28],
    glow: 1,
    sway: 0.045,
  });
  return finish(s);
}

function stageSpotlightGantry() {
  const s = new Sculpt();
  for (const sx of [-1, 1]) {
    s.add(shapes.oct, {
      color: 0x1d2238,
      topColor: 0x3e4873,
      at: [sx * 1.68, 0.26, 0],
      scale: [0.68, 0.52, 0.68],
    });
    s.add(shapes.oct, {
      color: sx < 0 ? 0xff6ec7 : 0x5ef2ff,
      topColor: 0xffffff,
      at: [sx * 1.68, 0.56, 0],
      scale: [0.6, 0.08, 0.6],
      glow: 0.92,
    });
    addRod(s, [sx * 1.82, 0.54, -0.26], [sx * 1.48, 4.65, -0.26], 0.1, 0x8b9ab8, 0xedf3ff);
    addRod(s, [sx * 1.82, 0.54, 0.26], [sx * 1.48, 4.65, 0.26], 0.1, 0x8b9ab8, 0xedf3ff);
    addRod(s, [sx * 1.8, 1.5, -0.26], [sx * 1.66, 2.8, 0.26], 0.055, 0x7382a1, 0xd4e0f5);
    addRod(s, [sx * 1.66, 2.8, 0.26], [sx * 1.52, 4.2, -0.26], 0.055, 0x7382a1, 0xd4e0f5);
  }
  addRod(s, [-1.72, 4.68, -0.24], [1.72, 4.68, -0.24], 0.11, 0x99a8c7, 0xf2f7ff);
  addRod(s, [-1.72, 4.68, 0.24], [1.72, 4.68, 0.24], 0.11, 0x99a8c7, 0xf2f7ff);
  addRod(s, [-1.52, 4.98, 0], [1.52, 4.98, 0], 0.1, 0x5ef2ff, 0xff94dc, 0.72);
  addSpotlightHead(s, -1.08, 4.35, 0.34, 1.05, 0.28, -0.52, 0xff6ec7, 1.05);
  addSpotlightHead(s, -0.36, 4.35, 0.38, 1.05, 0.08, -0.45, 0x5ef2ff, 1.05);
  addSpotlightHead(s, 0.36, 4.35, 0.38, 1.05, -0.08, -0.45, 0xb885ff, 1.05);
  addSpotlightHead(s, 1.08, 4.35, 0.34, 1.05, -0.28, -0.52, 0xffe485, 1.05);
  s.add(forms.gem, {
    color: 0xdcf7ff,
    topColor: 0xffffff,
    at: [0, 5.56, 0],
    scale: [0.36, 0.56, 0.24],
    glow: 1,
    sway: 0.03,
  });
  return finish(s);
}

function stageEqualizerPillar() {
  const s = new Sculpt();
  addPlinth(s, 2.02, 0.56, 0x1b2036, 0x3f4975, 0xb084ff, 0.88);
  s.add(shapes.oct, {
    color: 0x262d4f,
    topColor: 0x6272a8,
    at: [0, 2.28, 0],
    scale: [0.68, 3.45, 0.68],
  });
  const eqColors = [0xff6ec7, 0x5ef2ff, 0xb084ff, 0xffe485, 0x5ef2ff, 0xff6ec7];
  const eqHeights = [2.6, 3.4, 2.9, 3.8, 2.75, 3.55];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const h = eqHeights[i];
    s.add(forms.cube, {
      color: eqColors[i],
      topColor: 0xffffff,
      at: [Math.cos(a) * 1.08, 0.56 + h * 0.5, Math.sin(a) * 1.08],
      scale: [0.36, h, 0.36],
      turn: [0, -a, 0],
      glow: 0.88,
      sway: 0.025,
    });
    s.add(forms.gem, {
      color: eqColors[i],
      topColor: 0xffffff,
      at: [Math.cos(a) * 1.08, 0.82 + h, Math.sin(a) * 1.08],
      scale: [0.22, 0.32, 0.22],
      glow: 1,
      sway: 0.04,
    });
  }
  s.add(shapes.thinHoop, {
    color: 0xd8e6ff,
    topColor: 0xffffff,
    at: [0, 4.35, 0],
    scale: [1.32, 1.32, 1.32],
    turn: [1.22, 0.3, 0.2],
    glow: 0.72,
    sway: 0.03,
  });
  s.add(shapes.thinHoop, {
    color: 0xff70cc,
    topColor: 0x6ef4ff,
    at: [0, 4.35, 0],
    scale: [1.14, 1.14, 1.14],
    turn: [-1.18, -0.35, 0.45],
    glow: 0.85,
    sway: 0.03,
  });
  addMotes(s, 6, 1.72, 1.6, 4.8, 0.14, 0xffe485, 0x7ef5ff, 0.045, 0.4);
  s.add(forms.gem, {
    color: 0x9cf7ff,
    topColor: 0xffffff,
    at: [0, 4.92, 0],
    scale: [0.42, 0.72, 0.42],
    glow: 1,
    sway: 0.04,
  });
  return finish(s);
}

export const obstacleBuilders: Record<Biome, (() => THREE.BufferGeometry)[]> = {
  garden: [gardenCrystalObstacle, gardenTopiaryObstacle, gardenHarpObstacle],
  night: [nightReedObstacle, nightGlassLilyObstacle, nightMoonGateObstacle],
  stage: [stageSpeakerObstacle, stageSpotlightObstacle, stageDiscoCrystalObstacle],
};

export const sceneryBuilders: Record<Biome, (() => THREE.BufferGeometry)[]> = {
  garden: [gardenBlossomTree, gardenQuartzSpire, gardenTopiaryArch, gardenGrandHarp, gardenGazebo],
  night: [nightGrandMoonGate, nightGiantLily, nightReedGrove, nightTidalLantern, nightMirrorPool],
  stage: [stageTrussTower, stageMegaStack, stageDiscoMonument, stageSpotlightGantry, stageEqualizerPillar],
};
