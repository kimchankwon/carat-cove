import * as THREE from 'three';
import type { Season, Weather } from './clock.ts';
import { clamp, damp, lerp, rgb } from './math.ts';
import { LIGHTS, heldOutline, outlineMaterial, propMaterial, shared } from './shading.ts';

export type Quality = 'high' | 'medium' | 'low';

const HOURS: { at: number; lit: number; shade: number; sky: number; night: number }[] = [
  { at: 0, lit: 0x7c8cdc, shade: 0x414a98, sky: 0x2b367c, night: 1 },
  { at: 4.8, lit: 0x8190da, shade: 0x464e98, sky: 0x3d478c, night: 1 },
  { at: 6.2, lit: 0xffd3c0, shade: 0x9a86b8, sky: 0xffc9c4, night: 0.35 },
  { at: 8, lit: 0xfff6e2, shade: 0xa2aae0, sky: 0xbfe3f7, night: 0 },
  { at: 12, lit: 0xfffdf4, shade: 0xa6b0e4, sky: 0xb4def8, night: 0 },
  { at: 16, lit: 0xfff4dc, shade: 0xa3a6dc, sky: 0xbadcf4, night: 0 },
  { at: 17, lit: 0xffe2b0, shade: 0x9f8ecb, sky: 0xe9d5cf, night: 0.05 },
  { at: 18.2, lit: 0xffd19a, shade: 0xa37fb8, sky: 0xffbd9c, night: 0.3 },
  { at: 19.6, lit: 0xc79ad0, shade: 0x65559c, sky: 0x9a7dc0, night: 0.8 },
  { at: 21, lit: 0x8795e2, shade: 0x4851a0, sky: 0x353f88, night: 1 },
  { at: 24, lit: 0x7c8cdc, shade: 0x414a98, sky: 0x2b367c, night: 1 },
];
const LEAVES: Record<Season, [number, number]> = { spring: [0xf49ab4, 0xffd6e2], summer: [0x4fa65a, 0xa6dc70], autumn: [0xd9713c, 0xffc25a], winter: [0x5c9a86, 0xa9d6c0] };
export const GRASS: Record<Season, [number, number]> = { spring: [0x7fc96b, 0xa9e07f], summer: [0x6dbf62, 0x98d870], autumn: [0xb0b658, 0xd8cc72], winter: [0xa9cdb4, 0xcfe6d2] };

const mixTo = (target: THREE.Vector3, a: number, b: number, t: number) => {
  const from = rgb(a);
  const to = rgb(b);
  target.set(lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t));
};

