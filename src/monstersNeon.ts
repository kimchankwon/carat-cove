import * as THREE from 'three';
import { clamp, easeOut, easeOutBack, lerp, rgb, TAU } from './math';
import type { MonsterBody, MonsterBuilder, MonsterId, MonsterPose } from './monsterTypes';
import { forms, Sculpt } from './sculpt';
import { ActorMaterial } from './shading';

const INK = 0x100e20;
const MIDNIGHT = 0x17142e;
const INDIGO = 0x241d4a;
const INDIGO_TOP = 0x3a2f70;
const DEEP_PLUM = 0x321c4d;
const PLUM = 0x4b2a6e;
const PLUM_TOP = 0x673d91;
const VELVET = 0x3e225e;
const SLATE = 0x292647;
const SLATE_TOP = 0x454173;
const STONE = 0x302c4a;
const STONE_TOP = 0x514c78;

const MAGENTA = 0xff4fd8;
const MAGENTA_CORE = 0xffe8fa;
const AQUA = 0x3cf2ff;
const AQUA_CORE = 0xe8ffff;
const LIME = 0x9dff3b;
const LIME_CORE = 0xf4ffe0;
const VIOLET = 0xc082ff;
const VIOLET_CORE = 0xffe8ff;
const AMBER = 0xffb830;
const AMBER_CORE = 0xfff3c7;
const CRIMSON = 0xff2e63;
const CRIMSON_CORE = 0xffd1de;

function cache<T>(factory: () => T): () => T {
  let value: T | undefined;
  return () => {
    if (value === undefined) value = factory();
    return value;
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeIn(t: number): number {
  return t * t * t;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function dissolveLate(p: number, start = 0.46): number {
  return smoothstep(start, 1, p);
}

function strikeCurve(p: number): number {
  if (p < 0.28) return easeOutBack(p / 0.28);
  return 1 + 0.14 * Math.exp(-5 * (p - 0.28)) * Math.cos((p - 0.28) * 14);
}

function springSettle(p: number, freq = 14, decay = 5): number {
  return Math.exp(-decay * p) * Math.cos(p * freq);
}

function setSquash(obj: THREE.Object3D, sy: number, base = 1): void {
  const clamped = Math.max(0.06, sy);
  const xz = base / Math.sqrt(clamped);
  obj.scale.set(xz, base * clamped, xz);
}

function resetObj(obj: THREE.Object3D, x = 0, y = 0, z = 0): void {
  obj.position.set(x, y, z);
  obj.rotation.set(0, 0, 0);
  obj.scale.set(1, 1, 1);
}

function makeMat(dissolveHex: number, doubleSided = false): ActorMaterial {
  const mat = new ActorMaterial(doubleSided);
  const [r, g, b] = rgb(dissolveHex);
  mat.own.uDissolveColor.value.set(r * 1.2, g * 1.2, b * 1.2);
  return mat;
}

function syncMaterials(
  mats: ActorMaterial[],
  dissolve: number,
  glowBoost: number,
  wobble: number,
  glitch: number
): void {
  for (let i = 0; i < mats.length; i++) {
    const own = mats[i].own;
    own.uDissolve.value = dissolve;
    own.uGlowBoost.value = glowBoost;
    own.uWobble.value = wobble;
    own.uGlitch.value = glitch;
  }
}

function addEye(
  sculpt: Sculpt,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  iris: number,
  core: number,
  turnX = -0.24,
  turnY = 0
): void {
  const sign = x < 0 ? -1 : 1;
  sculpt
    .add(forms.ball, {
      color: INK,
      at: [x, y, z - 0.02],
      scale: [rx * 1.24, ry * 1.24, Math.min(rx, ry) * 0.65],
      turn: [turnX, turnY, 0],
    })
    .add(forms.ball, {
      color: iris,
      at: [x, y, z + 0.01],
      scale: [rx, ry, Math.min(rx, ry) * 0.55],
      turn: [turnX, turnY, 0],
      glow: 1,
    })
    .add(forms.ball, {
      color: core,
      at: [x - sign * rx * 0.16, y + ry * 0.22, z + Math.min(rx, ry) * 0.36],
      scale: [rx * 0.42, ry * 0.42, Math.min(rx, ry) * 0.3],
      turn: [turnX, turnY, 0],
      glow: 1,
    });
}

const hushlingGeo = cache(() => {
  const body = new Sculpt()
    .add(forms.ball, {
      color: MIDNIGHT,
      topColor: PLUM,
      at: [0, 0.42, 0],
      scale: [0.5, 0.42, 0.52],
    })
    .add(forms.dome, {
      color: INK,
      topColor: INDIGO,
      at: [0, 0, 0],
      scale: [0.56, 0.16, 0.56],
      sway: 0.012,
    })
    .add(forms.ball, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [-0.34, 0.74, -0.06],
      scale: [0.16, 0.22, 0.16],
      turn: [-0.15, 0, 0.38],
      sway: 0.016,
    })
    .add(forms.ball, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [0.34, 0.74, -0.06],
      scale: [0.16, 0.22, 0.16],
      turn: [-0.15, 0, -0.38],
      sway: 0.016,
    })
    .add(forms.gem, {
      color: MAGENTA,
      at: [0, 0.74, 0.22],
      scale: [0.12, 0.14, 0.08],
      turn: [-0.35, 0, 0],
      glow: 1,
    })
    .add(forms.ball, {
      color: MIDNIGHT,
      at: [-0.46, 0.08, -0.22],
      scale: [0.14, 0.08, 0.15],
    })
    .add(forms.ball, {
      color: MIDNIGHT,
      at: [0.44, 0.08, -0.24],
      scale: [0.13, 0.08, 0.14],
    });
  addEye(body, -0.19, 0.5, 0.43, 0.13, 0.15, MAGENTA, MAGENTA_CORE, -0.26, -0.22);
  addEye(body, 0.19, 0.5, 0.43, 0.13, 0.15, MAGENTA, MAGENTA_CORE, -0.26, 0.22);

  const crown = new Sculpt()
    .add(forms.cone, {
      color: DEEP_PLUM,
      topColor: MAGENTA,
      at: [0, 0.12, 0],
      scale: [0.16, 0.25, 0.16],
      turn: [-0.22, 0, 0],
      sway: 0.025,
    })
    .add(forms.ball, {
      color: MAGENTA,
      at: [0, 0.23, -0.04],
      scale: 0.075,
      glow: 1,
      sway: 0.03,
    })
    .build();

  const paws = new Sculpt()
    .add(forms.ball, {
      color: INDIGO,
      topColor: PLUM,
      at: [-0.25, 0, 0],
      scale: [0.14, 0.11, 0.18],
    })
    .add(forms.ball, {
      color: INDIGO,
      topColor: PLUM,
      at: [0.25, 0, 0],
      scale: [0.14, 0.11, 0.18],
    })
    .add(forms.ball, {
      color: MAGENTA,
      at: [-0.25, 0.02, 0.14],
      scale: 0.05,
      glow: 0.9,
    })
    .add(forms.ball, {
      color: MAGENTA,
      at: [0.25, 0.02, 0.14],
      scale: 0.05,
      glow: 0.9,
    })
    .build();

  return { body: body.build(), crown, paws };
});

function buildHushling(): MonsterBody {
  const geo = hushlingGeo();
  const mat = makeMat(MAGENTA);
  const materials = [mat];
  const root = new THREE.Group();
  const body = new THREE.Mesh(geo.body, mat);
  const crown = new THREE.Mesh(geo.crown, mat);
  const paws = new THREE.Mesh(geo.paws, mat);
  crown.position.set(0, 0.78, -0.05);
  paws.position.set(0, 0.11, 0.38);
  body.add(crown, paws);
  root.add(body);

  return {
    root,
    materials,
    height: 1.1,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t, speed } = pose;
      resetObj(body, 0, 0, 0);
      resetObj(crown, 0, 0.78, -0.05);
      resetObj(paws, 0, 0.11, 0.38);
      let dissolve = 0;
      let glowBoost = 0;
      let wobble = 0.012;

      if (phase === 'spawn') {
        const s = easeOutBack(clamp(p, 0, 1));
        const sy = lerp(0.08, 1, s);
        const xz = lerp(1.42, 1, easeOut(p));
        body.scale.set(xz, Math.max(0.05, sy), xz);
        crown.scale.setScalar(clamp((p - 0.2) * 1.4, 0, 1));
        crown.rotation.x = -(1 - p) * 0.9;
        wobble = 0.03 * (1 - p);
      } else if (phase === 'idle') {
        const breath = Math.sin(t * 4.2);
        setSquash(body, 1 + breath * 0.08);
        body.rotation.z = Math.sin(t * 2.1) * 0.06;
        crown.rotation.x = -0.1 + Math.sin(t * 4.2 - 0.9) * 0.18;
        crown.rotation.z = Math.sin(t * 2.1 - 0.7) * 0.22;
        paws.position.y = 0.11 + Math.max(0, breath) * 0.03;
      } else if (phase === 'move') {
        const freq = 2.6 + clamp(speed, 0, 6) * 0.22;
        const cyc = (t * freq) % 1;
        if (cyc < 0.22) {
          const c = Math.sin((cyc / 0.22) * Math.PI);
          setSquash(body, 1 - c * 0.28);
          body.rotation.x = 0.12 * c;
          crown.rotation.x = 0.35 * c;
        } else {
          const air = (cyc - 0.22) / 0.78;
          const arc = Math.sin(air * Math.PI);
          body.position.y = arc * 0.46;
          setSquash(body, 1 + arc * 0.28 - (1 - arc) * 0.12);
          body.rotation.x = lerp(-0.22, 0.28, air);
          crown.rotation.x = -0.45 * arc;
          paws.position.y = 0.11 + arc * 0.12;
          paws.position.z = 0.38 + arc * 0.12;
        }
        wobble = 0.02;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        setSquash(body, lerp(1, 0.56, e));
        body.position.z = -0.22 * e;
        body.rotation.x = -0.34 * e;
        crown.rotation.x = -0.55 * e + Math.sin(t * 32) * 0.08 * e;
        paws.position.z = 0.38 - 0.14 * e;
        paws.position.y = 0.11 + 0.1 * e;
        glowBoost = 0.95 * e;
        wobble = 0.038 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const arc = Math.sin(clamp(p * 1.15, 0, 1) * Math.PI);
        body.position.z = lerp(-0.22, 0.64, clamp(s, 0, 1.2));
        body.position.y = arc * 0.42;
        body.scale.set(0.88, 0.86 + arc * 0.26, 1.32);
        body.rotation.x = 0.52 * clamp(s, 0, 1.15);
        paws.position.z = 0.38 + 0.28 * clamp(s, 0, 1.2);
        paws.scale.setScalar(1 + 0.35 * arc);
        crown.rotation.x = -0.7 + p * 1.2;
        glowBoost = 1.15 * (1 - p * 0.5);
        wobble = 0.028;
      } else if (phase === 'recover') {
        const k = 1 - easeOut(p);
        const osc = springSettle(p, 16, 4.5);
        body.position.z = 0.52 * k;
        setSquash(body, 1 - 0.16 * osc);
        body.rotation.x = 0.35 * k - 0.14 * osc;
        crown.rotation.x = 0.55 * osc;
        glowBoost = 0.3 * k;
      } else if (phase === 'death') {
        if (p < 0.24) {
          const pop = Math.sin((p / 0.24) * Math.PI);
          body.position.y = pop * 0.38;
          setSquash(body, 1 + pop * 0.35);
          body.rotation.x = -0.35 * pop;
        } else {
          const splat = easeOut((p - 0.24) / 0.76);
          body.scale.set(lerp(1, 1.85, splat), lerp(1, 0.08, splat), lerp(1, 1.85, splat));
          crown.position.y = lerp(0.78, 0.2, splat);
          crown.rotation.x = splat * 1.2;
          paws.scale.setScalar(lerp(1, 0.2, splat));
        }
        wobble = 0.048;
        dissolve = dissolveLate(p, 0.44);
      }

      syncMaterials(materials, dissolve, glowBoost, wobble, 0);
    },
  };
}

