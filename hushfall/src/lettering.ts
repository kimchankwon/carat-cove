export function cloudLettering(text: string, size: number) {
  const scale = 2;
  const ratio = Math.min(2, window.devicePixelRatio || 1) / scale;
  const pad = size * 0.36;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = `400 ${size}px Jua, sans-serif`;
  c.font = font;
  c.letterSpacing = `${size * 0.05}px`;
  const wide = Math.ceil(c.measureText(text).width + pad * 2);
  const tall = Math.ceil(size * 1.05 + pad * 2);
  canvas.width = wide;
  canvas.height = tall;
  const draw = (target: CanvasRenderingContext2D) => { target.font = font; target.letterSpacing = `${size * 0.05}px`; target.textBaseline = 'middle'; target.fillText(text, pad, tall / 2 + size * 0.05); };
  draw(c);
  const { data } = c.getImageData(0, 0, wide, tall);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < wide && y < tall && data[(y * wide + x) * 4 + 3] > 127;
  const gap = Math.max(3, size * 0.1);
  const puffs: [number, number, number][] = [];
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) {
    if (!solid(x, y) || (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) continue;
    if (puffs.some(([px, py]) => Math.hypot(px - x, py - y) < gap)) continue;
    puffs.push([x, y, size * (0.066 + ((x * 7 + y * 13) % 10) * 0.0028)]);
  }
  canvas.width = wide * scale * ratio;
  canvas.height = tall * scale * ratio;
  c.scale(scale * ratio, scale * ratio);
  const layer = (color: string, grow: number, lift: number) => {
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = Math.max(0.01, size * 0.05 + grow * 2);
    c.lineJoin = 'round';
    c.save(); c.translate(0, -lift); draw(c); c.font = font; c.strokeText(text, pad, tall / 2 + size * 0.05);
    c.beginPath();
    for (const [x, y, r] of puffs) { c.moveTo(x + r + grow, y); c.arc(x, y, r + grow, 0, Math.PI * 2); }
    c.fill(); c.restore();
  };
  layer('#2b2140', size * 0.034, 0);
  layer('#ee8fa2', 0, 0);
  layer('#f9c6cd', -size * 0.012, size * 0.02);
  layer('#ffffff', -size * 0.042, size * 0.036);
  canvas.style.width = `${wide}px`;
  canvas.className = 'cloudy';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', text);
  return canvas;
}
