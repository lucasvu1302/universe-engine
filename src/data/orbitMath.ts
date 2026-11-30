import type { Vector3 } from 'three';

export interface Vector3Like {
  x: number;
  y: number;
  z: number;
  set?(x: number, y: number, z: number): unknown;
}

export interface EllipticalOrbitParams {
  distance: number;
  speed: number;
  eccentricity?: number;
  inclinationDeg?: number;
  initialPhase?: number;
  perihelionLongitudeDeg?: number;
}

const DEG_TO_RAD = Math.PI / 180;

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD;
}

export function setVec3<T extends Vector3Like>(out: T, x: number, y: number, z: number): T {
  if (typeof out.set === 'function') {
    out.set(x, y, z);
  } else {
    out.x = x;
    out.y = y;
    out.z = z;
  }
  return out;
}

/**
 * Lightweight zero-dependency pure-math Vector3-compatible container so callers that omit `out`
 * can still chain `.normalize()`, `.multiplyScalar()`, `.distanceTo()`, `.applyAxisAngle()`, etc.
 * without pulling `three` into the `src/data` runtime graph.
 */
export class PureVec3 {
  public readonly isVector3 = true;
  public x: number;
  public y: number;
  public z: number;

  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  set(x: number, y: number, z: number): this {
    this.x = x;
    this.y = y;
    this.z = z;
    return this;
  }

  copy(v: Vector3Like): this {
    this.x = v.x;
    this.y = v.y;
    this.z = v.z;
    return this;
  }

  clone(): PureVec3 {
    return new PureVec3(this.x, this.y, this.z);
  }

  lengthSq(): number {
    return this.x * this.x + this.y * this.y + this.z * this.z;
  }

  length(): number {
    return Math.sqrt(this.lengthSq());
  }

  normalize(): this {
    const len = this.length();
    if (len > 0) {
      const inv = 1 / len;
      this.x *= inv;
      this.y *= inv;
      this.z *= inv;
    }
    return this;
  }

  multiplyScalar(s: number): this {
    this.x *= s;
    this.y *= s;
    this.z *= s;
    return this;
  }

  dot(v: Vector3Like): number {
    return this.x * v.x + this.y * v.y + this.z * v.z;
  }

  distanceTo(v: Vector3Like): number {
    const dx = this.x - v.x;
    const dy = this.y - v.y;
    const dz = this.z - v.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  lerp(v: Vector3Like, alpha: number): this {
    this.x += (v.x - this.x) * alpha;
    this.y += (v.y - this.y) * alpha;
    this.z += (v.z - this.z) * alpha;
    return this;
  }

  subVectors(a: Vector3Like, b: Vector3Like): this {
    this.x = a.x - b.x;
    this.y = a.y - b.y;
    this.z = a.z - b.z;
    return this;
  }

  applyAxisAngle(axis: Vector3Like, angle: number): this {
    const halfAngle = angle * 0.5;
    const s = Math.sin(halfAngle);
    const qx = axis.x * s;
    const qy = axis.y * s;
    const qz = axis.z * s;
    const qw = Math.cos(halfAngle);

    const x = this.x;
    const y = this.y;
    const z = this.z;

    const ix = qw * x + qy * z - qz * y;
    const iy = qw * y + qz * x - qx * z;
    const iz = qw * z + qx * y - qy * x;
    const iw = -qx * x - qy * y - qz * z;

    this.x = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    this.y = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    this.z = iz * qw + iw * -qz + ix * -qy - iy * -qx;
    return this;
  }
}

export function createPureVec3(x = 0, y = 0, z = 0): Vector3 {
  return new PureVec3(x, y, z) as unknown as Vector3;
}

/**
 * Computes Keplerian-approximated elliptical orbital coordinates at `time`,
 * writing directly into `target` with zero heap allocations.
 */
export function computeEllipticalOrbitPosition<T extends Vector3Like>(
  params: EllipticalOrbitParams,
  time: number,
  target: T
): T {
  const {
    distance,
    speed,
    eccentricity = 0.0,
    inclinationDeg = 0.0,
    initialPhase = 0.0,
    perihelionLongitudeDeg = 0.0,
  } = params;

  if (distance === 0 || speed === 0) {
    return setVec3(target, 0, 0, 0);
  }

  const angle = (time * speed * 0.1 + initialPhase) % (Math.PI * 2);
  const r = (distance * (1 - eccentricity * eccentricity)) / (1 + eccentricity * Math.cos(angle));
  const x = Math.cos(angle) * r;
  const z = Math.sin(angle) * r;

  const incRad = degToRad(inclinationDeg);
  const y = -z * Math.sin(incRad);
  const zTilted = z * Math.cos(incRad);

  if (perihelionLongitudeDeg !== 0) {
    const omegaRad = degToRad(perihelionLongitudeDeg);
    const cosO = Math.cos(omegaRad);
    const sinO = Math.sin(omegaRad);
    return setVec3(target, x * cosO + zTilted * sinO, y, -x * sinO + zTilted * cosO);
  }

  return setVec3(target, x, y, zTilted);
}

/**
 * Computes axial rotation angle around Y axis matching SimulationClock.calculateRotationAngle.
 */
export function computeAxialRotationAngle(rotationSpeed: number, time: number): number {
  return (time * rotationSpeed * 0.5) % (Math.PI * 2);
}