const echoGeo = cache(() => {
  const left = new Sculpt()
    .add(forms.ball, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [0, 0.5, 0],
      scale: [0.4, 0.48, 0.42],
      sway: 0.015,
    })
    .add(forms.dome, {
      color: MIDNIGHT,
      topColor: INDIGO,
      at: [0, 0.02, 0],
      scale: [0.44, 0.16, 0.44],
      sway: 0.018,
    })
    .add(forms.ball, {
      color: DEEP_PLUM,
      topColor: AQUA,
      at: [-0.06, 1.04, -0.04],
      scale: [0.2, 0.24, 0.2],
      turn: [0, 0, 0.18],
      sway: 0.028,
    })
    .add(forms.ball, {
      color: AQUA,
      at: [0.02, 0.54, 0.05],
      scale: 0.17,
      glow: 0.85,
    })
    .add(forms.ball, {
      color: AQUA,
      at: [-0.12, 1.24, -0.04],
      scale: 0.08,
      glow: 1,
      sway: 0.032,
    });
  addEye(left, -0.05, 0.64, 0.37, 0.14, 0.16, AQUA, AQUA_CORE, -0.24, -0.18);

  const right = new Sculpt()
    .add(forms.ball, {
      color: DEEP_PLUM,
      topColor: INDIGO_TOP,
      at: [0, 0.54, 0],
      scale: [0.41, 0.52, 0.42],
      sway: 0.015,
    })
    .add(forms.dome, {
      color: MIDNIGHT,
      topColor: DEEP_PLUM,
      at: [0, 0.02, 0],
      scale: [0.44, 0.16, 0.44],
      sway: 0.018,
    })
    .add(forms.ball, {
      color: INDIGO,
      topColor: AQUA,
      at: [0.06, 1.12, -0.04],
      scale: [0.21, 0.26, 0.21],
      turn: [0, 0, -0.16],
      sway: 0.028,
    })
    .add(forms.ball, {
      color: AQUA,
      at: [-0.02, 0.58, 0.05],
      scale: 0.17,
      glow: 0.85,
    })
    .add(forms.ball, {
      color: AQUA,
      at: [0.12, 1.34, -0.04],
      scale: 0.085,
      glow: 1,
      sway: 0.032,
    });
  addEye(right, 0.05, 0.7, 0.37, 0.14, 0.16, AQUA, AQUA_CORE, -0.24, 0.18);

  const bridge = new Sculpt()
    .add(forms.tube, {
      color: VELVET,
      topColor: AQUA,
      at: [0, 0, 0],
      scale: [0.22, 0.58, 0.22],
      turn: [0, 0, Math.PI / 2],
      sway: 0.02,
    })
    .add(forms.ring, {
      color: AQUA,
      at: [0, 0.04, 0],
      scale: [0.24, 0.24, 0.24],
      turn: [0, Math.PI / 2, 0],
      glow: 1,
    })
    .build();

  return { left: left.build(), right: right.build(), bridge };
});

