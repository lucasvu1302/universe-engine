import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/scenes/SpaceGames/shared/CharacterModels';

const MAX_SPARKS = 160;
const MAX_FLASHES = 40;
const MAX_RINGS = 24;
const MAX_SLASHES = 28;
const MAX_HP_BARS = 32;

export interface HealthBarEntry {
  x: number;
  y: number;
  z: number;
  ratio: number;
  width?: number;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  r: number;
  g: number;
  b: number;
}

interface FlashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  r: number;
  g: number;
  b: number;
}

interface RingParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  r: number;
  g: number;
  b: number;
}

interface SlashParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  rotZ: number;
  life: number;
  maxLife: number;
  scale: number;
  r: number;
  g: number;
  b: number;
}

/**
 * Pooled zero-dynamic-light, zero-GC-churn 3D combat & ritual VFX system.
 * Uses 4 additive InstancedMesh layers with `frustumCulled={false}` and `NOOP_RAYCAST`.
 */
export class CombatVfxSystem {
  public readonly group = new THREE.Group();
  public shakeIntensity = 0;

  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly sparkMat: THREE.MeshBasicMaterial;
  private readonly sparksMesh: THREE.InstancedMesh;

  private readonly flashGeo: THREE.BufferGeometry;
  private readonly flashMat: THREE.MeshBasicMaterial;
  private readonly flashesMesh: THREE.InstancedMesh;

  private readonly ringGeo: THREE.BufferGeometry;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly ringsMesh: THREE.InstancedMesh;

  private readonly slashGeo: THREE.BufferGeometry;
  private readonly slashMat: THREE.MeshBasicMaterial;
  private readonly slashesMesh: THREE.InstancedMesh;

  private readonly hpBgGeo: THREE.BufferGeometry;
  private readonly hpBgMat: THREE.MeshBasicMaterial;
  private readonly hpBgMesh: THREE.InstancedMesh;

  private readonly hpFillGeo: THREE.BufferGeometry;
  private readonly hpFillMat: THREE.MeshBasicMaterial;
  private readonly hpFillMesh: THREE.InstancedMesh;

  private readonly sparks: SparkParticle[];
  private readonly flashes: FlashParticle[];
  private readonly rings: RingParticle[];
  private readonly slashes: SlashParticle[];

  private readonly _dummy: THREE.Object3D;
  private readonly _color: THREE.Color;
  private readonly _dir: THREE.Vector3;
  private readonly _up: THREE.Vector3;
  private readonly _quat: THREE.Quaternion;

  private sparkCursor = 0;
  private flashCursor = 0;
  private ringCursor = 0;
  private slashCursor = 0;
  private seed = 17;

