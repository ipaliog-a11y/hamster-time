import * as THREE from 'three';
import { FloorStyle, HamsterBreedSpec, WallpaperStyle } from '../game/types';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(34, 24, 18, 0.52)');
  grad.addColorStop(0.55, 'rgba(34, 24, 18, 0.22)');
  grad.addColorStop(1, 'rgba(34, 24, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an alpha-cutout procedural fur strand mask for a given shell layer (0..1).
 * Lower layers are dense undercoat; outer layers become fine tapering fuzzy hair tips.
 */
export function createFurShellAlphaTexture(
  layerFraction: number,
  seed = 101
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(seed + Math.floor(layerFraction * 997));

  ctx.clearRect(0, 0, size, size);
  const strandCount = Math.floor(THREE.MathUtils.lerp(5200, 1500, layerFraction));
  const strandRadius = THREE.MathUtils.lerp(2.4, 1.05, layerFraction);

  for (let i = 0; i < strandCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = rand();
    // Filter strands by height so higher shells only keep taller fur tips
    if (h < layerFraction * 0.78) continue;

    const alpha = THREE.MathUtils.clamp((h - layerFraction * 0.65) * 2.4, 0.25, 1.0);
    const bright = Math.floor(THREE.MathUtils.lerp(185, 255, layerFraction));
    ctx.fillStyle = `rgba(${bright}, ${bright}, ${bright}, ${alpha.toFixed(2)})`;
    // Draw tiny directional hair tuft oval
    ctx.beginPath();
    ctx.ellipse(x, y, strandRadius * 0.78, strandRadius * 1.45, 0.12 * (rand() - 0.5), 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a single tileable coherent fur strand field (DataTexture) shared across all shells:
 * - R: strand height (0..1) so every shell slices the exact same vertical hair tufts
 * - G: per-strand tonal variation (0.76..1.0) for organic plush depth
 * - B: radial strand core density (1 at strand axis -> 0 at edge) for natural tip tapering
 */
export function createCoherentFurStrandTexture(
  size = 256,
  seed = 137
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const rand = seededRand(seed);

  // Subtle plush undercoat baseline so inner shells never show bald gaps
  for (let i = 0; i < size * size; i++) {
    const baseH = 0.14 + rand() * 0.14;
    const baseShade = 0.84 + rand() * 0.1;
    const o = i * 4;
    data[o] = Math.round(baseH * 255);
    data[o + 1] = Math.round(baseShade * 255);
    data[o + 2] = Math.round(0.45 * 255);
    data[o + 3] = 255;
  }

  const stampTuft = (
    cx: number,
    cy: number,
    radius: number,
    height: number,
    shade: number
  ) => {
    const rCeil = Math.ceil(radius);
    const invR = 1 / Math.max(0.5, radius);
    for (let dy = -rCeil; dy <= rCeil; dy++) {
      const py = ((Math.floor(cy) + dy) % size + size) % size;
      const wy = dy - (cy - Math.floor(cy));
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const wx = dx - (cx - Math.floor(cx));
        const dNorm = Math.hypot(wx, wy) * invR;
        if (dNorm >= 1) continue;

        const px = ((Math.floor(cx) + dx) % size + size) % size;
        const core = Math.pow(1 - dNorm, 0.78);
        const tuftH = height * (0.52 + 0.48 * core);
        const o = (py * size + px) * 4;
        const hByte = Math.min(255, Math.round(tuftH * 255));
        if (hByte > data[o]) {
          data[o] = hByte;
          data[o + 1] = Math.min(255, Math.round(shade * 255));
          data[o + 2] = Math.min(255, Math.round(core * 255));
        }
      }
    }
  };

  // Dense plush mid-coat tufts
  for (let i = 0; i < 2400; i++) {
    stampTuft(
      rand() * size,
      rand() * size,
      1.6 + rand() * 1.7,
      0.38 + rand() * 0.5,
      0.78 + rand() * 0.22
    );
  }

  // Fine taller guard hairs for soft sunlit halo tips
  for (let i = 0; i < 720; i++) {
    stampTuft(
      rand() * size,
      rand() * size,
      1.05 + rand() * 0.95,
      0.78 + rand() * 0.22,
      0.86 + rand() * 0.14
    );
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates breed-accurate painterly fur albedo map with soft hair strokes,
 * warm/cool undercoat variation, creamy belly, and optional dorsal stripe.
 */
export function createBreedCoatTexture(
  breed: HamsterBreedSpec,
  maxAnisotropy: number,
  textureScale = 1
): THREE.CanvasTexture {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  const rand = seededRand(breed.id === 'syrian' ? 42 : breed.id === 'winter_white' ? 77 : 99);

  // Base gradient: top (dorsal) -> sides -> bottom (belly)
  // In UV space for sphere: v=1 is top (y=0 on canvas), v=0 is bottom (y=h on canvas)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, breed.primaryColor);
  grad.addColorStop(0.42, breed.secondaryColor);
  grad.addColorStop(0.62, breed.bellyColor);
  grad.addColorStop(1, breed.bellyColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Optional dorsal stripe (Winter White)
  if (breed.stripeColor) {
    const stripeGrad = ctx.createLinearGradient(w * 0.44, 0, w * 0.56, 0);
    stripeGrad.addColorStop(0, 'rgba(106,106,108,0)');
    stripeGrad.addColorStop(0.5, breed.stripeColor);
    stripeGrad.addColorStop(1, 'rgba(106,106,108,0)');
    ctx.fillStyle = stripeGrad;
    ctx.fillRect(w * 0.42, 0, w * 0.16, h * 0.52);
  }

  // Soft banded saddle patches for Golden Syrian
  if (breed.id === 'syrian') {
    ctx.fillStyle = 'rgba(247, 239, 228, 0.55)';
    ctx.beginPath();
    ctx.ellipse(w * 0.25, h * 0.54, w * 0.18, h * 0.15, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.75, h * 0.54, w * 0.18, h * 0.15, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine layered procedural fur hair strokes
  const primary = new THREE.Color(breed.primaryColor);
  const secondary = new THREE.Color(breed.secondaryColor);
  const belly = new THREE.Color(breed.bellyColor);
  const tmp = new THREE.Color();
  const strokeCount = Math.round(9500 * scale);

  for (let i = 0; i < strokeCount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const bellyMix = THREE.MathUtils.smoothstep(y / h, 0.45, 0.72);
    tmp.copy(rand() > 0.45 ? primary : secondary).lerp(belly, bellyMix);
    const shade = 0.86 + rand() * 0.26;
    tmp.multiplyScalar(shade);

    ctx.strokeStyle = `rgba(${Math.min(255, Math.floor(tmp.r * 255))},${Math.min(255, Math.floor(tmp.g * 255))},${Math.min(255, Math.floor(tmp.b * 255))},0.55)`;
    ctx.lineWidth = 1.1 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 4, y + 6 + rand() * 9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFurBumpTexture(textureScale = 1): THREE.CanvasTexture {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size * scale);
  canvas.height = Math.round(size * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  const rand = seededRand(314);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const strokeCount = Math.round(6500 * scale);
  for (let i = 0; i < strokeCount; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(90 + rand() * 145);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 2.5, y + 4 + rand() * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createOakFloorTextures(
  maxAnisotropy: number,
  textureScale = 1,
  includeBump = true
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture | null;
} {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = Math.round(size * scale);
  colorCanvas.height = Math.round(size * scale);
  const ctx = colorCanvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);

  const bumpCanvas = includeBump ? document.createElement('canvas') : null;
  let bctx: CanvasRenderingContext2D | null = null;
  if (bumpCanvas) {
    bumpCanvas.width = Math.round(size * scale);
    bumpCanvas.height = Math.round(size * scale);
    bctx = bumpCanvas.getContext('2d')!;
    if (scale !== 1) bctx.scale(scale, scale);
  }

  const rand = seededRand(88);
  const plankRows = 8;
  const plankH = size / plankRows;

  ctx.fillStyle = '#C8A377';
  ctx.fillRect(0, 0, size, size);
  if (bctx) {
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);
  }

  const grainCount = Math.round(36 * scale);
  for (let r = 0; r < plankRows; r++) {
    const y = r * plankH;
    const offset = (r % 2) * (size * 0.37) + rand() * 40;
    const cols = 2;
    const plankW = size / cols;

    for (let c = -1; c <= cols; c++) {
      const x = c * plankW + (offset % plankW);
      const tone = (rand() - 0.5) * 20;
      const rr = Math.floor(206 + tone);
      const gg = Math.floor(168 + tone * 0.85);
      const bb = Math.floor(124 + tone * 0.65);

      ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      ctx.fillRect(x, y, plankW, plankH);

      // Fine wood grain streaks
      for (let g = 0; g < grainCount; g++) {
        const gy = y + rand() * plankH;
        ctx.strokeStyle =
          rand() > 0.5 ? 'rgba(130, 88, 50, 0.14)' : 'rgba(245, 224, 192, 0.12)';
        ctx.lineWidth = 1 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(
          x + plankW * 0.33,
          gy + (rand() - 0.5) * 4,
          x + plankW * 0.66,
          gy + (rand() - 0.5) * 4,
          x + plankW,
          gy
        );
        ctx.stroke();

        if (bctx) {
          bctx.strokeStyle = rand() > 0.5 ? 'rgba(165,165,165,0.22)' : 'rgba(110,110,110,0.22)';
          bctx.lineWidth = 1;
          bctx.beginPath();
          bctx.moveTo(x, gy);
          bctx.lineTo(x + plankW, gy);
          bctx.stroke();
        }
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(104, 72, 44, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);

      if (bctx) {
        bctx.strokeStyle = '#383838';
        bctx.lineWidth = 2;
        bctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (bumpCanvas) {
    bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);
    bumpMap.anisotropy = maxAnisotropy;
  }

  return { map, bumpMap };
}

export function createWallpaperTexture(
  style: WallpaperStyle,
  maxAnisotropy: number,
  textureScale = 1
): THREE.CanvasTexture {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size * scale);
  canvas.height = Math.round(size * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  const rand = seededRand(style.length * 53);

  if (style === 'oat_linen') {
    ctx.fillStyle = '#EFE7DA';
    ctx.fillRect(0, 0, size, size);
    // Subtle linen weave
    for (let i = 0; i < size; i += 4) {
      ctx.fillStyle = 'rgba(176, 154, 128, 0.08)';
      ctx.fillRect(0, i, size, 1);
      ctx.fillRect(i, 0, 1, size);
    }
    const speckCount = Math.round(2400 * scale);
    for (let i = 0; i < speckCount; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,245,0.22)' : 'rgba(168,144,116,0.12)';
      ctx.fillRect(rand() * size, rand() * size, 3, 2);
    }
  } else if (style === 'sage_stripe') {
    ctx.fillStyle = '#EEF1EA';
    ctx.fillRect(0, 0, size, size);
    const stripeW = size / 8;
    for (let i = 0; i < 8; i += 2) {
      ctx.fillStyle = '#C7D6C4';
      ctx.fillRect(i * stripeW, 0, stripeW, size);
      // Tiny botanical sprigs on light stripes
      const cx = (i + 1.5) * stripeW;
      for (let y = 48; y < size; y += 96) {
        ctx.fillStyle = '#8AA689';
        ctx.beginPath();
        ctx.ellipse(cx - 5, y, 4, 8, -0.45, 0, Math.PI * 2);
        ctx.ellipse(cx + 5, y, 4, 8, 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (style === 'honey_gingham') {
    ctx.fillStyle = '#FAF2E1';
    ctx.fillRect(0, 0, size, size);
    const cell = size / 8;
    ctx.fillStyle = 'rgba(227, 178, 114, 0.34)';
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect(i * cell, 0, cell, size);
      ctx.fillRect(0, i * cell, size, cell);
    }
    ctx.fillStyle = 'rgba(208, 148, 76, 0.24)';
    for (let x = 0; x < 8; x += 2) {
      for (let y = 0; y < 8; y += 2) {
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }
  } else if (style === 'starry_dusk') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#303E57');
    grad.addColorStop(1, '#445473');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    // Scattered warm gold constellations & tiny crescents
    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 1.5 + rand() * 3.5;
      ctx.fillStyle = i % 5 === 0 ? '#F0CE7E' : 'rgba(244, 224, 174, 0.72)';
      ctx.beginPath();
      if (i % 7 === 0) {
        // 4-point star
        ctx.moveTo(x, y - r * 2.2);
        ctx.quadraticCurveTo(x, y, x + r * 2.2, y);
        ctx.quadraticCurveTo(x, y, x, y + r * 2.2);
        ctx.quadraticCurveTo(x, y, x - r * 2.2, y);
        ctx.quadraticCurveTo(x, y, x, y - r * 2.2);
      } else {
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  } else if (style === 'terracotta_arch') {
    ctx.fillStyle = '#F2E4D2';
    ctx.fillRect(0, 0, size, size);
    const cols = 4;
    const rows = 4;
    const cw = size / cols;
    const ch = size / rows;
    const colors = ['#D28668', '#DFB08F', '#C77557', '#E5C6A8'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ox = c * cw + (r % 2) * (cw * 0.5) - cw * 0.25;
        const oy = r * ch;
        ctx.fillStyle = colors[(r + c) % colors.length];
        ctx.beginPath();
        ctx.arc(ox + cw * 0.5, oy + ch * 0.52, cw * 0.36, Math.PI, 0);
        ctx.lineTo(ox + cw * 0.86, oy + ch * 0.92);
        ctx.lineTo(ox + cw * 0.14, oy + ch * 0.92);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (style === 'cedar_slats') {
    ctx.fillStyle = '#704E32';
    ctx.fillRect(0, 0, size, size);
    const slatCount = 16;
    const slatW = size / slatCount;
    for (let i = 0; i < slatCount; i++) {
      const x = i * slatW;
      const delta = (rand() - 0.5) * 18;
      ctx.fillStyle = `rgb(${Math.floor(194 + delta)}, ${Math.floor(146 + delta * 0.8)}, ${Math.floor(102 + delta * 0.6)})`;
      ctx.fillRect(x + 2, 0, slatW - 4, size);
      // Vertical grain
      ctx.fillStyle = 'rgba(110, 72, 40, 0.14)';
      ctx.fillRect(x + 4 + rand() * (slatW - 10), 0, 2, size);
    }
  } else if (style === 'kitchen_tile') {
    // Upper sage-cream plaster + wood chair rail + glossy subway tile backsplash below
    const splitY = Math.floor(size * 0.42);
    ctx.fillStyle = '#E4EAE0';
    ctx.fillRect(0, 0, size, splitY);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(130,148,125,0.1)';
      ctx.fillRect(rand() * size, rand() * splitY, 3, 2);
    }
    // Lower grout base
    ctx.fillStyle = '#C9C2B6';
    ctx.fillRect(0, splitY, size, size - splitY);
    const tileW = 64;
    const tileH = 30;
    let row = 0;
    for (let y = splitY + 8; y < size; y += tileH, row++) {
      const offset = (row % 2) * (tileW / 2);
      for (let x = -tileW; x < size + tileW; x += tileW) {
        const tx = x + offset;
        const tone = (rand() - 0.5) * 8;
        ctx.fillStyle = `rgb(${Math.floor(247 + tone)}, ${Math.floor(243 + tone)}, ${Math.floor(236 + tone)})`;
        ctx.fillRect(tx + 2, y + 2, tileW - 4, tileH - 4);
        // Gloss highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(tx + 4, y + 4, tileW - 10, 3);
      }
    }
    // Honey-oak trim rail
    ctx.fillStyle = '#B07D4F';
    ctx.fillRect(0, splitY - 4, size, 10);
    ctx.fillStyle = '#7E5532';
    ctx.fillRect(0, splitY + 5, size, 2);
  } else if (style === 'classroom_mint') {
    // Calm homeroom mint upper wall + vertical honey-oak beadboard wainscoting on lower third
    const splitY = Math.floor(size * 0.64);
    ctx.fillStyle = '#CBE0D3';
    ctx.fillRect(0, 0, size, splitY);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(90,126,108,0.08)';
      ctx.fillRect(rand() * size, rand() * splitY, 3, 2);
    }
    // Beadboard wainscoting
    ctx.fillStyle = '#B8895A';
    ctx.fillRect(0, splitY, size, size - splitY);
    const slatW = size / 20;
    for (let i = 0; i < 20; i++) {
      const x = i * slatW;
      const d = (rand() - 0.5) * 12;
      ctx.fillStyle = `rgb(${Math.floor(194 + d)}, ${Math.floor(148 + d * 0.8)}, ${Math.floor(102 + d * 0.6)})`;
      ctx.fillRect(x + 1.5, splitY + 8, slatW - 3, size - splitY - 8);
    }
    // Chair rail cap
    ctx.fillStyle = '#8F643D';
    ctx.fillRect(0, splitY - 3, size, 11);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFloorTextures(
  style: FloorStyle,
  maxAnisotropy: number,
  textureScale = 1,
  includeBump = true
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture | null } {
  if (style === 'warm_oak') {
    return createOakFloorTextures(maxAnisotropy, textureScale, includeBump);
  }

  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = Math.round(size * scale);
  colorCanvas.height = Math.round(size * scale);
  const ctx = colorCanvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = includeBump ? Math.round(size * scale) : 16;
  bumpCanvas.height = includeBump ? Math.round(size * scale) : 16;
  const bctx = bumpCanvas.getContext('2d')!;
  if (includeBump && scale !== 1) bctx.scale(scale, scale);
  const rand = seededRand(style.length * 131 + 19);

  if (style === 'smoked_walnut') {
    const plankRows = 8;
    const plankH = size / plankRows;
    ctx.fillStyle = '#5C3E2B';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#8A8A8A';
    bctx.fillRect(0, 0, size, size);
    for (let r = 0; r < plankRows; r++) {
      const y = r * plankH;
      const offset = (r % 2) * (size * 0.41) + rand() * 32;
      const plankW = size / 2;
      for (let c = -1; c <= 2; c++) {
        const x = c * plankW + (offset % plankW);
        const tone = (rand() - 0.5) * 18;
        ctx.fillStyle = `rgb(${Math.floor(104 + tone)},${Math.floor(72 + tone * 0.75)},${Math.floor(50 + tone * 0.6)})`;
        ctx.fillRect(x, y, plankW, plankH);
        for (let g = 0; g < 32; g++) {
          const gy = y + rand() * plankH;
          ctx.strokeStyle = rand() > 0.5 ? 'rgba(42,24,14,0.22)' : 'rgba(158,118,86,0.12)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, gy);
          ctx.lineTo(x + plankW, gy + (rand() - 0.5) * 3);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(32,18,10,0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
        bctx.strokeStyle = '#323232';
        bctx.lineWidth = 2;
        bctx.strokeRect(x + 0.5, y + 0.5, plankW - 1, plankH - 1);
      }
    }
  } else if (style === 'birch_herringbone') {
    ctx.fillStyle = '#DFCBAE';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, size, size);
    const step = 64;
    for (let y = -step; y < size + step; y += step) {
      for (let x = -step; x < size + step; x += step) {
        const flip = ((Math.floor(x / step) + Math.floor(y / step)) & 1) === 0;
        const delta = (rand() - 0.5) * 16;
        ctx.fillStyle = `rgb(${Math.floor(228 + delta)},${Math.floor(206 + delta * 0.85)},${Math.floor(176 + delta * 0.7)})`;
        ctx.save();
        ctx.translate(x + step / 2, y + step / 2);
        ctx.rotate(flip ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-step * 0.68, -step * 0.24, step * 1.36, step * 0.48);
        ctx.strokeStyle = 'rgba(155,126,92,0.34)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-step * 0.68, -step * 0.24, step * 1.36, step * 0.48);
        ctx.restore();

        bctx.save();
        bctx.translate(x + step / 2, y + step / 2);
        bctx.rotate(flip ? Math.PI / 4 : -Math.PI / 4);
        bctx.strokeStyle = '#484848';
        bctx.lineWidth = 2;
        bctx.strokeRect(-step * 0.68, -step * 0.24, step * 1.36, step * 0.48);
        bctx.restore();
      }
    }
  } else if (style === 'terracotta_tile') {
    ctx.fillStyle = '#D9CBB8'; // sandy lime grout
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#404040';
    bctx.fillRect(0, 0, size, size);
    const cols = 4;
    const cell = size / cols;
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        const d = (rand() - 0.5) * 20;
        ctx.fillStyle = `rgb(${Math.floor(196 + d)},${Math.floor(118 + d * 0.7)},${Math.floor(84 + d * 0.6)})`;
        ctx.fillRect(c * cell + 5, r * cell + 5, cell - 10, cell - 10);
        // Organic clay mottling
        for (let k = 0; k < 28; k++) {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(240,185,150,0.16)' : 'rgba(130,68,42,0.14)';
          ctx.beginPath();
          ctx.arc(
            c * cell + 10 + rand() * (cell - 20),
            r * cell + 10 + rand() * (cell - 20),
            4 + rand() * 10,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        bctx.fillStyle = '#A8A8A8';
        bctx.fillRect(c * cell + 5, r * cell + 5, cell - 10, cell - 10);
      }
    }
  } else if (style === 'tatami_weave') {
    ctx.fillStyle = '#C9C495';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#888888';
    bctx.fillRect(0, 0, size, size);
    const mats: Array<[number, number, number, number, boolean]> = [
      [0, 0, 256, 512, false],
      [256, 0, 256, 256, true],
      [256, 256, 256, 256, true],
    ];
    for (const [mx, my, mw, mh, horiz] of mats) {
      const tone = (rand() - 0.5) * 10;
      ctx.fillStyle = `rgb(${Math.floor(202 + tone)},${Math.floor(197 + tone)},${Math.floor(149 + tone)})`;
      ctx.fillRect(mx, my, mw, mh);
      // Rush-straw parallel rib weave
      const lines = horiz ? mh / 4 : mw / 4;
      for (let i = 0; i < lines; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(145,140,95,0.18)' : 'rgba(240,236,204,0.16)';
        bctx.fillStyle = i % 2 === 0 ? '#747474' : '#9C9C9C';
        if (horiz) {
          ctx.fillRect(mx, my + i * 4, mw, 2);
          bctx.fillRect(mx, my + i * 4, mw, 2);
        } else {
          ctx.fillRect(mx + i * 4, my, 2, mh);
          bctx.fillRect(mx + i * 4, my, 2, mh);
        }
      }
      // Dark forest cotton cloth border (heri)
      ctx.strokeStyle = '#435340';
      ctx.lineWidth = 14;
      ctx.strokeRect(mx + 7, my + 7, mw - 14, mh - 14);
      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 10;
      bctx.strokeRect(mx + 5, my + 5, mw - 10, mh - 10);
    }
  } else if (style === 'kitchen_checker') {
    ctx.fillStyle = '#F5EFE4';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#9A9A9A';
    bctx.fillRect(0, 0, size, size);
    const cols = 4;
    const cell = size / cols;
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        const isClay = (r + c) % 2 === 0;
        ctx.fillStyle = isClay ? '#D47B5A' : '#F6F0E4';
        ctx.fillRect(c * cell, r * cell, cell, cell);
        // Subtle ceramic speckle
        for (let k = 0; k < 18; k++) {
          ctx.fillStyle = isClay ? 'rgba(255,220,196,0.14)' : 'rgba(180,148,120,0.1)';
          ctx.beginPath();
          ctx.arc(
            c * cell + 8 + rand() * (cell - 16),
            r * cell + 8 + rand() * (cell - 16),
            2 + rand() * 5,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(120,96,80,0.34)';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * cell + 1.5, r * cell + 1.5, cell - 3, cell - 3);
        bctx.strokeStyle = '#404040';
        bctx.lineWidth = 3.5;
        bctx.strokeRect(c * cell + 1.5, r * cell + 1.5, cell - 3, cell - 3);
      }
    }
  } else if (style === 'school_linoleum') {
    ctx.fillStyle = '#E6E0D3';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#8C8C8C';
    bctx.fillRect(0, 0, size, size);
    const cols = 2;
    const cell = size / cols;
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        const d = (rand() - 0.5) * 8;
        ctx.fillStyle = `rgb(${Math.floor(231 + d)}, ${Math.floor(225 + d)}, ${Math.floor(212 + d)})`;
        ctx.fillRect(c * cell, r * cell, cell, cell);
        ctx.strokeStyle = 'rgba(140,136,125,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
        bctx.strokeStyle = '#626262';
        bctx.lineWidth = 2;
        bctx.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
      }
    }
    // Colorful terrazzo confetti flecks
    const fleckColors = ['#6D929B', '#D48A6A', '#8BA682', '#D8B65C', '#7A746C'];
    for (let i = 0; i < 620; i++) {
      ctx.fillStyle = fleckColors[i % fleckColors.length];
      const fx = rand() * size;
      const fy = rand() * size;
      ctx.fillRect(fx, fy, 2 + rand() * 4, 2 + rand() * 3.5);
    }
  } else if (style === 'park_grass') {
    ctx.fillStyle = '#689A50';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#7E7E7E';
    bctx.fillRect(0, 0, size, size);
    // Soft organic lawn patches
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(126, 178, 92, 0.25)' : 'rgba(74, 122, 54, 0.22)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 16 + rand() * 36, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine directional grass blades
    for (let i = 0; i < 4200; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const bright = rand() > 0.45;
      ctx.strokeStyle = bright ? 'rgba(154, 204, 110, 0.5)' : 'rgba(66, 112, 46, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + (rand() - 0.5) * 4, gy - 4 - rand() * 6);
      ctx.stroke();

      bctx.fillStyle = bright ? '#9E9E9E' : '#646464';
      bctx.fillRect(gx, gy, 2, 3);
    }
    // Tiny white & buttercup clover blossoms
    for (let i = 0; i < 42; i++) {
      const cx = 10 + rand() * (size - 20);
      const cy = 10 + rand() * (size - 20);
      ctx.fillStyle = i % 5 === 0 ? '#F6D96B' : '#FAF8F0';
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * 2.2, cy + Math.sin(a) * 2.2, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // sage_checker
    ctx.fillStyle = '#EFE9DF';
    ctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#9C9C9C';
    bctx.fillRect(0, 0, size, size);
    const cols = 4;
    const cell = size / cols;
    for (let r = 0; r < cols; r++) {
      for (let c = 0; c < cols; c++) {
        const isSage = (r + c) % 2 === 0;
        ctx.fillStyle = isSage ? '#B7C9B6' : '#F2ECE2';
        ctx.fillRect(c * cell, r * cell, cell, cell);
        ctx.strokeStyle = 'rgba(130,120,108,0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
        bctx.strokeStyle = '#484848';
        bctx.lineWidth = 3;
        bctx.strokeRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
      }
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  const rep = style === 'tatami_weave' ? 1.5 : style === 'park_grass' ? 3 : 2;
  map.repeat.set(rep, rep);
  map.anisotropy = maxAnisotropy;

  let bumpMap: THREE.CanvasTexture | null = null;
  if (includeBump) {
    bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.copy(map.repeat);
    bumpMap.anisotropy = maxAnisotropy;
  }

  return { map, bumpMap };
}

export function createWallArtTexture(
  style:
    | 'sun_hills'
    | 'botanical_fern'
    | 'starry_moon'
    | 'hamster_folk'
    | 'indigo_waves'
    | 'terracotta_geo',
  maxAnisotropy: number,
  textureScale = 1
): THREE.CanvasTexture {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const w = 512;
  const h = 360;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);

  // Archival paper mat border
  ctx.fillStyle = '#FAF5EC';
  ctx.fillRect(0, 0, w, h);

  const pad = 34;
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, iw, ih);
  ctx.clip();

  if (style === 'sun_hills') {
    const sky = ctx.createLinearGradient(0, pad, 0, h - pad);
    sky.addColorStop(0, '#F6E8D5');
    sky.addColorStop(1, '#F2D5B8');
    ctx.fillStyle = sky;
    ctx.fillRect(pad, pad, iw, ih);

    ctx.fillStyle = '#D97C54';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.68, pad + ih * 0.34, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8FA88B';
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    ctx.quadraticCurveTo(pad + iw * 0.35, pad + ih * 0.46, pad + iw, pad + ih * 0.78);
    ctx.lineTo(w - pad, h - pad);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#627F63';
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    ctx.quadraticCurveTo(pad + iw * 0.65, pad + ih * 0.58, w - pad, h - pad);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'botanical_fern') {
    ctx.fillStyle = '#F3ECE0';
    ctx.fillRect(pad, pad, iw, ih);
    // Graceful curved eucalyptus stem & paired leaves
    ctx.strokeStyle = '#3F6347';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pad + iw * 0.44, h - pad - 14);
    ctx.bezierCurveTo(pad + iw * 0.46, pad + ih * 0.55, pad + iw * 0.58, pad + ih * 0.36, pad + iw * 0.56, pad + 32);
    ctx.stroke();

    const leaves: Array<[number, number, number, number]> = [
      [0.44, 0.72, -0.7, 26],
      [0.54, 0.68, 0.65, 28],
      [0.45, 0.54, -0.6, 30],
      [0.57, 0.49, 0.55, 29],
      [0.48, 0.36, -0.55, 24],
      [0.59, 0.31, 0.48, 22],
      [0.55, 0.16, 0.08, 20],
    ];
    leaves.forEach(([lx, ly, rot, r], idx) => {
      ctx.save();
      ctx.translate(pad + iw * lx, pad + ih * ly);
      ctx.rotate(rot);
      ctx.fillStyle = idx % 2 === 0 ? '#557F5C' : '#739C78';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.55, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  } else if (style === 'starry_moon') {
    const grad = ctx.createLinearGradient(0, pad, 0, h - pad);
    grad.addColorStop(0, '#1D2944');
    grad.addColorStop(1, '#364A70');
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, iw, ih);

    // Gilded crescent moon
    ctx.fillStyle = '#F2CE74';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.48, pad + ih * 0.46, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#273758';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.54, pad + ih * 0.42, 48, 0, Math.PI * 2);
    ctx.fill();

    // Constellation dots & 4-point stars
    const stars: Array<[number, number, number]> = [
      [0.18, 0.24, 5],
      [0.28, 0.68, 4],
      [0.76, 0.28, 6],
      [0.82, 0.64, 4],
      [0.64, 0.78, 3.5],
      [0.22, 0.44, 3],
      [0.86, 0.42, 3],
    ];
    ctx.fillStyle = '#F7DF9E';
    for (const [sx, sy, sr] of stars) {
      ctx.beginPath();
      ctx.arc(pad + iw * sx, pad + ih * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'hamster_folk') {
    ctx.fillStyle = '#F4E5CE';
    ctx.fillRect(pad, pad, iw, ih);
    // Arch backdrop
    ctx.fillStyle = '#8FA793';
    ctx.beginPath();
    ctx.arc(w / 2, h - pad - 16, 128, Math.PI, 0);
    ctx.lineTo(w / 2 + 128, h - pad);
    ctx.lineTo(w / 2 - 128, h - pad);
    ctx.closePath();
    ctx.fill();

    // Cute folk hamster silhouette
    ctx.fillStyle = '#C98344';
    ctx.beginPath();
    ctx.ellipse(w / 2, pad + ih * 0.64, 62, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.arc(w / 2 - 42, pad + ih * 0.34, 18, 0, Math.PI * 2);
    ctx.arc(w / 2 + 42, pad + ih * 0.34, 18, 0, Math.PI * 2);
    ctx.fill();
    // Cream cheeks & belly
    ctx.fillStyle = '#FAF2E4';
    ctx.beginPath();
    ctx.ellipse(w / 2, pad + ih * 0.7, 42, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes & nose
    ctx.fillStyle = '#241B17';
    ctx.beginPath();
    ctx.arc(w / 2 - 22, pad + ih * 0.5, 6.5, 0, Math.PI * 2);
    ctx.arc(w / 2 + 22, pad + ih * 0.5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E58B92';
    ctx.beginPath();
    ctx.arc(w / 2, pad + ih * 0.57, 6, 0, Math.PI * 2);
    ctx.fill();
    // Sunflower accent
    ctx.fillStyle = '#EAB844';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(w / 2 + 54 + Math.cos(a) * 16, pad + ih * 0.72 + Math.sin(a) * 16, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#523A27';
    ctx.beginPath();
    ctx.arc(w / 2 + 54, pad + ih * 0.72, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'indigo_waves') {
    ctx.fillStyle = '#F2E8D8';
    ctx.fillRect(pad, pad, iw, ih);
    ctx.fillStyle = '#E2A673';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.74, pad + ih * 0.28, 36, 0, Math.PI * 2);
    ctx.fill();

    const waveColors = ['#7D9BB3', '#527694', '#314F6B'];
    waveColors.forEach((col, row) => {
      ctx.fillStyle = col;
      const baseY = pad + ih * (0.56 + row * 0.14);
      ctx.beginPath();
      ctx.moveTo(pad, h - pad);
      ctx.lineTo(pad, baseY);
      for (let x = 0; x <= iw; x += 24) {
        ctx.lineTo(pad + x, baseY + Math.sin(x * 0.045 + row * 1.4) * 14);
      }
      ctx.lineTo(w - pad, h - pad);
      ctx.closePath();
      ctx.fill();
    });
  } else {
    // terracotta_geo
    ctx.fillStyle = '#EFE3D1';
    ctx.fillRect(pad, pad, iw, ih);
    ctx.fillStyle = '#C96F4E';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.34, pad + ih * 0.66, 92, Math.PI, 0);
    ctx.lineTo(pad + iw * 0.34 + 92, h - pad);
    ctx.lineTo(pad + iw * 0.34 - 92, h - pad);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3B302A';
    ctx.beginPath();
    ctx.arc(pad + iw * 0.66, pad + ih * 0.4, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#DDA75D';
    ctx.fillRect(pad + iw * 0.56, pad + ih * 0.68, iw * 0.34, ih * 0.24);
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createRectCarpetTexture(
  primaryHex: string,
  secondaryHex: string,
  pattern: 'diamond' | 'kilim' | 'botanical' | 'plaid' = 'diamond',
  maxAnisotropy = 4,
  textureScale = 1
): THREE.CanvasTexture {
  const scale = THREE.MathUtils.clamp(textureScale, 0.25, 1);
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  if (scale !== 1) ctx.scale(scale, scale);
  const rand = seededRand(primaryHex.charCodeAt(1) * 37);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Fine woven fiber texture
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(40,28,18,0.06)';
    ctx.fillRect(0, y, w, 1.5);
  }

  if (pattern === 'diamond') {
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 6;
    const stepX = 96;
    const stepY = 96;
    for (let y = -stepY; y <= h + stepY; y += stepY) {
      for (let x = -stepX; x <= w + stepX; x += stepX) {
        ctx.beginPath();
        ctx.moveTo(x, y - stepY / 2);
        ctx.lineTo(x + stepX / 2, y);
        ctx.lineTo(x, y + stepY / 2);
        ctx.lineTo(x - stepX / 2, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (pattern === 'kilim') {
    // Striped geometric bands & chevrons
    ctx.fillStyle = secondaryHex;
    ctx.fillRect(0, 26, w, 24);
    ctx.fillRect(0, h - 50, w, 24);
    ctx.fillRect(0, h / 2 - 18, w, 36);
    ctx.fillStyle = primaryHex;
    for (let x = 24; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, h / 2 - 14);
      ctx.lineTo(x + 22, h / 2);
      ctx.lineTo(x, h / 2 + 14);
      ctx.lineTo(x - 22, h / 2);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'botanical') {
    ctx.strokeStyle = secondaryHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.fillStyle = secondaryHex;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const cx = 86 + c * 114;
        const cy = 84 + r * 108;
        ctx.beginPath();
        ctx.ellipse(cx - 10, cy, 8, 18, -0.5, 0, Math.PI * 2);
        ctx.ellipse(cx + 10, cy, 8, 18, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // plaid
    ctx.fillStyle = secondaryHex;
    ctx.globalAlpha = 0.28;
    for (let x = 40; x < w; x += 96) ctx.fillRect(x, 0, 28, h);
    for (let y = 36; y < h; y += 84) ctx.fillRect(0, y, w, 24);
    ctx.globalAlpha = 1.0;
  }

  // Border stitch frame
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Subtle textile noise grain
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rand() * w, rand() * h, 3, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWovenRugTexture(
  maxAnisotropy: number,
  primaryHex = '#C87D55',
  secondaryHex = '#EBDCC8'
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = secondaryHex;
  ctx.fillRect(0, 0, size, size);

  const rings = [
    { r: 124, c: primaryHex },
    { r: 108, c: secondaryHex },
    { r: 94, c: primaryHex },
    { r: 78, c: '#8BA28B' },
    { r: 60, c: secondaryHex },
    { r: 42, c: primaryHex },
    { r: 22, c: secondaryHex },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.c;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(84, 58, 38, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r - 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createHopscotchMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Soft woven slate-sky mat backing
  ctx.fillStyle = '#6E95B8';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#F5EFE2';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Hopscotch rows from bottom to top: [1], [2,3], [4], [5,6], [7], [8 semicircle]
  const boxes: Array<{ x: number; y: number; bw: number; bh: number; num: string; color: string }> = [
    { x: 86, y: 416, bw: 84, bh: 68, num: '1', color: '#F4D35E' },
    { x: 40, y: 340, bw: 84, bh: 68, num: '2', color: '#E8998D' },
    { x: 132, y: 340, bw: 84, bh: 68, num: '3', color: '#9CC5A1' },
    { x: 86, y: 264, bw: 84, bh: 68, num: '4', color: '#F2B880' },
    { x: 40, y: 188, bw: 84, bh: 68, num: '5', color: '#9CC5A1' },
    { x: 132, y: 188, bw: 84, bh: 68, num: '6', color: '#F4D35E' },
    { x: 86, y: 112, bw: 84, bh: 68, num: '7', color: '#E8998D' },
  ];

  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const b of boxes) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.bw, b.bh);
    ctx.strokeStyle = '#FAF7F0';
    ctx.lineWidth = 4;
    ctx.strokeRect(b.x, b.y, b.bw, b.bh);
    ctx.fillStyle = '#362B24';
    ctx.fillText(b.num, b.x + b.bw / 2, b.y + b.bh / 2 + 2);
  }

  // Top arch "8"
  ctx.fillStyle = '#C3B1E1';
  ctx.beginPath();
  ctx.arc(w / 2, 104, 64, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FAF7F0';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#362B24';
  ctx.fillText('8', w / 2, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldGlobeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Ocean
  ctx.fillStyle = '#5B9AC4';
  ctx.fillRect(0, 0, w, h);

  // Polar ice caps
  ctx.fillStyle = '#EEF5F8';
  ctx.fillRect(0, 0, w, 11);
  ctx.fillRect(0, h - 11, w, 11);

  // Stylized warm green & ochre landmasses
  const continents: Array<[number, number, number, number, number]> = [
    [52, 44, 24, 18, -0.3],
    [74, 82, 16, 24, 0.2],
    [132, 38, 22, 15, 0.1],
    [138, 70, 20, 24, -0.1],
    [182, 46, 32, 20, 0.15],
    [214, 88, 16, 12, -0.2],
  ];
  for (const [cx, cy, rx, ry, rot] of continents) {
    ctx.fillStyle = '#7BB66E';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#C9B476';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy - 2, rx * 0.45, ry * 0.4, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle lat/long grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1;
  for (let x = 32; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createChalkboardDoodleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = seededRand(811);

  // Deep slate-green board with chalk-dust smudges
  ctx.fillStyle = '#2F523E';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = 'rgba(235, 244, 236, 0.04)';
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 24 + rand() * 50, 12 + rand() * 24, rand(), 0, Math.PI * 2);
    ctx.fill();
  }

  // Chalk lessons: ABC & seed math
  ctx.fillStyle = 'rgba(250, 248, 240, 0.88)';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('A  B  C', 42, 72);

  ctx.fillStyle = 'rgba(248, 224, 142, 0.9)';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('2 + 3 = 5', 42, 142);

  // Cute chalk sunflower + hamster silhouette on right
  ctx.strokeStyle = 'rgba(248, 224, 142, 0.88)';
  ctx.lineWidth = 4;
  const sx = 356;
  const sy = 128;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * 32, sy + Math.sin(a) * 32, 12, 6, a, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232, 174, 108, 0.85)';
  ctx.beginPath();
  ctx.arc(sx, sy, 18, 0, Math.PI * 2);
  ctx.fill();

  // Chalk hamster doodle
  ctx.strokeStyle = 'rgba(250, 246, 238, 0.85)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(240, 212, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(216, 180, 11, 0, Math.PI * 2);
  ctx.arc(264, 180, 11, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