function buildEcho(): MonsterBody {
  const geo = echoGeo();
  const mat = makeMat(AQUA);
  const materials = [mat];
  const root = new THREE.Group();
  const left = new THREE.Mesh(geo.left, mat);
  const right = new THREE.Mesh(geo.right, mat);
  const bridge = new THREE.Mesh(geo.bridge, mat);
  root.add(left, right, bridge);

  return {
    root,
    materials,
    height: 1.5,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t, speed } = pose;
      resetObj(left, -0.27, 0, 0);
      resetObj(right, 0.27, 0, 0);
      resetObj(bridge, 0, 0.56, 0);
      let dissolve = 0;
      let glowBoost = 0;
      let wobble = 0.024;

      if (phase === 'spawn') {
        const sL = easeOutBack(clamp(p * 1.2, 0, 1));
        const sR = easeOutBack(clamp((p - 0.14) * 1.2, 0, 1));
        left.position.x = lerp(-0.68, -0.27, easeOut(p));
        right.position.x = lerp(0.68, 0.27, easeOut(p));
        left.scale.set(Math.max(0.05, sL), Math.max(0.05, sL), Math.max(0.05, sL));
        right.scale.set(Math.max(0.05, sR), Math.max(0.05, sR), Math.max(0.05, sR));
        const b = clamp((p - 0.45) * 2.2, 0, 1);
        bridge.scale.set(b, b, b);
        wobble = 0.04;
      } else if (phase === 'idle') {
        const a = Math.sin(t * 3.8);
        const b = Math.sin(t * 3.8 + 1.35);
        setSquash(left, 1 + a * 0.09);
        setSquash(right, 1 + b * 0.09);
        left.rotation.z = 0.08 + a * 0.08;
        right.rotation.z = -0.08 - b * 0.08;
        left.position.x = -0.27 - Math.abs(a) * 0.04;
        right.position.x = 0.27 + Math.abs(b) * 0.04;
        bridge.position.y = 0.56 + (a + b) * 0.03;
        bridge.scale.set(1 + (Math.abs(a) + Math.abs(b)) * 0.1, 1, 1);
      } else if (phase === 'move') {
        const freq = 5.2 + clamp(speed, 0, 6) * 0.4;
        const s = Math.sin(t * freq);
        const lHop = Math.max(0, s);
        const rHop = Math.max(0, -s);
        left.position.set(-0.28, lHop * 0.26, s * 0.18);
        right.position.set(0.28, rHop * 0.26, -s * 0.18);
        setSquash(left, 1 + lHop * 0.22 - rHop * 0.12);
        setSquash(right, 1 + rHop * 0.22 - lHop * 0.12);
        left.rotation.x = 0.18;
        right.rotation.x = 0.18;
        left.rotation.z = 0.1 * s;
        right.rotation.z = 0.1 * s;
        bridge.position.y = 0.56 + Math.abs(s) * 0.1;
        bridge.rotation.y = -s * 0.45;
        wobble = 0.03;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        const vib = Math.sin(t * 36) * 0.03 * e;
        left.position.set(lerp(-0.27, -0.5, e) + vib, 0, -0.18 * e);
        right.position.set(lerp(0.27, 0.5, e) - vib, 0, -0.18 * e);
        setSquash(left, lerp(1, 0.72, e));
        setSquash(right, lerp(1, 0.72, e));
        left.rotation.z = 0.28 * e;
        right.rotation.z = -0.28 * e;
        bridge.scale.set(lerp(1, 1.85, e), lerp(1, 0.55, e), lerp(1, 0.55, e));
        glowBoost = 0.95 * e;
        wobble = 0.052 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const k = clamp(s, 0, 1.2);
        const z = lerp(-0.18, 0.58, k);
        const y = Math.sin(clamp(p * 1.15, 0, 1) * Math.PI) * 0.34;
        left.position.set(lerp(-0.48, -0.16, k), y, z);
        right.position.set(lerp(0.48, 0.16, k), y, z);
        setSquash(left, 1.26);
        setSquash(right, 1.26);
        left.rotation.x = 0.36 * k;
        right.rotation.x = 0.36 * k;
        left.rotation.z = -0.18 * k;
        right.rotation.z = 0.18 * k;
        bridge.position.set(0, 0.62 + y, z + 0.08);
        bridge.scale.set(0.55, 1.65, 1.65);
        glowBoost = 1.2 * (1 - p * 0.45);
        wobble = 0.04;
      } else if (phase === 'recover') {
        const k = 1 - easeOut(p);
        const osc = springSettle(p, 15, 4.2);
        left.position.set(-0.27 - 0.16 * osc, 0, 0.46 * k);
        right.position.set(0.27 + 0.16 * osc, 0, 0.46 * k);
        setSquash(left, 1 - 0.14 * osc);
        setSquash(right, 1 + 0.14 * osc);
        left.rotation.x = 0.25 * k;
        right.rotation.x = 0.25 * k;
        bridge.position.z = 0.46 * k;
        bridge.scale.set(1 + 0.35 * Math.abs(osc), 1, 1);
        glowBoost = 0.3 * k;
      } else if (phase === 'death') {
        const split = easeOut(clamp(p / 0.65, 0, 1));
        const arc = Math.sin(clamp(p / 0.55, 0, 1) * Math.PI);
        left.position.set(lerp(-0.27, -1.08, split), arc * 0.42, -0.16 * split);
        right.position.set(lerp(0.27, 1.08, split), arc * 0.36, 0.18 * split);
        left.rotation.z = lerp(0, 1.15, split);
        right.rotation.z = lerp(0, -1.15, split);
        const flat = smoothstep(0.38, 0.85, p);
        left.scale.set(lerp(1, 1.4, flat), lerp(1, 0.22, flat), lerp(1, 1.35, flat));
        right.scale.set(lerp(1, 1.4, flat), lerp(1, 0.22, flat), lerp(1, 1.35, flat));
        const snap = clamp(1 - p * 3.8, 0, 1);
        bridge.scale.set(lerp(2.2, 0.01, 1 - snap), Math.max(0.01, snap), Math.max(0.01, snap));
        wobble = 0.06;
        dissolve = dissolveLate(p, 0.48);
      }

      syncMaterials(materials, dissolve, glowBoost, wobble, 0);
    },
  };
}

const staticGeo = cache(() => {
  const core = new Sculpt()
    .add(forms.cube, {
      color: MIDNIGHT,
      topColor: INDIGO_TOP,
      at: [0, 0, 0],
      scale: [0.64, 0.64, 0.64],
      turn: [0.1, 0.25, 0.08],
    })
    .add(forms.cube, {
      color: LIME,
      at: [0, 0, 0],
      scale: [0.68, 0.14, 0.68],
      turn: [0.1, 0.25, 0.08],
      glow: 0.9,
    })
    .add(forms.cube, {
      color: INK,
      at: [0, 0.04, 0.31],
      scale: [0.54, 0.24, 0.08],
    })
    .add(forms.cube, {
      color: LIME,
      at: [-0.14, 0.04, 0.35],
      scale: [0.18, 0.14, 0.06],
      glow: 1,
    })
    .add(forms.cube, {
      color: LIME,
      at: [0.14, 0.04, 0.35],
      scale: [0.18, 0.14, 0.06],
      glow: 1,
    })
    .add(forms.cube, {
      color: LIME_CORE,
      at: [-0.12, 0.07, 0.38],
      scale: [0.07, 0.06, 0.04],
      glow: 1,
    })
    .add(forms.cube, {
      color: LIME_CORE,
      at: [0.16, 0.07, 0.38],
      scale: [0.07, 0.06, 0.04],
      glow: 1,
    })
    .add(forms.gem, {
      color: DEEP_PLUM,
      topColor: LIME,
      at: [0, -0.58, 0],
      scale: [0.16, 0.22, 0.16],
    })
    .build();

  const upperRing = new Sculpt()
    .add(forms.cube, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [-0.28, 0.08, 0.18],
      scale: 0.26,
      turn: [0.3, 0.5, 0.2],
    })
    .add(forms.cube, {
      color: DEEP_PLUM,
      topColor: LIME,
      at: [0.3, 0.12, 0.12],
      scale: 0.24,
      turn: [-0.4, 0.2, 0.3],
    })
    .add(forms.cube, {
      color: SLATE,
      topColor: INDIGO_TOP,
      at: [0.04, 0.14, -0.32],
      scale: 0.28,
      turn: [0.2, -0.4, 0.5],
    })
    .add(forms.cube, {
      color: LIME,
      at: [-0.14, 0.22, -0.08],
      scale: 0.13,
      turn: [0.5, 0.5, 0],
      glow: 1,
    })
    .build();

  const leftCluster = new Sculpt()
    .add(forms.cube, {
      color: INDIGO,
      topColor: PLUM,
      at: [0, 0.08, 0],
      scale: [0.28, 0.28, 0.28],
      turn: [0.2, -0.3, 0.18],
    })
    .add(forms.cube, {
      color: MIDNIGHT,
      topColor: INDIGO_TOP,
      at: [-0.1, -0.24, -0.08],
      scale: [0.2, 0.2, 0.2],
      turn: [-0.2, 0.4, 0.3],
    })
    .add(forms.cube, {
      color: LIME,
      at: [0.08, -0.1, 0.12],
      scale: 0.11,
      glow: 1,
    })
    .build();

  const rightCluster = new Sculpt()
    .add(forms.cube, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [0, -0.04, 0],
      scale: [0.27, 0.27, 0.27],
      turn: [-0.18, 0.35, -0.22],
    })
    .add(forms.cube, {
      color: INDIGO,
      topColor: SLATE_TOP,
      at: [0.1, 0.26, -0.08],
      scale: [0.21, 0.21, 0.21],
      turn: [0.3, -0.25, 0.15],
    })
    .add(forms.cube, {
      color: LIME,
      at: [-0.08, 0.12, 0.12],
      scale: 0.11,
      glow: 1,
    })
    .build();

  const muzzle = new Sculpt()
    .add(forms.cube, {
      color: MIDNIGHT,
      topColor: INDIGO_TOP,
      at: [0, 0, 0],
      scale: [0.26, 0.26, 0.16],
      turn: [0, 0, Math.PI / 4],
    })
    .add(forms.gem, {
      color: LIME,
      at: [0, 0, 0.08],
      scale: [0.13, 0.13, 0.16],
      glow: 1,
    })
    .build();

  return { core, upperRing, leftCluster, rightCluster, muzzle };
});

