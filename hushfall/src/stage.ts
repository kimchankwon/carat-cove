import { sizeOutline } from './outline';
import { shared } from './shading';
import * as THREE from 'three';
import { clamp, damp, rand } from './math';

export type Quality = 'high' | 'medium' | 'low';

const screenVertex = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const downFragment = `
uniform sampler2D uSource; uniform vec2 uTexel; uniform float uThreshold; varying vec2 vUv;
void main(){
  vec3 c = texture2D(uSource, vUv).rgb * 4.0;
  c += texture2D(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c += texture2D(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c /= 8.0;
  float peak = max(c.r, max(c.g, c.b));
  c *= uThreshold > 0.0 ? smoothstep(uThreshold, uThreshold + 0.6, peak) : 1.0;
  gl_FragColor = vec4(min(c, vec3(6.0)), 1.0);
}`;

const upFragment = `
uniform sampler2D uSource; uniform sampler2D uBase; uniform vec2 uTexel; varying vec2 vUv;
void main(){
  vec3 c = vec3(0.0);
  c += texture2D(uSource, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0;
  c += texture2D(uSource, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0;
  c += texture2D(uSource, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
  c += texture2D(uSource, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0;
  c += texture2D(uSource, vUv + uTexel).rgb + texture2D(uSource, vUv - uTexel).rgb;
  c += texture2D(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture2D(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  gl_FragColor = vec4(texture2D(uBase, vUv).rgb + c / 12.0 * 0.85, 1.0);
}`;

const finalFragment = `
uniform sampler2D uSource; uniform sampler2D uBloom; uniform float uBloomPower; uniform float uSplit; uniform float uHurt;
uniform float uDrain; uniform vec4 uWarp; uniform float uAspect; uniform vec3 uTone; uniform float uGloom; varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec2 away = (uv - uWarp.xy) * vec2(uAspect, 1.0);
  float ring = length(away) - uWarp.z;
  uv -= normalize(away + 0.0001) * exp(-ring * ring * 260.0) * uWarp.w * vec2(1.0 / uAspect, 1.0);
  vec2 offset = (uv - 0.5) * uSplit;
  vec3 color = uSplit > 0.0005
    ? vec3(texture2D(uSource, uv + offset).r, texture2D(uSource, uv).g, texture2D(uSource, uv - offset).b)
    : texture2D(uSource, uv).rgb;
  color += texture2D(uBloom, uv).rgb * uBloomPower;
  float edge = length((vUv - 0.5) * vec2(1.0, 0.9));
  color *= 1.0 - smoothstep(0.42, 0.95, edge) * (0.2 + 0.12 * uGloom);
  float dusk = (1.0 - smoothstep(0.0, 0.6, dot(color, vec3(0.3, 0.55, 0.15)))) * 0.4;
  color *= mix(vec3(1.0), 0.82 + uTone * 0.5, dusk);
  color = mix(color, vec3(1.0, 0.16, 0.34), smoothstep(0.28, 0.72, edge) * uHurt * 0.6);
  color = mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15))) * vec3(0.72, 0.74, 0.95), uDrain);
  float peak = max(color.r, max(color.g, color.b));
  float held = peak < 0.9 ? peak : 0.9 + 0.1 * (1.0 - exp(-(peak - 0.9) * 7.0));
  color = mix(color * (held / max(peak, 0.001)), vec3(held), smoothstep(2.5, 7.0, peak) * 0.4);
  gl_FragColor = vec4(color, 1.0);
}`;