  constructor() {
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._dir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._quat = new THREE.Quaternion();

    this.sparkGeo = new THREE.BoxGeometry(0.11, 0.42, 0.11);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.sparksMesh = new THREE.InstancedMesh(this.sparkGeo, this.sparkMat, MAX_SPARKS);
    this.sparksMesh.frustumCulled = false;
    this.sparksMesh.raycast = NOOP_RAYCAST;
    this.sparksMesh.count = 0;

    this.flashGeo = new THREE.IcosahedronGeometry(0.45, 0);
    this.flashMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.flashesMesh = new THREE.InstancedMesh(this.flashGeo, this.flashMat, MAX_FLASHES);
    this.flashesMesh.frustumCulled = false;
    this.flashesMesh.raycast = NOOP_RAYCAST;
    this.flashesMesh.count = 0;

    this.ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.ringsMesh = new THREE.InstancedMesh(this.ringGeo, this.ringMat, MAX_RINGS);
    this.ringsMesh.frustumCulled = false;
    this.ringsMesh.raycast = NOOP_RAYCAST;
    this.ringsMesh.count = 0;

    this.slashGeo = new THREE.TorusGeometry(0.65, 0.08, 6, 14, Math.PI * 0.95);
    this.slashMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.slashesMesh = new THREE.InstancedMesh(this.slashGeo, this.slashMat, MAX_SLASHES);
    this.slashesMesh.frustumCulled = false;
    this.slashesMesh.raycast = NOOP_RAYCAST;
    this.slashesMesh.count = 0;

    this.hpBgGeo = new THREE.PlaneGeometry(1.0, 0.14);
    this.hpBgMat = new THREE.MeshBasicMaterial({
      color: '#020617',
      transparent: true,
      opacity: 0.8,
      depthTest: false,
      depthWrite: false,
    });
    this.hpBgMesh = new THREE.InstancedMesh(this.hpBgGeo, this.hpBgMat, MAX_HP_BARS);
    this.hpBgMesh.frustumCulled = false;
    this.hpBgMesh.raycast = NOOP_RAYCAST;
    this.hpBgMesh.renderOrder = 10;
    this.hpBgMesh.count = 0;

    this.hpFillGeo = new THREE.PlaneGeometry(1.0, 0.09);
    this.hpFillMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.hpFillMesh = new THREE.InstancedMesh(this.hpFillGeo, this.hpFillMat, MAX_HP_BARS);
    this.hpFillMesh.frustumCulled = false;
    this.hpFillMesh.raycast = NOOP_RAYCAST;
    this.hpFillMesh.renderOrder = 11;
    this.hpFillMesh.count = 0;

    this.group.add(
      this.sparksMesh,
      this.flashesMesh,
      this.ringsMesh,
      this.slashesMesh,
      this.hpBgMesh,
      this.hpFillMesh
    );

    this.sparks = Array.from({ length: MAX_SPARKS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.4,
      scale: 1,
      r: 1,
      g: 1,
      b: 1,
    }));