function buildStatic(): MonsterBody {
  const geo = staticGeo();
  const mat = makeMat(LIME);
  const materials = [mat];
  const root = new THREE.Group();
  const core = new THREE.Mesh(geo.core, mat);
  const upperRing = new THREE.Mesh(geo.upperRing, mat);
  const leftCluster = new THREE.Mesh(geo.leftCluster, mat);
  const rightCluster = new THREE.Mesh(geo.rightCluster, mat);
  const muzzle = new THREE.Mesh(geo.muzzle, mat);
  root.add(core, upperRing, leftCluster, rightCluster, muzzle);

  return {
    root,
    materials,
    height: 1.6,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t } = pose;
      resetObj(core, 0, 0.92, 0);
      resetObj(upperRing, 0, 1.28, 0);
      resetObj(leftCluster, -0.56, 0.88, 0.04);
      resetObj(rightCluster, 0.56, 0.88, 0.04);
      resetObj(muzzle, 0, 0.88, 0.44);
      let dissolve = 0;
      let glowBoost = 0;
      let glitch = 0;

      const tick = Math.floor(t * 16);
      const jx = Math.sin(tick * 12.7) * 0.045;
      const jy = Math.cos(tick * 19.3) * 0.04;
      const jz = Math.sin(tick * 7.1) * 0.035;

      if (phase === 'spawn') {
        const s = easeOutBack(p);
        const spread = 1 - easeOut(p);
        core.scale.setScalar(Math.max(0.05, s));
        core.position.y = lerp(0.18, 0.92, easeOut(p));
        upperRing.position.set(0, 1.34 + spread * 0.9, 0);
        upperRing.rotation.y = spread * 2.8;
        leftCluster.position.set(-0.56 - spread * 0.85, 0.88 + spread * 0.25, 0.04);
        rightCluster.position.set(0.56 + spread * 0.85, 0.88 - spread * 0.2, 0.04);
        muzzle.scale.setScalar(clamp((p - 0.35) * 1.6, 0.01, 1));
        glitch = 0.42 * spread;
      } else if (phase === 'idle') {
        const bob = Math.sin(t * 3.4) * 0.08;
        core.position.set(jx * 0.4, 0.92 + bob + jy * 0.4, jz * 0.3);
        core.rotation.y = Math.sin(t * 1.9) * 0.14;
        upperRing.position.y = 1.28 + bob * 1.25 - jy * 0.5;
        upperRing.rotation.y = t * 1.35 + jx * 2.2;
        leftCluster.position.set(-0.56 + jx, 0.88 + Math.sin(t * 4.5 + 1) * 0.1 + jy, 0.04 + jz);
        rightCluster.position.set(0.56 - jx, 0.88 + Math.sin(t * 4.5 + 2.8) * 0.1 - jy, 0.04 - jz);
        leftCluster.rotation.set(t * 0.9, t * 1.2, 0);
        rightCluster.rotation.set(-t * 1.1, t * 0.8, 0);
        muzzle.position.set(0, 0.88 + bob, 0.44 + Math.sin(t * 6.8) * 0.04);
        muzzle.rotation.z = t * 2.2;
        glitch = Math.sin(tick * 3.1) > 0.86 ? 0.22 : 0;
      } else if (phase === 'move') {
        const bob = Math.sin(t * 7.5) * 0.07;
        core.position.set(jx * 0.7, 0.88 + bob, 0.06);
        core.rotation.x = 0.24;
        upperRing.position.set(0, 1.32 + bob, -0.14);
        upperRing.rotation.set(0.2, t * 2.6, 0);
        leftCluster.position.set(-0.62 + jx, 0.84 - bob, -0.14);
        rightCluster.position.set(0.62 - jx, 0.84 + bob, -0.14);
        leftCluster.rotation.y = t * 2.5;
        rightCluster.rotation.y = -t * 2.5;
        muzzle.position.set(0, 0.82 + bob, 0.48);
        muzzle.rotation.z = t * 4.5;
        glitch = Math.sin(tick * 5.7) > 0.75 ? 0.26 : 0;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        core.position.set(jx * 1.4, 0.92 + jy * 1.2, -0.24 * e);
        core.scale.setScalar(lerp(1, 0.88, e));
        upperRing.position.set(0, lerp(1.34, 1.18, e), -0.1 * e);
        upperRing.rotation.y = t * 7.5;
        upperRing.scale.setScalar(lerp(1, 0.8, e));
        leftCluster.position.set(lerp(-0.56, -0.36, e) + jx, 0.88 + jy, lerp(0.04, 0.34, e));
        rightCluster.position.set(lerp(0.56, 0.36, e) - jx, 0.88 - jy, lerp(0.04, 0.34, e));
        muzzle.position.set(0, 0.88, lerp(0.44, 0.56, e));
        muzzle.rotation.z = t * 14;
        muzzle.scale.setScalar(lerp(1, 1.42, e));
        glowBoost = 1.25 * e;
        glitch = 0.3 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const k = clamp(s, 0, 1.2);
        core.position.set(jx, 0.92, -0.32 * k);
        core.rotation.x = -0.26 * k;
        muzzle.position.set(0, 0.88, 0.44 + 0.38 * k);
        muzzle.scale.set(1 + 0.5 * (1 - p), 1 + 0.5 * (1 - p), 1.4);
        muzzle.rotation.z = p * TAU * 3;
        leftCluster.position.set(-0.56 - 0.32 * k, 0.92, 0.14 - 0.25 * k);
        rightCluster.position.set(0.56 + 0.32 * k, 0.92, 0.14 - 0.25 * k);
        upperRing.position.set(0, 1.44 + 0.18 * k, -0.18 * k);
        upperRing.scale.setScalar(1 + 0.22 * k);
        glowBoost = 1.3 * (1 - p * 0.5);
        glitch = 0.22 * (1 - p);
      } else if (phase === 'recover') {
        const k = 1 - easeOut(p);
        const osc = springSettle(p, 18, 5);
        core.position.set(jx * 0.5, 0.92, -0.24 * k);
        core.rotation.x = -0.18 * k;
        leftCluster.position.set(-0.56 - 0.22 * osc, 0.88, 0.04);
        rightCluster.position.set(0.56 + 0.22 * osc, 0.88, 0.04);
        muzzle.position.set(0, 0.88, 0.44 + 0.2 * osc);
        glowBoost = 0.35 * k;
        glitch = 0.15 * k;
      } else if (phase === 'death') {
        const burst = easeOut(clamp(p / 0.28, 0, 1));
        const fall = easeIn(clamp((p - 0.18) / 0.45, 0, 1));
        const bounce = p > 0.63 ? Math.abs(Math.sin((p - 0.63) * 18)) * 0.14 * (1 - p) : 0;
        core.position.set(jx * 1.5, lerp(0.92, 0.3, fall) + bounce, -0.12 * fall);
        core.rotation.set(fall * 1.1, fall * 0.7, fall * 0.6);
        upperRing.position.set(0.24 * burst, lerp(1.34, 0.18, fall) + bounce * 0.8, -0.45 * burst);
        upperRing.rotation.set(fall * 1.5, burst * 2.2, fall * 0.8);
        leftCluster.position.set(-0.56 - 0.52 * burst, lerp(0.88, 0.16, fall) + bounce, 0.28 * burst);
        leftCluster.rotation.set(fall * 1.4, 0, fall * 1.2);
        rightCluster.position.set(0.56 + 0.58 * burst, lerp(0.88, 0.16, fall) + bounce, -0.22 * burst);
        rightCluster.rotation.set(-fall * 1.3, 0, -fall * 1.1);
        muzzle.position.set(0, lerp(0.88, 0.14, fall) + bounce, 0.44 + 0.48 * burst);
        muzzle.rotation.set(fall * 1.6, 0, fall * 2.2);
        glitch = 0.65 * (1 - p * 0.4);
        dissolve = dissolveLate(p, 0.46);
      }

      syncMaterials(materials, dissolve, glowBoost, 0, glitch);
    },
  };
}