export interface Lamp { x: number; y: number; z: number; reach: number; color: number; glow?: number }

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 2, 120);
  readonly focus = new THREE.Vector3();
  quality: Quality = 'high';
  automatic = true;
  indoors = false;
  dreaming: number | null = null;
  showing = false;
  view: { pitch: number; distance: number; half: number; lift: number } | null = null;
  pitch = 0.63;
  distance = 24;
  halfWidth = 20;
  calls = 0;
  triangles = 0;
  private samples: number[] = [];
  private trial: { from: Quality; before: number } | null = null;
  private display = 0;
  private calm = 0;
  private patience = 24;
  private ray = new THREE.Raycaster();

  constructor(canvas: HTMLCanvasElement) {
    THREE.ColorManagement.enabled = false;
    const options = { antialias: true, stencil: true, powerPreference: 'high-performance' } as const;
    const context = canvas.getContext('webgl2', { ...options, alpha: false }) ?? undefined;
    this.renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
    shared.uGrain.value = context && context.getParameter(context.SAMPLES) >= 4 ? 0 : 1;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.info.autoReset = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(quality: Quality | 'auto') {
    this.automatic = quality === 'auto';
    this.quality = quality === 'auto' ? 'high' : quality;
    this.samples = [];
    this.trial = null;
    this.calm = 0;
    this.resize();
  }

  resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const most = { high: 4.2e6, medium: 2.2e6, low: 1.1e6 }[this.quality];
    const cap = { high: 2, medium: 1.5, low: 1 }[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(most / (width * height))));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const line = Math.max(1.5, height * 0.0021);
    shared.uReach.value.set((line * 2) / width, (line * 2) / height);
    outlineMaterial.visible = heldOutline.visible = this.quality !== 'low';
  }

  setTime(hour: number, season: Season, weather: Weather) {
    const next = HOURS.findIndex((frame) => frame.at > hour);
    const b = HOURS[Math.max(1, next)];
    const a = HOURS[Math.max(1, next) - 1];
    const t = clamp((hour - a.at) / (b.at - a.at), 0, 1);
    mixTo(shared.uLit.value, a.lit, b.lit, t);
    mixTo(shared.uShade.value, a.shade, b.shade, t);
    mixTo(shared.uFog.value, a.sky, b.sky, t);
    shared.uNight.value = lerp(a.night, b.night, t);
    const arc = clamp((hour - 6) / 12.5, 0.06, 0.94);
    const daylight = 1 - shared.uNight.value;
    shared.uSun.value.set(lerp(-0.35, Math.cos(arc * Math.PI) * 0.9, daylight), lerp(0.85, 0.46 + Math.sin(arc * Math.PI) * 0.42, daylight), 0.42).normalize();
    shared.uShadowPower.value = weather === 'clear' ? lerp(0.27, 0.2, shared.uNight.value) : 0.12;
    shared.uCloud.value = weather === 'clear' && !this.indoors ? daylight : 0;
    if (weather !== 'clear') for (const value of [shared.uLit.value, shared.uFog.value]) value.lerp(new THREE.Vector3(0.62, 0.68, 0.8), 0.35 * daylight);
    const [low, high] = LEAVES[season];
    shared.uLeaf.value.set(...rgb(low));
    shared.uLeafTop.value.set(...rgb(high));
    shared.uSnow.value = season === 'winter' ? 1 : 0;
    if (this.indoors) {
      const dark = shared.uNight.value;
      shared.uLit.value.set(lerp(1, 0.66, dark), lerp(0.97, 0.58, dark), lerp(0.92, 0.7, dark));
      shared.uShade.value.set(lerp(0.7, 0.46, dark), lerp(0.64, 0.39, dark), lerp(0.8, 0.6, dark));
      shared.uFog.value.set(0.2, 0.15, 0.27);
      shared.uSnow.value = 0;
      shared.uNight.value = lerp(0.2, 0.8, dark);
      shared.uSun.value.set(-0.3, 0.8, 0.5).normalize();
    }
    if (this.dreaming !== null) {
      shared.uFog.value.set(...rgb(this.dreaming));
      shared.uLit.value.set(1, 0.97, 0.92);
      shared.uShade.value.set(0.76, 0.7, 0.9);
      shared.uNight.value = 0.15;
    }
    shared.uRoll.value = this.indoors ? 0 : 0.0042;
    this.renderer.setClearColor(new THREE.Color(shared.uFog.value.x, shared.uFog.value.y, shared.uFog.value.z));
  }

  setLamps(lamps: Lamp[]) {
    const { x, z } = this.focus;
    lamps.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    for (let i = 0; i < LIGHTS; i++) {
      const lamp = lamps[i];
      if (lamp) {
        shared.uLightPos.value[i].set(lamp.x, lamp.y, lamp.z, lamp.reach);
        shared.uLightCol.value[i].set(...rgb(lamp.color)).multiplyScalar(lamp.glow ?? 1.4);
      } else shared.uLightPos.value[i].w = 0;
    }
  }

  get depth() {
    return (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.distance * (this.camera.aspect < 1 ? 1.22 : 1)) / Math.sin(this.pitch);
  }

  follow(x: number, z: number, dt: number, decorating: boolean, close = false) {
    const { view } = this;
    const rate = dt > 0 ? (close ? 5 : 7) : 1e9;
    const step = dt > 0 ? dt : 1;
    this.focus.x = damp(this.focus.x, x, rate, step);
    this.focus.z = damp(this.focus.z, z, rate, step);
    this.pitch = damp(this.pitch, view ? view.pitch : decorating ? 0.95 : this.showing ? 0.56 : this.indoors ? 0.78 : 0.63, 6, step);
    this.distance = damp(this.distance, view ? Math.max(view.distance, view.half / (Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect * (this.camera.aspect < 1 ? 1.22 : 1))) : this.showing ? 27 : this.dreaming !== null && this.camera.aspect > 1.2 ? 16.5 : this.indoors ? 20 : decorating ? 29 : close ? 19 : 25, close ? 4 : 6, step);
    const reach = this.distance * (this.camera.aspect < 1 ? 1.22 : 1);
    this.halfWidth = Math.tan((this.camera.fov * Math.PI) / 360) * reach * this.camera.aspect * 1.75 + 4;
    const lift = view?.lift ?? 0.8;
    this.camera.position.set(this.focus.x, Math.sin(this.pitch) * reach + lift, this.focus.z + Math.cos(this.pitch) * reach);
    this.camera.lookAt(this.focus.x, lift, this.focus.z);
    shared.uFocus.value.copy(this.focus);
  }

  groundAt(clientX: number, clientY: number) {
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2), this.camera);
    const { origin, direction } = this.ray.ray;
    let level = 0;
    let x = 0;
    let z = 0;
    for (let i = 0; i < 8; i++) {
      const t = (level - origin.y) / direction.y;
      x = origin.x + direction.x * t;
      z = origin.z + direction.z * t;
      level = -((z - this.focus.z) ** 2) * shared.uRoll.value;
    }
    return { x, z };
  }

  toScreen(x: number, y: number, z: number, out: { x: number; y: number }) {
    const away = z - this.focus.z;
    projected.set(x, y - away * away * shared.uRoll.value, z).project(this.camera);
    out.x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    out.y = (0.5 - projected.y * 0.5) * window.innerHeight;
    return out;
  }

  render() {
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
    this.calls = this.renderer.info.render.calls;
    this.triangles = this.renderer.info.render.triangles;
  }

  adapt(gap: number) {
    if (!this.automatic || document.hidden || gap > 250) { this.samples = []; return; }
    this.samples.push(gap);
    if (this.samples.length < 150) return;
    const sorted = this.samples.sort((a, b) => a - b);
    const usual = sorted[75];
    const late = sorted.filter((one) => one > usual * 1.6 && one > 11).length;
    const strain = usual + late * 0.12;
    this.samples = [];
    if (this.trial) {
      const { from, before } = this.trial;
      this.trial = null;
      if (strain > before * 0.85) {
        this.display = strain;
        this.change(from);
      }
      return;
    }
    const struggling = late > 12 || usual > 18;
    if (struggling && strain > this.display * 1.25 && this.quality !== 'low') {
      this.trial = { from: this.quality, before: strain };
      this.calm = 0;
      this.patience = Math.min(400, this.patience * 2);
      this.change(this.quality === 'high' ? 'medium' : 'low');
    } else if (this.quality !== 'high' && ++this.calm > this.patience) {
      this.calm = 0;
      this.change(this.quality === 'low' ? 'medium' : 'high');
    }
  }

  private change(quality: Quality) {
    this.quality = quality;
    this.resize();
  }
}

