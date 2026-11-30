import * as THREE from 'three';
import { PerformanceManager } from '@/engine/performance/PerformanceManager';

export interface PbrTextureCacheStats {
  size: number;
  hits: number;
  misses: number;
  keys: string[];
}

const pbrTextureCache = new Map<string, THREE.CanvasTexture>();
let cacheHits = 0;
let cacheMisses = 0;

/**
 * Returns live procedural PBR CanvasTexture cache telemetry for diagnostics.
 */
export function getPbrTextureCacheStats(): PbrTextureCacheStats {
  return {
    size: pbrTextureCache.size,
    hits: cacheHits,
    misses: cacheMisses,
    keys: Array.from(pbrTextureCache.keys()),
  };
}

PerformanceManager.getInstance().registerPbrCacheStatsProvider(getPbrTextureCacheStats);

function createLocalCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  cacheKey?: string
): THREE.CanvasTexture | null {
  if (cacheKey) {
    const cached = pbrTextureCache.get(cacheKey);
    if (cached) {
      cacheHits++;
      return cached;
    }
  }

  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  draw(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  if (cacheKey) {
    cacheMisses++;
    tex.userData.localOwned = false;
    tex.userData.sharedTemplate = true;
    pbrTextureCache.set(cacheKey, tex);
  } else {
    tex.userData.localOwned = true;
  }
  return tex;
}

/**
 * Generates offline brushed armor plating with micro-rivets, beveled panel seams, and tactical stripes.
 */
export function createArmorMetalTexture(
  baseHex: string,
  accentHex: string
): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);

      // Subtle directional brushed titanium grain
      for (let y = 0; y < s; y += 2) {
        const alpha = ((y * 37) % 13) * 0.006;
        ctx.fillStyle = y % 4 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.4})`;
        ctx.fillRect(0, y, s, 1);
      }

      // Panel grid seams & specular bevels
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, s - 16, s - 16);
      ctx.beginPath();
      ctx.moveTo(0, s * 0.5);
      ctx.lineTo(s, s * 0.5);
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, s);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(11, 11, s - 22, s - 22);

      // Tactical accent trim band
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(14, s * 0.82, s - 28, 12);
      ctx.globalAlpha = 1;

      // Corner micro-rivets
      const rivets = [
        [20, 20],
        [s - 20, 20],
        [20, s * 0.5 - 12],
        [s - 20, s * 0.5 - 12],
        [20, s * 0.5 + 12],
        [s - 20, s * 0.5 + 12],
        [20, s - 24],
        [s - 20, s - 24],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.7)';
        ctx.beginPath();
        ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(rx - 0.8, ry - 0.8, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1,
    true,
    `armor:${baseHex}:${accentHex}`
  );
}

/**
 * Generates woven silk/linen fabric texture with natural drape folds and brocade trim for realistic robes & coats.
 */
export function createFabricWeaveTexture(
  baseHex: string,
  trimHex: string
): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);

      // Soft vertical drape highlights & shadows
      for (let x = 0; x < s; x += 24) {
        const grad = ctx.createLinearGradient(x, 0, x + 24, 0);
        grad.addColorStop(0, 'rgba(0,0,0,0.14)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
        grad.addColorStop(1, 'rgba(0,0,0,0.14)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, 24, s);
      }

      // Fine cross-hatch weave threads
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      for (let y = 0; y < s; y += 4) {
        ctx.fillRect(0, y, s, 1);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < s; x += 4) {
        ctx.fillRect(x, 0, 1, s);
      }

      // Embroidered hem border
      ctx.fillStyle = trimHex;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(0, s - 26, s, 8);
      ctx.fillRect(0, s - 12, s, 4);
      ctx.globalAlpha = 1;
    },
    1,
    1,
    true,
    `fabric:${baseHex}:${trimHex}`
  );
}

/**
 * Generates weathered concentric granite temple courtyard tiles with an inlaid golden lotus mandala.
 */
export function createTempleStoneCourtyardTexture(): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    512,
    (ctx, s) => {
      const cx = s * 0.5;
      const cy = s * 0.5;

      const bgGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, s * 0.52);
      bgGrad.addColorStop(0, '#334155');
      bgGrad.addColorStop(0.45, '#1e293b');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, s, s);

      // Subtle stone mineral speckle
      for (let i = 0; i < 1800; i++) {
        const px = (i * 173 + (i % 7) * 31) % s;
        const py = (i * 251 + (i % 11) * 19) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(2,6,23,0.12)';
        ctx.fillRect(px, py, 2, 2);
      }

      // Concentric stone flagstone rings + radial joints
      const rings = [52, 96, 142, 188, 232];
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.lineWidth = 2.5;
      for (const r of rings) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        const segs = Math.max(8, Math.round(r / 11));
        for (let k = 0; k < segs; k++) {
          const a = (k / segs) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * Math.max(24, r - 44), cy + Math.sin(a) * Math.max(24, r - 44));
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          ctx.stroke();
        }
      }

      // Ceremonial granite stone avenues with golden borders
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.fillRect(cx - 26, 0, 52, s);
      ctx.fillRect(0, cy - 22, s, 44);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 26, 0, 52, s);

      // Subtle moss accents near outer flagstones
      for (let i = 0; i < 90; i++) {
        const a = (i * 2.3999) % (Math.PI * 2);
        const r = 135 + (i % 9) * 12;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }

      // Inlaid golden sacred center mandala
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.stroke();
      for (let p = 0; p < 12; p++) {
        const a = (p / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(a) * 33,
          cy + Math.sin(a) * 33,
          10,
          4.5,
          a,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }
    },
    1,
    1,
    true,
    'temple_courtyard'
  );
}

/**
 * Generates greyscale stone relief bump map (flagstone grooves + mineral grain).
 */
export function createStoneBumpTexture(): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1600; i++) {
        const px = (i * 193) % s;
        const py = (i * 271) % s;
        ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#646464';
        ctx.fillRect(px, py, 3, 2);
      }
      ctx.strokeStyle = '#333333';
      ctx.lineWidth = 3;
      for (let y = 0; y <= s; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }
      for (let row = 0; row < 4; row++) {
        const off = (row % 2) * 32;
        for (let x = off; x <= s; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, row * 64);
          ctx.lineTo(x, (row + 1) * 64);
          ctx.stroke();
        }
      }
    },
    3,
    3,
    false,
    'stone_bump'
  );
}

/**
 * Generates traditional East Asian curved ceramic pagoda roof shingle texture.
 */
export function createWoodRoofTileTexture(baseHex = '#b45309'): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);

      for (let row = 0; row < 8; row++) {
        const y = row * 32;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, y + 26, s, 6);
        for (let col = 0; col < 8; col++) {
          const x = col * 32;
          const g = ctx.createLinearGradient(x, y, x + 32, y);
          g.addColorStop(0, 'rgba(0,0,0,0.24)');
          g.addColorStop(0.45, 'rgba(255,235,170,0.22)');
          g.addColorStop(1, 'rgba(0,0,0,0.24)');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, 32, 27);
        }
      }
    },
    3,
    2,
    true,
    `wood_roof:${baseHex}`
  );
}

/**
 * Generates ornate crimson-and-gold lacquered wooden signboard plaque texture ("CHUA ANH SAO").
 */
export function createSanctuaryPlaqueTexture(text = 'CHÙA ÁNH SAO'): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    512,
    (ctx, s) => {
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(0, 0, s, s);

      // Ornate double gold lacquer border
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 14;
      ctx.strokeRect(18, 86, s - 36, s - 172);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.strokeRect(34, 102, s - 68, s - 204);

      // Subtle lotus corner flourishes
      for (const [cx, cy] of [
        [48, 116],
        [s - 48, 116],
        [48, s - 116],
        [s - 48, s - 116],
      ]) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 52px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, s * 0.5, s * 0.5);
    },
    1,
    1,
    true,
    `sanctuary_plaque:${text}`
  );
}

/**
 * Generates segmented organic alien exoskeleton carapace with glowing energy veins.
 */
export function createAlienChitinTexture(
  baseHex: string,
  veinHex: string
): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);

      // Overlapping chitinous scales
      for (let row = 0; row < 10; row++) {
        const y = row * 28;
        const offset = (row % 2) * 18;
        for (let col = -1; col < 9; col++) {
          const x = col * 36 + offset;
          ctx.fillStyle = row % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
          ctx.beginPath();
          ctx.arc(x, y, 18, 0, Math.PI);
          ctx.fill();
          ctx.strokeStyle = veinHex;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    },
    1,
    1,
    true,
    `alien_chitin:${baseHex}:${veinHex}`
  );
}

/**
 * Generates shimmering starlight lotus pond water with concentric ripples and aquatic caustics.
 */
export function createWaterRippleTexture(): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      const cx = s * 0.5;
      const cy = s * 0.5;
      const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, s * 0.52);
      grad.addColorStop(0, '#0891b2');
      grad.addColorStop(0.55, '#0e7490');
      grad.addColorStop(1, '#083344');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Soft caustic sparkles
      for (let i = 0; i < 240; i++) {
        const px = (i * 97 + (i % 5) * 23) % s;
        const py = (i * 139 + (i % 7) * 17) % s;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.beginPath();
        ctx.arc(px, py, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }

      // Concentric ripple rings around lotus clusters
      const centers = [
        [cx, cy],
        [cx - 48, cy - 36],
        [cx + 52, cy + 34],
      ];
      for (const [rx, ry] of centers) {
        for (let r = 12; r <= 68; r += 16) {
          ctx.strokeStyle = `rgba(125, 211, 252, ${0.32 - r * 0.003})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(rx, ry, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    },
    1,
    1,
    true,
    'water_ripple'
  );
}

/**
 * Generates bolted sci-fi orbital deck plating with tactical safety stripes.
 */
export function createHazardMetalFloorTexture(
  baseHex: string,
  stripeHex: string
): THREE.CanvasTexture | null {
  return createLocalCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, s, s);

      // Deck tiles
      const step = 64;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.6)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= s; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s);
        ctx.stroke();
      }
      for (let y = 0; y <= s; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
      }

      // Diagonal chevron safety trim along top & bottom edges
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, s, 18);
      ctx.rect(0, s - 18, s, 18);
      ctx.clip();
      ctx.fillStyle = stripeHex;
      for (let x = -s; x < s * 2; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x - 10, s);
        ctx.lineTo(x - 24, s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },
    2,
    2,
    true,
    `hazard_floor:${baseHex}:${stripeHex}`
  );
}