const mothGeo = cache(() => {
  const body = new Sculpt()
    .add(forms.ball, {
      color: MIDNIGHT,
      topColor: PLUM,
      at: [0, 0, -0.06],
      scale: [0.28, 0.28, 0.44],
      turn: [0.22, 0, 0],
    })
    .add(forms.ball, {
      color: VELVET,
      topColor: PLUM_TOP,
      at: [0, 0.16, 0.14],
      scale: [0.3, 0.24, 0.26],
    })
    .add(forms.ball, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [0, 0.26, 0.3],
      scale: [0.24, 0.22, 0.23],
    });
  addEye(body, -0.12, 0.28, 0.48, 0.1, 0.11, VIOLET, VIOLET_CORE, -0.24, -0.26);
  addEye(body, 0.12, 0.28, 0.48, 0.1, 0.11, VIOLET, VIOLET_CORE, -0.24, 0.26);

  const makeWing = (side: number) =>
    new Sculpt()
      .add(forms.ball, {
        color: DEEP_PLUM,
        topColor: INDIGO_TOP,
        at: [side * 0.56, 0.18, 0.14],
        scale: [0.62, 0.055, 0.38],
        turn: [0.06, -side * 0.18, side * 0.22],
        sway: 0.025,
      })
      .add(forms.ball, {
        color: INDIGO,
        topColor: PLUM_TOP,
        at: [side * 0.4, -0.06, -0.26],
        scale: [0.42, 0.05, 0.3],
        turn: [-0.08, side * 0.24, -side * 0.14],
        sway: 0.03,
      })
      .add(forms.ball, {
        color: VIOLET,
        at: [side * 0.66, 0.23, 0.15],
        scale: [0.2, 0.07, 0.17],
        turn: [0.06, -side * 0.18, side * 0.22],
        glow: 1,
        sway: 0.025,
      })
      .add(forms.ball, {
        color: VIOLET_CORE,
        at: [side * 0.68, 0.25, 0.16],
        scale: [0.09, 0.08, 0.08],
        turn: [0.06, -side * 0.18, side * 0.22],
        glow: 1,
        sway: 0.025,
      })
      .add(forms.ball, {
        color: VIOLET,
        at: [side * 0.42, -0.04, -0.26],
        scale: [0.12, 0.065, 0.11],
        glow: 0.9,
        sway: 0.03,
      })
      .build();

  const antennae = new Sculpt()
    .add(forms.cone, {
      color: PLUM,
      topColor: VIOLET,
      at: [-0.14, 0.18, 0.06],
      scale: [0.08, 0.38, 0.06],
      turn: [0.35, 0, 0.46],
      sway: 0.025,
    })
    .add(forms.cone, {
      color: PLUM,
      topColor: VIOLET,
      at: [0.14, 0.18, 0.06],
      scale: [0.08, 0.38, 0.06],
      turn: [0.35, 0, -0.46],
      sway: 0.025,
    })
    .add(forms.ball, {
      color: VIOLET_CORE,
      at: [-0.24, 0.34, 0.14],
      scale: 0.055,
      glow: 1,
      sway: 0.03,
    })
    .add(forms.ball, {
      color: VIOLET_CORE,
      at: [0.24, 0.34, 0.14],
      scale: 0.055,
      glow: 1,
      sway: 0.03,
    })
    .build();

  const tail = new Sculpt()
    .add(forms.cone, {
      color: MIDNIGHT,
      topColor: PLUM,
      at: [0, -0.06, -0.18],
      scale: [0.14, 0.42, 0.14],
      turn: [-1.25, 0, 0],
      sway: 0.035,
    })
    .add(forms.gem, {
      color: VIOLET,
      at: [0, -0.12, -0.4],
      scale: 0.09,
      glow: 1,
      sway: 0.04,
    })
    .build();

  return {
    body: body.build(),
    leftWing: makeWing(-1),
    rightWing: makeWing(1),
    antennae,
    tail,
  };
});

function buildMoth(): MonsterBody {
  const geo = mothGeo();
  const solidMat = makeMat(VIOLET, false);
  const wingMat = makeMat(VIOLET, true);
  const materials = [solidMat, wingMat];
  const root = new THREE.Group();
  const body = new THREE.Mesh(geo.body, solidMat);
  const leftWing = new THREE.Mesh(geo.leftWing, wingMat);
  const rightWing = new THREE.Mesh(geo.rightWing, wingMat);
  const antennae = new THREE.Mesh(geo.antennae, solidMat);
  const tail = new THREE.Mesh(geo.tail, solidMat);
  body.add(leftWing, rightWing, antennae, tail);
  root.add(body);

  return {
    root,
    materials,
    height: 1.7,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t, speed } = pose;
      resetObj(body, 0, 0.86, 0);
      resetObj(leftWing, -0.14, 0.12, 0.04);
      resetObj(rightWing, 0.14, 0.12, 0.04);
      resetObj(antennae, 0, 0.4, 0.34);
      resetObj(tail, 0, -0.14, -0.34);
      let dissolve = 0;
      let glowBoost = 0;

      if (phase === 'spawn') {
        const u = easeOut(p);
        const s = easeOutBack(p);
        body.position.y = lerp(0.18, 0.86, u);
        body.scale.setScalar(Math.max(0.05, s));
        body.rotation.y = (1 - u) * TAU;
        const fold = 1 - easeOutBack(clamp((p - 0.15) * 1.2, 0, 1));
        leftWing.rotation.z = fold * 1.35;
        rightWing.rotation.z = -fold * 1.35;
      } else if (phase === 'idle') {
        const flap = Math.sin(t * 7.8);
        const lift = -Math.sin(t * 7.8 - 0.65);
        body.position.y = 0.86 + lift * 0.13;
        body.rotation.x = 0.08 + Math.sin(t * 3.9) * 0.06;
        body.rotation.z = Math.sin(t * 2.2) * 0.08;
        leftWing.rotation.z = -0.12 - flap * 0.58;
        rightWing.rotation.z = 0.12 + flap * 0.58;
        leftWing.rotation.y = Math.cos(t * 7.8) * 0.16;
        rightWing.rotation.y = -Math.cos(t * 7.8) * 0.16;
        antennae.rotation.x = -0.15 + lift * 0.25;
        tail.rotation.x = lift * 0.28;
      } else if (phase === 'move') {
        const freq = 10.5 + clamp(speed, 0, 6) * 0.6;
        const flap = Math.sin(t * freq);
        const lift = -Math.sin(t * freq - 0.7);
        body.position.y = 0.98 + lift * 0.16;
        body.rotation.x = 0.34 + lift * 0.1;
        leftWing.rotation.z = -0.15 - flap * 0.72;
        rightWing.rotation.z = 0.15 + flap * 0.72;
        leftWing.rotation.y = -0.22 + Math.cos(t * freq) * 0.18;
        rightWing.rotation.y = 0.22 - Math.cos(t * freq) * 0.18;
        antennae.rotation.x = -0.45 + lift * 0.2;
        tail.rotation.x = -0.25 + lift * 0.3;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        body.position.set(0, lerp(0.94, 1.32, e), -0.28 * e);
        body.rotation.x = -0.42 * e;
        leftWing.rotation.z = lerp(-0.1, -1.18, e) + Math.sin(t * 30) * 0.05 * e;
        rightWing.rotation.z = lerp(0.1, 1.18, e) - Math.sin(t * 30) * 0.05 * e;
        leftWing.rotation.y = -0.25 * e;
        rightWing.rotation.y = 0.25 * e;
        antennae.rotation.x = -0.4 * e;
        glowBoost = 1.1 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const k = clamp(s, 0, 1.2);
        body.position.set(0, lerp(1.28, 0.78, k), lerp(-0.26, 0.64, k));
        body.rotation.x = 0.46 * k;
        leftWing.rotation.z = lerp(-1.12, 0.72, k);
        rightWing.rotation.z = lerp(1.12, -0.72, k);
        leftWing.rotation.y = 0.42 * k;
        rightWing.rotation.y = -0.42 * k;
        antennae.rotation.x = -0.55 * k;
        tail.rotation.x = 0.4 * k;
        glowBoost = 1.2 * (1 - p * 0.45);
      } else if (phase === 'recover') {
        const u = easeOut(p);
        const flap = Math.sin(p * 18) * Math.exp(-3.5 * p);
        body.position.set(0, lerp(0.78, 0.94, u), lerp(0.56, 0, u));
        body.rotation.x = lerp(0.38, 0.06, u);
        leftWing.rotation.z = -0.15 - flap * 0.85;
        rightWing.rotation.z = 0.15 + flap * 0.85;
        glowBoost = 0.35 * (1 - u);
      } else if (phase === 'death') {
        const fall = easeIn(clamp(p / 0.68, 0, 1));
        const bounce = p > 0.68 ? Math.abs(Math.sin((p - 0.68) * 16)) * 0.12 * (1 - p) : 0;
        body.position.y = lerp(0.94, 0.24, fall) + bounce;
        body.rotation.set(lerp(0, 0.6, fall), p * TAU * 1.4, lerp(0, 1.35, fall));
        const fold = easeOut(p);
        leftWing.rotation.z = -0.95 * fold + Math.sin(p * 28) * 0.25 * (1 - fold);
        rightWing.rotation.z = 0.95 * fold - Math.sin(p * 28) * 0.25 * (1 - fold);
        dissolve = dissolveLate(p, 0.48);
      }

      syncMaterials(materials, dissolve, glowBoost, 0, 0);
    },
  };
}

