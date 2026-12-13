import * as THREE from 'three';

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Subtle organic dirt/grit bump & roughness texture to give vertex-colored
 * stylized terrain tactile depth up close without messy photoreal noise.
 */
export function createTerrainDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Multi-scale value noise approximation
      const n1 = hash2d(Math.floor(x / 8), Math.floor(y / 8));
      const n2 = hash2d(Math.floor(x / 3), Math.floor(y / 3));
      const n3 = hash2d(x, y);
      const val = Math.floor(188 + (n1 * 0.5 + n2 * 0.35 + n3 * 0.15 - 0.5) * 64);
      const idx = (y * size + x) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Add a few subtle pebble speckles & pine needle strokes
  for (let i = 0; i < 420; i++) {
    const px = hash2d(i * 3.1, 1.7) * size;
    const py = hash2d(i * 7.3, 4.9) * size;
    const r = 1 + hash2d(i, 9.2) * 2.2;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130, 120, 110, 0.25)' : 'rgba(245, 240, 232, 0.22)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(38, 120);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/**
 * Stylized weathered cedar/timber plank texture for Whistler bridges, drops & kickers.
 */
export function createWoodPlankTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b623f';
  ctx.fillRect(0, 0, w, h);

  const planks = 8;
  const plankH = h / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const shade = (hash2d(p, 2.3) - 0.5) * 26;
    const r = Math.min(255, Math.max(0, Math.round(145 + shade)));
    const g = Math.min(255, Math.max(0, Math.round(103 + shade * 0.78)));
    const b = Math.min(255, Math.max(0, Math.round(67 + shade * 0.55)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y0, w, plankH - 3);

    // Subtle woodgrain lines
    for (let s = 0; s < 14; s++) {
      const sy = y0 + 3 + hash2d(p * 17 + s, 5.1) * (plankH - 8);
      ctx.strokeStyle =
        s % 3 === 0 ? 'rgba(65, 38, 18, 0.22)' : 'rgba(195, 152, 108, 0.14)';
      ctx.lineWidth = 1 + hash2d(s, p) * 2;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(
        w * 0.33,
        sy + (hash2d(s, 1) - 0.5) * 6,
        w * 0.66,
        sy + (hash2d(s, 2) - 0.5) * 6,
        w,
        sy
      );
      ctx.stroke();
    }

    // Dark plank seam gap
    ctx.fillStyle = '#3b2515';
    ctx.fillRect(0, y0 + plankH - 3, w, 3);

    // Nail dots near plank edges
    ctx.fillStyle = '#362a24';
    for (const nx of [22, w - 22]) {
      ctx.beginPath();
      ctx.arc(nx, y0 + plankH * 0.32, 3, 0, Math.PI * 2);
      ctx.arc(nx, y0 + plankH * 0.68, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Fluffy radial dust puff texture for roost, landing clouds & sun motes.
 */
export function createDustTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, 'rgba(255, 244, 224, 0.92)');
  grad.addColorStop(0.42, 'rgba(235, 212, 182, 0.52)');
  grad.addColorStop(0.75, 'rgba(204, 178, 148, 0.16)');
  grad.addColorStop(1, 'rgba(204, 178, 148, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy lobes
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ox = cx + Math.cos(a) * 14;
    const oy = cy + Math.sin(a) * 14;
    const lg = ctx.createRadialGradient(ox, oy, 2, ox, oy, 28);
    lg.addColorStop(0, 'rgba(255, 245, 230, 0.35)');
    lg.addColorStop(1, 'rgba(255, 245, 230, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(ox, oy, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized Whistler/LOAM7 banner texture for the start gate & finish arch.
 */
export function createBannerTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Dark pine slate background
  ctx.fillStyle = '#1b2624';
  ctx.fillRect(0, 0, w, h);

  // Accent diagonal stripes on ends
  ctx.fillStyle = '#e85d2a';
  for (let i = -2; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 42, 0);
    ctx.lineTo(i * 42 + 22, 0);
    ctx.lineTo(i * 42 - 38, h);
    ctx.lineTo(i * 42 - 60, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w - i * 42, 0);
    ctx.lineTo(w - i * 42 - 22, 0);
    ctx.lineTo(w - i * 42 + 38, h);
    ctx.lineTo(w - i * 42 + 60, h);
    ctx.closePath();
    ctx.fill();
  }

  // Warm gold top & bottom trim
  ctx.fillStyle = '#eab354';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 12, w, 12);

  // Main lettering
  ctx.fillStyle = '#f8f4ea';
  ctx.font = 'italic 800 104px "Barlow Condensed", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h * 0.44);

  ctx.fillStyle = '#f2b866';
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(subtitle, w / 2, h * 0.78);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