const projected = new THREE.Vector3();

export class Thumbnails {
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  private cache = new Map<string, string>();

  constructor(private renderer: THREE.WebGLRenderer, private geometryOf: (model: string) => THREE.BufferGeometry, private size = 128) {
    this.target = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
  }

  get(model: string, color = 0xffffff) {
    const key = `${model}:${color}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const geometry = this.geometryOf(model);
    const box = geometry.boundingBox!;
    const mesh = new THREE.InstancedMesh(geometry, propMaterial, 1);
    mesh.setMatrixAt(0, new THREE.Matrix4());
    mesh.setColorAt(0, new THREE.Color(...rgb(color)));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const middle = box.getCenter(new THREE.Vector3());
    const extent = box.getSize(new THREE.Vector3());
    const half = Math.max(extent.y * 0.9 + extent.z * 0.35, Math.hypot(extent.x, extent.z) * 0.92) * 0.56;
    Object.assign(this.camera, { left: -half, right: half, top: half, bottom: -half });
    this.camera.position.set(middle.x + 7, middle.y + 8, middle.z + 15);
    this.camera.lookAt(middle);
    this.camera.updateProjectionMatrix();
    const kept = { lit: shared.uLit.value.clone(), shade: shared.uShade.value.clone(), sun: shared.uSun.value.clone(), snow: shared.uSnow.value, roll: shared.uRoll.value, night: shared.uNight.value, cloud: shared.uCloud.value, fog: shared.uFogRange.value.clone(), clear: this.renderer.getClearColor(new THREE.Color()), alpha: this.renderer.getClearAlpha() };
    shared.uLit.value.set(1, 1, 1);
    shared.uShade.value.set(0.7, 0.68, 0.86);
    shared.uSun.value.set(-0.4, 0.75, 0.55).normalize();
    shared.uSnow.value = shared.uRoll.value = shared.uNight.value = 0;
    shared.uFogRange.value.set(900, 901);
    shared.uCloud.value = 0;
    this.renderer.setRenderTarget(this.target);
    this.renderer.setClearColor(0, 0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    const { size } = this;
    const pixels = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(this.target, 0, 0, size, size, pixels);
    this.renderer.setRenderTarget(null);
    this.renderer.setClearColor(kept.clear, kept.alpha);
    shared.uLit.value.copy(kept.lit);
    shared.uShade.value.copy(kept.shade);
    shared.uSun.value.copy(kept.sun);
    shared.uSnow.value = kept.snow;
    shared.uRoll.value = kept.roll;
    shared.uNight.value = kept.night;
    shared.uFogRange.value.copy(kept.fog);
    shared.uCloud.value = kept.cloud;
    this.scene.remove(mesh);
    mesh.dispose();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(size, size);
    for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    context.putImageData(image, 0, 0);
    const url = canvas.toDataURL();
    this.cache.set(key, url);
    return url;
  }
}