const mufflerGeo = cache(() => {
  const legs = new Sculpt()
    .add(forms.taper, {
      color: STONE,
      topColor: STONE_TOP,
      at: [-0.38, 0.44, 0],
      scale: [0.3, 0.88, 0.34],
    })
    .add(forms.taper, {
      color: STONE,
      topColor: STONE_TOP,
      at: [0.38, 0.44, 0],
      scale: [0.3, 0.88, 0.34],
    })
    .add(forms.cube, {
      color: DEEP_PLUM,
      topColor: PLUM,
      at: [0, 0.52, 0.26],
      scale: [0.46, 0.68, 0.12],
      turn: [-0.08, 0, 0],
      sway: 0.025,
    })
    .add(forms.cube, {
      color: MIDNIGHT,
      topColor: DEEP_PLUM,
      at: [0, 0.52, -0.26],
      scale: [0.5, 0.68, 0.12],
      turn: [0.08, 0, 0],
      sway: 0.025,
    })
    .build();

  const torso = new Sculpt()
    .add(forms.taper, {
      color: STONE,
      topColor: STONE_TOP,
      at: [0, 0.62, 0],
      scale: [0.84, 1.24, 0.72],
      turn: [Math.PI, 0, 0],
    })
    .add(forms.pebble, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [-0.62, 1.08, -0.02],
      scale: [0.52, 0.44, 0.54],
      sway: 0.015,
    })
    .add(forms.pebble, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [0.62, 1.08, -0.02],
      scale: [0.52, 0.44, 0.54],
      sway: 0.015,
    })
    .add(forms.cube, {
      color: VELVET,
      topColor: PLUM,
      at: [0, 0.88, -0.44],
      scale: [1.1, 0.92, 0.2],
      turn: [0.18, 0, 0],
      sway: 0.032,
    })
    .add(forms.gem, {
      color: AMBER,
      at: [0, 0.7, 0.56],
      scale: [0.22, 0.3, 0.12],
      glow: 1,
    })
    .add(forms.cube, {
      color: AMBER,
      at: [0, 0.22, 0.52],
      scale: [0.46, 0.09, 0.08],
      glow: 0.85,
    })
    .build();

  const head = new Sculpt()
    .add(forms.pebble, {
      color: MIDNIGHT,
      topColor: STONE_TOP,
      at: [0, 0.12, 0],
      scale: [0.36, 0.32, 0.36],
    })
    .add(forms.cone, {
      color: DEEP_PLUM,
      topColor: PLUM_TOP,
      at: [0, 0.32, -0.05],
      scale: [0.44, 0.32, 0.46],
      turn: [-0.22, 0, 0],
    })
    .add(forms.ring, {
      color: VELVET,
      topColor: PLUM,
      at: [0, -0.06, 0.02],
      scale: [0.44, 0.44, 0.65],
      turn: [Math.PI / 2, 0, 0],
    });
  addEye(head, -0.15, 0.12, 0.32, 0.1, 0.09, AMBER, AMBER_CORE, -0.2, -0.16);
  addEye(head, 0.15, 0.12, 0.32, 0.1, 0.09, AMBER, AMBER_CORE, -0.2, 0.16);

  const makeArm = (side: number) =>
    new Sculpt()
      .add(forms.taper, {
        color: DEEP_PLUM,
        topColor: PLUM,
        at: [side * 0.06, -0.34, 0],
        scale: [0.24, 0.68, 0.24],
      })
      .add(forms.cube, {
        color: STONE,
        topColor: STONE_TOP,
        at: [side * 0.1, -1.16, 0.08],
        scale: [0.54, 0.66, 0.58],
        turn: [0.06, 0, side * 0.08],
      })
      .add(forms.pebble, {
        color: MIDNIGHT,
        topColor: STONE_TOP,
        at: [side * 0.12, -1.44, 0.18],
        scale: [0.34, 0.24, 0.32],
      })
      .add(forms.cube, {
        color: AMBER,
        at: [side * 0.1, -1.04, 0.08],
        scale: [0.58, 0.12, 0.62],
        glow: 1,
      })
      .add(forms.cube, {
        color: AMBER,
        at: [side * 0.12, -1.32, 0.38],
        scale: [0.38, 0.14, 0.08],
        glow: 0.9,
      })
      .build();

  return {
    legs,
    torso,
    head: head.build(),
    leftArm: makeArm(-1),
    rightArm: makeArm(1),
  };
});

