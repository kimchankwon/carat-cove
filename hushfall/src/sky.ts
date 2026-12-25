import * as THREE from 'three';
import type { Era } from './eras';

const css = (color: number, alpha = 1) => `rgba(${color >> 16}, ${(color >> 8) & 255}, ${color & 255}, ${alpha})`;
const ink = (color: number) => `rgb(${(color >> 16) * 0.42 | 0}, ${((color >> 8) & 255) * 0.42 | 0}, ${(color & 255) * 0.42 | 0})`;

function cloud(c: CanvasRenderingContext2D, x: number, y: number, size: number, era: Era) {
  const bumps = [[-1.5, 0.1, 0.6], [-0.75, -0.35, 0.8], [0.15, -0.6, 0.95], [1, -0.2, 0.75], [1.65, 0.15, 0.5], [0, 0.2, 0.75]];
  const trace = (grow: number, lift = 0) => { c.beginPath(); for (const [bx, by, r] of bumps) { c.moveTo(x + bx * size + r * size + grow, y + by * size - lift); c.arc(x + bx * size, y + by * size - lift, r * size + grow, 0, Math.PI * 2); } c.fill(); };
  c.fillStyle = ink(era.sky); trace(3);
  c.fillStyle = css(era.blush); trace(0);
  c.save(); c.beginPath(); for (const [bx, by, r] of bumps) { c.moveTo(x + bx * size + r * size, y + by * size); c.arc(x + bx * size, y + by * size, r * size, 0, Math.PI * 2); } c.clip();
  c.fillStyle = css(era.cloud); trace(-1, size * 0.24); c.restore();
}

function sun(c: CanvasRenderingContext2D, x: number, y: number, size: number, era: Era) {
  c.save(); c.translate(x, y); c.strokeStyle = ink(era.sky); c.lineWidth = 3;
  for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * Math.PI * 2 + 0.1); c.beginPath(); c.ellipse(size * 1.55, 0, size * (i % 2 ? 0.34 : 0.24), size * 0.12, 0, 0, Math.PI * 2); c.fillStyle = '#ff8a3c'; c.fill(); c.stroke(); c.restore(); }
  c.beginPath(); c.arc(0, 0, size, 0, Math.PI * 2); c.fillStyle = '#ffc04c'; c.fill(); c.stroke(); c.restore();
}

export function paintSky(era: Era, texture: THREE.CanvasTexture | null) {
  const canvas = texture ? (texture.image as HTMLCanvasElement) : document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const c = canvas.getContext('2d')!;
  const fade = c.createLinearGradient(0, 0, 0, 720);
  fade.addColorStop(0, css(era.sky)); fade.addColorStop(0.32, css(era.haze)); fade.addColorStop(1, css(era.haze));
  c.fillStyle = fade; c.fillRect(0, 0, 1280, 720);
  sun(c, 150, 104, 42, era); sun(c, 1136, 86, 34, era);
  cloud(c, 318, 70, 30, era); cloud(c, 985, 128, 36, era); cloud(c, 640, 26, 22, era);
  for (let i = 0; i < 11; i++) cloud(c, i * 132 - 20, 214 + (i % 3) * 13, 44 + (i % 2) * 14, era);
  if (texture) { texture.needsUpdate = true; return texture; }
  const made = new THREE.CanvasTexture(canvas);
  made.generateMipmaps = false;
  made.minFilter = THREE.LinearFilter;
  return made;
}