class ScreenPass {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly material: THREE.ShaderMaterial;
  constructor(fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
    this.material = new THREE.ShaderMaterial({ vertexShader: screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    const mesh = new THREE.Mesh(triangle, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }
  run(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
}

const LEVELS = 4;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.5, 140);
  readonly steady = new THREE.PerspectiveCamera(36, 1, 0.5, 140);
  readonly focus = new THREE.Vector3();
  quality: Quality = 'high';
  autoQuality = true;
  shakeScale = 1;
  zoom = 1;
  pitch = 0.86;
  distance = 21;
  hurt = 0;
  drain = 0;
  split = 0;
  private trauma = 0;
  private kick = new THREE.Vector3();
  private warp = { x: 0.5, y: 0.5, radius: 0, power: 0 };
  private target!: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private downPass = new ScreenPass(downFragment, { uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
  private upPass = new ScreenPass(upFragment, { uSource: { value: null }, uBase: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private finalPass = new ScreenPass(finalFragment, {
    uSource: { value: null }, uBloom: { value: null }, uBloomPower: { value: 0.28 }, uSplit: { value: 0 }, uHurt: { value: 0 },
    uDrain: { value: 0 }, uWarp: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uAspect: { value: 1 }, uTone: shared.uTone, uGloom: shared.uGloom,
  });
  private slowScore = 0;
  private displayInterval = 1 / 60;
  private projected = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    THREE.ColorManagement.enabled = false;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = true;
    this.renderer.info.autoReset = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setQuality(quality: Quality, automatic = false) {
    this.autoQuality = automatic;
    if (this.quality === quality) return;
    this.quality = quality;
    this.resize();
  }

  resize() {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const pixelCap = { high: 3.4e6, medium: 1.7e6, low: 0.8e6 }[this.quality];
    const ratioCap = { high: 2, medium: 1.5, low: 1 }[this.quality];
    const ratio = Math.min(window.devicePixelRatio || 1, ratioCap, Math.sqrt(pixelCap / (width * height)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    sizeOutline(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.target?.dispose();
    [...this.down, ...this.up].forEach((buffer) => buffer.dispose());
    const w = Math.max(2, Math.floor(width * ratio));
    const h = Math.max(2, Math.floor(height * ratio));
    this.target = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      stencilBuffer: true,
      resolveDepthBuffer: false,
      resolveStencilBuffer: false,
      samples: { high: 4, medium: 2, low: 0 }[this.quality],
    });
    this.down = [];
    this.up = [];
    for (let i = 0; i < LEVELS; i++) {
      const size: [number, number] = [Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))];
      this.down.push(new THREE.WebGLRenderTarget(...size, { type: THREE.HalfFloatType, depthBuffer: false }));
      this.up.push(new THREE.WebGLRenderTarget(...size, { type: THREE.HalfFloatType, depthBuffer: false }));
    }
  }

  shake(amount: number) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  push(x: number, z: number) {
    this.kick.x += x * this.shakeScale;
    this.kick.z += z * this.shakeScale;
  }

  toScreen(x: number, y: number, z: number) {
    this.projected.set(x, y, z).project(this.camera);
    return { x: this.projected.x * 0.5 + 0.5, y: this.projected.y * 0.5 + 0.5 };
  }

  distort(x: number, y: number, z: number, power: number) {
    if (this.quality === 'low') return;
    const point = this.toScreen(x, y, z);
    this.warp = { x: point.x, y: point.y, radius: 0, power: power * this.shakeScale };
  }

  updateCamera(dt: number, time: number) {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const force = this.trauma * this.trauma * this.shakeScale;
    const sx = Math.sin(time * 71) * 0.7 + Math.sin(time * 113) * 0.3;
    const sy = Math.sin(time * 83 + 2) * 0.7 + Math.sin(time * 127) * 0.3;
    this.kick.multiplyScalar(Math.exp(-14 * dt));
    const portrait = this.camera.aspect < 1 ? 1.32 : 1;
    const reach = this.distance * this.zoom * portrait;
    this.camera.position.set(
      this.focus.x + sx * force * 0.8 + this.kick.x,
      this.focus.y + Math.sin(this.pitch) * reach + sy * force * 0.5,
      this.focus.z + Math.cos(this.pitch) * reach + this.kick.z,
    );
    this.camera.lookAt(this.focus.x + sx * force * 0.4 + this.kick.x, this.focus.y, this.focus.z + this.kick.z);
    this.camera.rotation.z += sy * force * 0.02;
    this.steady.projectionMatrix.copy(this.camera.projectionMatrix);
    this.steady.projectionMatrixInverse.copy(this.camera.projectionMatrixInverse);
    this.steady.position.set(this.focus.x, this.focus.y + Math.sin(this.pitch) * reach, this.focus.z + Math.cos(this.pitch) * reach);
    this.steady.lookAt(this.focus);
    this.steady.updateMatrixWorld();
    this.hurt = damp(this.hurt, 0, 3.4, dt);
    this.split = damp(this.split, 0, 7, dt);
    this.warp.radius += dt * 1.5;
    this.warp.power = damp(this.warp.power, 0, 5, dt);
  }

  render() {
    const { renderer } = this;
    renderer.info.reset();
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    const down = this.downPass.material.uniforms;
    let source: THREE.Texture = this.target.texture;
    const levels = this.quality === 'low' ? 2 : LEVELS;
    for (let i = 0; i < levels; i++) {
      const from = i === 0 ? this.target : this.down[i - 1];
      down.uSource.value = source;
      down.uTexel.value.set((i === 0 ? 2 : 1) / from.width, (i === 0 ? 2 : 1) / from.height);
      down.uThreshold.value = i === 0 ? 1.02 : 0;
      this.downPass.run(renderer, this.down[i]);
      source = this.down[i].texture;
    }
    const up = this.upPass.material.uniforms;
    for (let i = levels - 2; i >= 0; i--) {
      up.uSource.value = source;
      up.uBase.value = this.down[i].texture;
      up.uTexel.value.set(1 / this.down[i + 1].width, 1 / this.down[i + 1].height);
      this.upPass.run(renderer, this.up[i]);
      source = this.up[i].texture;
    }
    const last = this.finalPass.material.uniforms;
    last.uSource.value = this.target.texture;
    last.uBloom.value = source;
    last.uSplit.value = this.split;
    last.uHurt.value = this.hurt;
    last.uDrain.value = this.drain;
    last.uAspect.value = this.camera.aspect;
    last.uWarp.value.set(this.warp.x, this.warp.y, this.warp.radius, this.warp.power);
    this.finalPass.run(renderer, null);
  }

  adapt(frame: number) {
    if (!this.autoQuality || frame > 0.2) return;
    this.displayInterval = Math.max(1 / 240, Math.min(this.displayInterval * 1.0005, Math.max(frame, 1 / 240)));
    const slow = frame > Math.max(1 / 58, this.displayInterval * 1.6);
    this.slowScore = clamp(this.slowScore + (slow ? 1 : -0.6), 0, 120);
    if (this.slowScore < 90) return;
    this.slowScore = 0;
    if (this.quality === 'high') this.quality = 'medium';
    else if (this.quality === 'medium') this.quality = 'low';
    else return;
    this.resize();
  }

  jitter(radius: number) {
    return new THREE.Vector3(rand(-radius, radius), rand(-radius, radius), rand(-radius, radius));
  }
}