function buildMuffler(): MonsterBody {
  const geo = mufflerGeo();
  const mat = makeMat(AMBER);
  const materials = [mat];
  const root = new THREE.Group();
  const legs = new THREE.Mesh(geo.legs, mat);
  const torso = new THREE.Mesh(geo.torso, mat);
  const head = new THREE.Mesh(geo.head, mat);
  const leftArm = new THREE.Mesh(geo.leftArm, mat);
  const rightArm = new THREE.Mesh(geo.rightArm, mat);
  torso.add(head, leftArm, rightArm);
  root.add(legs, torso);

  return {
    root,
    materials,
    height: 2.4,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t, speed } = pose;
      resetObj(legs, 0, 0, 0);
      resetObj(torso, 0, 0.86, 0);
      resetObj(head, 0, 1.08, 0.22);
      resetObj(leftArm, -0.96, 1.0, 0.04);
      resetObj(rightArm, 0.96, 1.0, 0.04);
      let dissolve = 0;
      let glowBoost = 0;

      if (phase === 'spawn') {
        const rise = easeOut(clamp(p / 0.78, 0, 1));
        const settle = springSettle(clamp((p - 0.72) / 0.28, 0, 1), 12, 5);
        legs.scale.set(1, Math.max(0.05, rise), 1);
        torso.position.y = lerp(-0.8, 0.86, rise) - Math.max(0, settle) * 0.1;
        torso.rotation.x = lerp(0.45, 0, rise);
        leftArm.rotation.x = lerp(-0.6, 0, rise);
        rightArm.rotation.x = lerp(-0.6, 0, rise);
      } else if (phase === 'idle') {
        const b = Math.sin(t * 2.4);
        torso.position.y = 0.86 + b * 0.06;
        torso.rotation.x = 0.08 + b * 0.04;
        head.rotation.x = -0.05 + Math.sin(t * 2.4 - 0.6) * 0.06;
        leftArm.rotation.set(-0.08 + b * 0.08, 0, -0.1 - b * 0.04);
        rightArm.rotation.set(-0.08 + b * 0.08, 0, 0.1 + b * 0.04);
      } else if (phase === 'move') {
        const freq = 3.8 + clamp(speed, 0, 5) * 0.3;
        const s = Math.sin(t * freq);
        const stomp = Math.abs(s);
        legs.rotation.z = s * 0.1;
        torso.position.y = 0.86 - (1 - stomp) * 0.1;
        torso.rotation.set(0.18, s * 0.14, -s * 0.1);
        leftArm.rotation.set(-s * 0.62, 0, -0.14);
        rightArm.rotation.set(s * 0.62, 0, 0.14);
        head.rotation.y = -s * 0.14;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        const tremor = Math.sin(t * 32) * 0.04 * e;
        setSquash(legs, lerp(1, 0.86, e));
        torso.position.set(0, lerp(0.86, 1.04, e), -0.22 * e);
        torso.rotation.x = -0.34 * e;
        leftArm.rotation.set(lerp(0, -2.68, e) + tremor, 0, -0.24 * e);
        rightArm.rotation.set(lerp(0, -2.68, e) - tremor, 0, 0.24 * e);
        head.rotation.x = -0.22 * e;
        glowBoost = 1.15 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const k = clamp(s, 0, 1.15);
        const impact = p > 0.24 ? Math.exp(-8 * (p - 0.24)) * Math.sin((p - 0.24) * 34) : 0;
        setSquash(legs, 0.78 + Math.abs(impact) * 0.14);
        torso.position.set(0, lerp(1.02, 0.66, k) + impact * 0.08, lerp(-0.2, 0.42, k));
        torso.rotation.x = lerp(-0.32, 0.56, k);
        leftArm.rotation.set(lerp(-2.6, -0.36, k), 0, -0.14 + Math.abs(impact) * 0.12);
        rightArm.rotation.set(lerp(-2.6, -0.36, k), 0, 0.14 - Math.abs(impact) * 0.12);
        head.rotation.x = 0.24 * k;
        glowBoost = 1.3 * (1 - p * 0.45);
      } else if (phase === 'recover') {
        const u = easeInOut(p);
        torso.position.set(0, lerp(0.68, 0.86, u), lerp(0.38, 0, u));
        torso.rotation.x = lerp(0.52, 0.06, u);
        setSquash(legs, lerp(0.82, 1, u));
        leftArm.rotation.set(lerp(-0.36, -0.06, u), 0, -0.12);
        rightArm.rotation.set(lerp(-0.36, -0.06, u), 0, 0.12);
        glowBoost = 0.35 * (1 - u);
      } else if (phase === 'death') {
        const kneel = easeOut(clamp(p / 0.32, 0, 1));
        const topple = easeIn(clamp((p - 0.22) / 0.44, 0, 1));
        const bounce = p > 0.66 ? Math.abs(Math.sin((p - 0.66) * 14)) * 0.1 * (1 - p) : 0;
        legs.scale.set(1 + 0.18 * kneel, lerp(1, 0.45, kneel), 1 + 0.18 * kneel);
        torso.position.set(0, lerp(0.86, 0.42, kneel) + bounce, 0.35 * topple);
        torso.rotation.x = lerp(0, 1.44, topple) - bounce * 0.6;
        leftArm.rotation.set(-0.8 * topple, 0, -0.65 * topple);
        rightArm.rotation.set(-0.8 * topple, 0, 0.65 * topple);
        head.rotation.x = 0.35 * topple;
        dissolve = dissolveLate(p, 0.5);
      }

      syncMaterials(materials, dissolve, glowBoost, 0, 0);
    },
  };
}

const wardenGeo = cache(() => {
  const legs = new Sculpt()
    .add(forms.taper, {
      color: MIDNIGHT,
      topColor: SLATE_TOP,
      at: [-0.62, 0.74, 0],
      scale: [0.46, 1.48, 0.54],
    })
    .add(forms.taper, {
      color: MIDNIGHT,
      topColor: SLATE_TOP,
      at: [0.62, 0.74, 0],
      scale: [0.46, 1.48, 0.54],
    })
    .add(forms.cube, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [-0.62, 0.82, 0.34],
      scale: [0.44, 0.38, 0.26],
      turn: [0.16, 0, 0],
    })
    .add(forms.cube, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [0.62, 0.82, 0.34],
      scale: [0.44, 0.38, 0.26],
      turn: [0.16, 0, 0],
    })
    .add(forms.cube, {
      color: DEEP_PLUM,
      topColor: PLUM,
      at: [0, 1.12, 0.36],
      scale: [0.74, 0.72, 0.22],
      sway: 0.02,
    })
    .add(forms.gem, {
      color: CRIMSON,
      at: [0, 1.32, 0.52],
      scale: [0.18, 0.22, 0.12],
      glow: 1,
    })
    .build();

  const torso = new Sculpt()
    .add(forms.taper, {
      color: MIDNIGHT,
      topColor: INDIGO_TOP,
      at: [0, 1.0, 0],
      scale: [1.38, 1.98, 1.12],
      turn: [Math.PI, 0, 0],
    })
    .add(forms.pebble, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [-1.22, 1.66, 0],
      scale: [0.74, 0.64, 0.78],
    })
    .add(forms.pebble, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [1.22, 1.66, 0],
      scale: [0.74, 0.64, 0.78],
    })
    .add(forms.crystal, {
      color: DEEP_PLUM,
      topColor: CRIMSON,
      at: [-1.42, 1.98, -0.06],
      scale: [0.24, 0.36, 0.24],
      turn: [0, 0, 0.42],
      glow: 0.55,
    })
    .add(forms.crystal, {
      color: DEEP_PLUM,
      topColor: CRIMSON,
      at: [1.42, 1.98, -0.06],
      scale: [0.24, 0.36, 0.24],
      turn: [0, 0, -0.42],
      glow: 0.55,
    })
    .add(forms.gem, {
      color: CRIMSON,
      at: [0, 1.16, 0.88],
      scale: [0.42, 0.52, 0.2],
      glow: 1,
    })
    .add(forms.gem, {
      color: CRIMSON_CORE,
      at: [0, 1.18, 0.98],
      scale: [0.18, 0.24, 0.14],
      glow: 1,
    })
    .build();

  const head = new Sculpt()
    .add(forms.taper, {
      color: INK,
      topColor: SLATE_TOP,
      at: [0, 0.26, 0],
      scale: [0.54, 0.62, 0.58],
    })
    .add(forms.cube, {
      color: INDIGO,
      topColor: PLUM_TOP,
      at: [0, 0.46, 0.12],
      scale: [0.68, 0.18, 0.52],
      turn: [0.18, 0, 0],
    });
  addEye(head, -0.22, 0.28, 0.46, 0.15, 0.11, CRIMSON, CRIMSON_CORE, -0.22, -0.2);
  addEye(head, 0.22, 0.28, 0.46, 0.15, 0.11, CRIMSON, CRIMSON_CORE, -0.22, 0.2);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const h = i % 2 === 0 ? 0.34 : 0.24;
    head.add(forms.crystal, {
      color: CRIMSON,
      topColor: CRIMSON_CORE,
      at: [Math.cos(a) * 0.42, 0.46, Math.sin(a) * 0.42],
      scale: [0.16, h, 0.16],
      turn: [Math.sin(a) * 0.36, 0, -Math.cos(a) * 0.36],
      glow: 0.95,
    });
  }

  const crownShards = new Sculpt();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    crownShards.add(forms.shard, {
      color: CRIMSON,
      topColor: CRIMSON_CORE,
      at: [Math.cos(a) * 0.78, (i % 2) * 0.18, Math.sin(a) * 0.78],
      scale: [0.18, 0.28, 0.18],
      turn: [a, i * 0.8, 0.4],
      glow: 1,
    });
  }

  const makeArm = (side: number) =>
    new Sculpt()
      .add(forms.taper, {
        color: SLATE,
        topColor: INDIGO_TOP,
        at: [side * 0.1, -0.58, 0],
        scale: [0.38, 1.12, 0.4],
      })
      .add(forms.cube, {
        color: MIDNIGHT,
        topColor: PLUM_TOP,
        at: [side * 0.16, -1.7, 0.12],
        scale: [0.84, 1.14, 0.9],
        turn: [0.06, 0, side * 0.08],
      })
      .add(forms.crystal, {
        color: CRIMSON,
        topColor: CRIMSON_CORE,
        at: [side * 0.48, -1.52, 0.12],
        scale: [0.18, 0.28, 0.18],
        turn: [0, 0, -side * 1.1],
        glow: 1,
      })
      .add(forms.cube, {
        color: CRIMSON,
        at: [side * 0.16, -2.06, 0.52],
        scale: [0.62, 0.22, 0.16],
        glow: 1,
      })
      .build();

  return {
    legs,
    torso,
    head: head.build(),
    crownShards: crownShards.build(),
    leftArm: makeArm(-1),
    rightArm: makeArm(1),
  };
});