    this.flashes = Array.from({ length: MAX_FLASHES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      life: 0,
      maxLife: 0.16,
      startScale: 1,
      endScale: 0.2,
      r: 1,
      g: 1,
      b: 1,
    }));

    this.rings = Array.from({ length: MAX_RINGS }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      life: 0,
      maxLife: 0.45,
      maxRadius: 4,
      r: 1,
      g: 1,
      b: 1,
    }));

    this.slashes = Array.from({ length: MAX_SLASHES }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      rotY: 0,
      rotZ: 0,
      life: 0,
      maxLife: 0.2,
      scale: 1,
      r: 1,
      g: 1,
      b: 1,
    }));
  }

  private rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private allocSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    scale: number,
    colorHex: string
  ): void {
    const p = this.sparks[this.sparkCursor];
    this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
    this._color.set(colorHex);
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.scale = scale;
    p.r = this._color.r;
    p.g = this._color.g;
    p.b = this._color.b;
  }

  private allocFlash(
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    maxLife: number,
    colorHex: string
  ): void {
    const f = this.flashes[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % MAX_FLASHES;
    this._color.set(colorHex);
    f.active = true;
    f.x = x;
    f.y = y;
    f.z = z;
    f.life = maxLife;
    f.maxLife = maxLife;
    f.startScale = startScale;
    f.endScale = endScale;
    f.r = this._color.r;
    f.g = this._color.g;
    f.b = this._color.b;
  }

  public spawnMuzzleFlash(x: number, y: number, z: number, colorHex = '#38bdf8', scale = 1.0): void {
    this.allocFlash(x, y, z, 0.9 * scale, 0.15 * scale, 0.11, colorHex);
    for (let i = 0; i < 3; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 4 + this.rand() * 4;
      this.allocSpark(
        x,
        y,
        z,
        Math.cos(a) * spd,
        (this.rand() - 0.3) * 3.5,
        Math.sin(a) * spd,
        0.16,
        0.65 * scale,
        colorHex
      );
    }
  }

  public spawnHitImpact(x: number, y: number, z: number, colorHex = '#fbbf24', heavy = false): void {
    this.allocFlash(x, y, z, heavy ? 1.45 : 0.95, 0.1, heavy ? 0.2 : 0.14, '#ffffff');
    const slash = this.slashes[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % MAX_SLASHES;
    this._color.set(colorHex);
    slash.active = true;
    slash.x = x;
    slash.y = y;
    slash.z = z;
    slash.rotY = this.rand() * Math.PI * 2;
    slash.rotZ = (this.rand() - 0.5) * 1.4;
    slash.life = heavy ? 0.24 : 0.16;
    slash.maxLife = slash.life;
    slash.scale = heavy ? 1.65 : 1.1;
    slash.r = this._color.r;
    slash.g = this._color.g;
    slash.b = this._color.b;

    const count = heavy ? 10 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.rand() * 0.45;
      const spd = (heavy ? 8 : 5.5) + this.rand() * 5;
      this.allocSpark(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.5 + this.rand() * 4.5,
        Math.sin(a) * spd,
        heavy ? 0.34 : 0.24,
        heavy ? 1.15 : 0.85,
        i % 2 === 0 ? colorHex : '#ffffff'
      );
    }
    if (heavy) {
      this.shakeIntensity = Math.min(0.42, Math.max(this.shakeIntensity, 0.16));
    }
  }

  public spawnExplosion(
    x: number,
    y: number,
    z: number,
    primaryHex = '#fb923c',
    isBoss = false
  ): void {
    this.allocFlash(x, y, z, isBoss ? 3.2 : 1.7, 0.2, isBoss ? 0.4 : 0.24, primaryHex);
    this.spawnShockwave(x, Math.max(0.14, y - 0.5), z, primaryHex, isBoss ? 10.5 : 4.2, isBoss ? 0.65 : 0.38);

    const sparkCount = isBoss ? 26 : 14;
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2 + this.rand() * 0.4;
      const elev = 2.0 + this.rand() * (isBoss ? 10.5 : 6.5);
      const spd = (isBoss ? 10 : 6.5) + this.rand() * 7;
      this.allocSpark(
        x,
        y,
        z,
        Math.cos(a) * spd,
        elev,
        Math.sin(a) * spd,
        isBoss ? 0.68 : 0.42,
        isBoss ? 1.55 : 1.05,
        i % 3 === 0 ? '#fde047' : primaryHex
      );
    }
    this.shakeIntensity = Math.min(0.42, Math.max(this.shakeIntensity, isBoss ? 0.38 : 0.14));
  }

  public spawnShockwave(
    x: number,
    y: number,
    z: number,
    colorHex = '#38bdf8',
    maxRadius = 5.0,
    duration = 0.45
  ): void {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    this._color.set(colorHex);
    r.active = true;
    r.x = x;
    r.y = y;
    r.z = z;
    r.life = duration;
    r.maxLife = duration;
    r.maxRadius = maxRadius;
    r.r = this._color.r;
    r.g = this._color.g;
    r.b = this._color.b;
  }

  public spawnContinuousSpark(x: number, y: number, z: number, colorHex = '#fbbf24'): void {
    for (let i = 0; i < 2; i++) {
      const a = this.rand() * Math.PI * 2;
      const spd = 2.2 + this.rand() * 3.8;
      this.allocSpark(
        x,
        y,
        z,
        Math.cos(a) * spd,
        1.8 + this.rand() * 3.4,
        Math.sin(a) * spd,
        0.28,
        0.72,
        i === 0 ? colorHex : '#ffffff'
      );
    }
  }

  public update(dtRaw: number): void {
    const dt = Math.min(Math.max(dtRaw, 0.001), 0.05);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.8);

    // 1. Update Sparks
    let activeSparks = 0;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = this.sparks[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const drag = Math.exp(-3.4 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy -= 9.8 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = Math.max(0, p.life / p.maxLife);
      this._dir.set(p.vx, p.vy, p.vz);
      const spd = this._dir.length();
      if (spd > 0.01) {
        this._dir.divideScalar(spd);
        this._quat.setFromUnitVectors(this._up, this._dir);
      } else {
        this._quat.identity();
      }
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.quaternion.copy(this._quat);
      const streak = 0.7 + Math.min(2.2, spd * 0.14);
      this._dummy.scale.set(p.scale * t, p.scale * streak * t, p.scale * t);
      this._dummy.updateMatrix();
      this.sparksMesh.setMatrixAt(activeSparks, this._dummy.matrix);
      this._color.setRGB(p.r * t * 2.6, p.g * t * 2.6, p.b * t * 2.6);
      this.sparksMesh.setColorAt(activeSparks, this._color);
      activeSparks++;
    }
    this.sparksMesh.count = activeSparks;
    this.sparksMesh.instanceMatrix.needsUpdate = true;
    if (this.sparksMesh.instanceColor) this.sparksMesh.instanceColor.needsUpdate = true;

    // 2. Update Flashes
    let activeFlashes = 0;
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = this.flashes[i];
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      const ratio = 1 - f.life / f.maxLife;
      const s = f.startScale + (f.endScale - f.startScale) * ratio;
      this._dummy.position.set(f.x, f.y, f.z);
      this._dummy.rotation.set(ratio * 2.2, ratio * 3.1, 0);
      this._dummy.scale.setScalar(s);
      this._dummy.updateMatrix();
      this.flashesMesh.setMatrixAt(activeFlashes, this._dummy.matrix);
      const bright = Math.max(0, f.life / f.maxLife) * 2.6;
      this._color.setRGB(f.r * bright, f.g * bright, f.b * bright);
      this.flashesMesh.setColorAt(activeFlashes, this._color);
      activeFlashes++;
    }
    this.flashesMesh.count = activeFlashes;
    this.flashesMesh.instanceMatrix.needsUpdate = true;
    if (this.flashesMesh.instanceColor) this.flashesMesh.instanceColor.needsUpdate = true;

    // 3. Update Shockwave Rings
    let activeRings = 0;
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      const progress = 1 - r.life / r.maxLife;
      const rad = Math.max(0.2, r.maxRadius * progress);
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(rad, 1, rad);
      this._dummy.updateMatrix();
      this.ringsMesh.setMatrixAt(activeRings, this._dummy.matrix);
      const fade = Math.max(0, 1 - progress) * 2.2;
      this._color.setRGB(r.r * fade, r.g * fade, r.b * fade);
      this.ringsMesh.setColorAt(activeRings, this._color);
      activeRings++;
    }
    this.ringsMesh.count = activeRings;
    this.ringsMesh.instanceMatrix.needsUpdate = true;
    if (this.ringsMesh.instanceColor) this.ringsMesh.instanceColor.needsUpdate = true;

    // 4. Update Hit Slash Flares
    let activeSlashes = 0;
    for (let i = 0; i < MAX_SLASHES; i++) {
      const sl = this.slashes[i];
      if (!sl.active) continue;
      sl.life -= dt;
      if (sl.life <= 0) {
        sl.active = false;
        continue;
      }
      const progress = 1 - sl.life / sl.maxLife;
      const fade = (1 - progress) * 2.4;
      this._dummy.position.set(sl.x, sl.y, sl.z);
      this._dummy.rotation.set(0, sl.rotY, sl.rotZ);
      this._dummy.scale.setScalar(sl.scale * (0.8 + progress * 0.65));
      this._dummy.updateMatrix();
      this.slashesMesh.setMatrixAt(activeSlashes, this._dummy.matrix);
      this._color.setRGB(sl.r * fade, sl.g * fade, sl.b * fade);
      this.slashesMesh.setColorAt(activeSlashes, this._color);
      activeSlashes++;
    }
    this.slashesMesh.count = activeSlashes;
    this.slashesMesh.instanceMatrix.needsUpdate = true;
    if (this.slashesMesh.instanceColor) this.slashesMesh.instanceColor.needsUpdate = true;
  }

  /**
   * Renders crisp camera-facing floating 3D HP bars above enemies/monsters without extra DOM overlays.
   */
  public updateHealthBars(entries: HealthBarEntry[], cameraQuat: THREE.Quaternion): void {
    const count = Math.min(entries.length, MAX_HP_BARS);
    for (let i = 0; i < count; i++) {
      const e = entries[i];
      const w = e.width ?? 1.3;
      const ratio = Math.max(0, Math.min(1, e.ratio));

      this._dummy.position.set(e.x, e.y, e.z);
      this._dummy.quaternion.copy(cameraQuat);
      this._dummy.scale.set(w, 1, 1);
      this._dummy.updateMatrix();
      this.hpBgMesh.setMatrixAt(i, this._dummy.matrix);

      // Anchor left edge cleanly as HP depletes
      this._dir.set(-(1 - ratio) * w * 0.46, 0, 0.015).applyQuaternion(cameraQuat);
      this._dummy.position.set(e.x + this._dir.x, e.y + this._dir.y, e.z + this._dir.z);
      this._dummy.quaternion.copy(cameraQuat);
      this._dummy.scale.set(Math.max(0.02, (w - 0.06) * ratio), 1, 1);
      this._dummy.updateMatrix();
      this.hpFillMesh.setMatrixAt(i, this._dummy.matrix);

      if (ratio > 0.5) {
        this._color.setRGB(0.25, 1.5, 0.75);
      } else if (ratio > 0.25) {
        this._color.setRGB(1.8, 1.25, 0.15);
      } else {
        this._color.setRGB(1.9, 0.25, 0.35);
      }
      this.hpFillMesh.setColorAt(i, this._color);
    }
    this.hpBgMesh.count = count;
    this.hpFillMesh.count = count;
    this.hpBgMesh.instanceMatrix.needsUpdate = true;
    this.hpFillMesh.instanceMatrix.needsUpdate = true;
    if (this.hpFillMesh.instanceColor) this.hpFillMesh.instanceColor.needsUpdate = true;
  }

  public getShakeOffset(timeSec: number, out: THREE.Vector3): THREE.Vector3 {
    if (this.shakeIntensity <= 0.002) {
      return out.set(0, 0, 0);
    }
    return out.set(
      Math.sin(timeSec * 57) * this.shakeIntensity,
      Math.cos(timeSec * 49) * this.shakeIntensity * 0.7,
      Math.sin(timeSec * 63) * this.shakeIntensity * 0.5
    );
  }

  public getActiveCounts(): { sparks: number; flashes: number; rings: number; slashes: number } {
    let sparks = 0;
    for (const p of this.sparks) if (p.active) sparks++;
    let flashes = 0;
    for (const f of this.flashes) if (f.active) flashes++;
    let rings = 0;
    for (const r of this.rings) if (r.active) rings++;
    let slashes = 0;
    for (const s of this.slashes) if (s.active) slashes++;
    return { sparks, flashes, rings, slashes };
  }

  public clear(): void {
    this.shakeIntensity = 0;
    for (const p of this.sparks) p.active = false;
    for (const f of this.flashes) f.active = false;
    for (const r of this.rings) r.active = false;
    for (const s of this.slashes) s.active = false;
    this.sparksMesh.count = 0;
    this.flashesMesh.count = 0;
    this.ringsMesh.count = 0;
    this.slashesMesh.count = 0;
    this.hpBgMesh.count = 0;
    this.hpFillMesh.count = 0;
  }

  public dispose(): void {
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.flashGeo.dispose();
    this.flashMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
    this.slashGeo.dispose();
    this.slashMat.dispose();
    this.hpBgGeo.dispose();
    this.hpBgMat.dispose();
    this.hpFillGeo.dispose();
    this.hpFillMat.dispose();
  }
}