function buildWarden(): MonsterBody {
  const geo = wardenGeo();
  const mat = makeMat(CRIMSON);
  const materials = [mat];
  const root = new THREE.Group();
  const legs = new THREE.Mesh(geo.legs, mat);
  const torso = new THREE.Mesh(geo.torso, mat);
  const head = new THREE.Mesh(geo.head, mat);
  const crownShards = new THREE.Mesh(geo.crownShards, mat);
  const leftArm = new THREE.Mesh(geo.leftArm, mat);
  const rightArm = new THREE.Mesh(geo.rightArm, mat);
  torso.add(head, crownShards, leftArm, rightArm);
  root.add(legs, torso);

  return {
    root,
    materials,
    height: 4.2,
    animate(pose: MonsterPose) {
      const { phase, progress: p, time: t, speed } = pose;
      resetObj(legs, 0, 0, 0);
      resetObj(torso, 0, 1.42, 0);
      resetObj(head, 0, 1.76, 0.24);
      resetObj(crownShards, 0, 2.38, 0.14);
      resetObj(leftArm, -1.46, 1.6, 0.04);
      resetObj(rightArm, 1.46, 1.6, 0.04);
      let dissolve = 0;
      let glowBoost = 0;

      if (phase === 'spawn') {
        const drop = easeIn(clamp(p / 0.34, 0, 1));
        const rise = easeOut(clamp((p - 0.34) / 0.66, 0, 1));
        if (p < 0.34) {
          legs.position.y = lerp(2.2, 0, drop);
          torso.position.y = lerp(3.1, 1.0, drop);
          torso.rotation.x = 0.55;
          leftArm.rotation.x = -0.7;
          rightArm.rotation.x = -0.7;
          crownShards.scale.setScalar(0.05);
        } else {
          setSquash(legs, lerp(0.68, 1, rise));
          torso.position.y = lerp(1.0, 1.42, rise);
          torso.rotation.x = lerp(0.55, 0, rise);
          leftArm.rotation.x = lerp(-0.7, 0, rise);
          rightArm.rotation.x = lerp(-0.7, 0, rise);
          crownShards.scale.setScalar(easeOutBack(rise));
          crownShards.rotation.y = (1 - rise) * TAU;
        }
        glowBoost = 0.9 * (1 - p);
      } else if (phase === 'idle') {
        const b = Math.sin(t * 2.0);
        torso.position.y = 1.42 + b * 0.09;
        torso.rotation.x = 0.06 + b * 0.03;
        leftArm.rotation.set(-0.08 + b * 0.06, 0, -0.1 - b * 0.04);
        rightArm.rotation.set(-0.08 + b * 0.06, 0, 0.1 + b * 0.04);
        crownShards.rotation.y = t * 1.1;
        crownShards.position.y = 2.38 + Math.sin(t * 3.2) * 0.1;
      } else if (phase === 'move') {
        const freq = 3.2 + clamp(speed, 0, 5) * 0.25;
        const s = Math.sin(t * freq);
        const stomp = Math.abs(s);
        legs.rotation.z = s * 0.08;
        torso.position.y = 1.42 - (1 - stomp) * 0.16;
        torso.rotation.set(0.16, s * 0.14, -s * 0.08);
        leftArm.rotation.set(-s * 0.56, 0, -0.14);
        rightArm.rotation.set(s * 0.56, 0, 0.14);
        crownShards.rotation.y = t * 1.8;
        crownShards.position.y = 2.38 + stomp * 0.14;
      } else if (phase === 'windup') {
        const e = easeOut(p);
        const vib = Math.sin(t * 30) * 0.04 * e;
        setSquash(legs, lerp(1, 0.85, e));
        torso.position.set(0, lerp(1.42, 1.72, e), -0.34 * e);
        torso.rotation.x = -0.36 * e;
        leftArm.rotation.set(lerp(0, -2.75, e) + vib, 0, -0.26 * e);
        rightArm.rotation.set(lerp(0, -2.75, e) - vib, 0, 0.26 * e);
        head.rotation.x = -0.22 * e;
        crownShards.rotation.y = t * 7.2;
        crownShards.scale.setScalar(lerp(1, 1.42, e));
        glowBoost = 1.3 * e;
      } else if (phase === 'strike') {
        const s = strikeCurve(p);
        const k = clamp(s, 0, 1.15);
        const tremor = p > 0.25 ? Math.exp(-7 * (p - 0.25)) * Math.sin((p - 0.25) * 32) : 0;
        setSquash(legs, 0.76 + Math.abs(tremor) * 0.14);
        torso.position.set(0, lerp(1.7, 1.04, k) + tremor * 0.14, lerp(-0.32, 0.68, k));
        torso.rotation.x = lerp(-0.34, 0.6, k);
        leftArm.rotation.set(lerp(-2.7, -0.28, k), 0, -0.14);
        rightArm.rotation.set(lerp(-2.7, -0.28, k), 0, 0.14);
        crownShards.rotation.y = p * TAU * 3;
        crownShards.scale.setScalar(1.55 - p * 0.3);
        glowBoost = 1.45 * (1 - p * 0.45);
      } else if (phase === 'recover') {
        const u = easeInOut(p);
        setSquash(legs, lerp(0.8, 1, u));
        torso.position.set(0, lerp(1.08, 1.42, u), lerp(0.6, 0, u));
        torso.rotation.x = lerp(0.56, 0.05, u);
        leftArm.rotation.set(lerp(-0.28, -0.06, u), 0, -0.12);
        rightArm.rotation.set(lerp(-0.28, -0.06, u), 0, 0.12);
        crownShards.rotation.y = t * 1.6;
        crownShards.scale.setScalar(lerp(1.25, 1, u));
        glowBoost = 0.4 * (1 - u);
      } else if (phase === 'death') {
        const kneel = easeOut(clamp(p / 0.32, 0, 1));
        const crash = easeIn(clamp((p - 0.28) / 0.42, 0, 1));
        const bounce = p > 0.7 ? Math.abs(Math.sin((p - 0.7) * 14)) * 0.14 * (1 - p) : 0;
        legs.scale.set(1 + 0.18 * kneel, lerp(1, 0.42, kneel), 1 + 0.18 * kneel);
        torso.position.set(0, lerp(1.42, 0.68, kneel) + bounce, 0.55 * crash);
        torso.rotation.x = lerp(0, 1.44, crash) - bounce * 0.5;
        leftArm.rotation.set(-0.75 * crash, 0, -0.72 * crash);
        rightArm.rotation.set(-0.75 * crash, 0, 0.72 * crash);
        head.rotation.x = 0.38 * crash;
        crownShards.position.y = lerp(2.58, 0.2, easeIn(clamp(p / 0.6, 0, 1)));
        crownShards.scale.setScalar(lerp(1, 2.2, easeOut(p)));
        crownShards.rotation.y = p * TAU * 1.6;
        dissolve = dissolveLate(p, 0.52);
      }

      syncMaterials(materials, dissolve, glowBoost, 0, 0);
    },
  };
}

export const monsterBuilders: Partial<Record<MonsterId, MonsterBuilder>> = {
  hushling: buildHushling,
  echo: buildEcho,
  static: buildStatic,
  moth: buildMoth,
  muffler: buildMuffler,
  warden: buildWarden,
};
