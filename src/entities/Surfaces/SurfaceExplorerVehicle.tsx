import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { AssetManager } from '@/engine/assets/AssetManager';

export type SurfaceVehicleMode = 'rover' | 'rotorcraft';

export interface RockLaserSample {
  worldId: string;
  x: number;
  z: number;
  elevationM: number;
  elements: string[];
  mineralName: string;
  mineralNameVi: string;
  albedo: number;
  surfaceTempC: number;
  hardnessMpa: number;
  timestamp: number;
}

export interface SurfaceExplorerTelemetry {
  mode: SurfaceVehicleMode;
  speedMs: number;
  altitudeM: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  rotorRpm: number;
  liftRatio: number;
  batteryPct: number;
  x: number;
  z: number;
  laserActive: boolean;
}

export interface SurfaceExplorerVehicleProps {
  worldId: string;
  mode: SurfaceVehicleMode;
  gravityG: number;
  atmosphericDensity: number; // e.g., 0 for vacuum, 0.015 Mars, 1.45 Titan, 65 Venus
  baseTempC: number;
  sampleHeight: (x: number, z: number) => number;
  onTelemetry?: (telemetry: SurfaceExplorerTelemetry) => void;
  onScanSample?: (sample: RockLaserSample) => void;
}

// Shared input state for touch/HUD controls (zero React re-render per frame)
const touchVehicleInput = {
  moveX: 0,
  moveY: 0,
  liftInput: 0,
  scanQueued: false,
};

export function setSurfaceVehicleTouchMove(x: number, y: number): void {
  touchVehicleInput.moveX = THREE.MathUtils.clamp(x, -1, 1);
  touchVehicleInput.moveY = THREE.MathUtils.clamp(y, -1, 1);
}

export function setSurfaceVehicleTouchLift(lift: number): void {
  touchVehicleInput.liftInput = THREE.MathUtils.clamp(lift, -1, 1);
}

export function triggerSurfaceVehicleLaserScan(): void {
  touchVehicleInput.scanQueued = true;
}

function buildRockSample(
  worldId: string,
  x: number,
  z: number,
  elevationM: number,
  baseTempC: number
): RockLaserSample {
  const hash = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  switch (worldId) {
    case 'venus':
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['SiO₂ 48%', 'FeO 12%', 'SO₃ 6%', 'TiO₂ 2%'],
        mineralName: hash > 0.5 ? 'Tholeiitic Basalt & Pyrite' : 'Anhydrite Crust',
        mineralNameVi: hash > 0.5 ? 'Đá Bazan Tholeiit & Pyrit' : 'Vỏ Khoáng Anhydrit',
        albedo: 0.14,
        surfaceTempC: baseTempC,
        hardnessMpa: 185,
        timestamp: Date.now(),
      };
    case 'io':
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['S₈ 44%', 'SO₂ 22%', 'MgO 19%', 'SiO₂ 15%'],
        mineralName: hash > 0.45 ? 'Native Sulfur & Silicate Lava' : 'Ultramafic Komatiite',
        mineralNameVi: hash > 0.45 ? 'Lưu Huỳnh Nguyên Chất & Dung Nham' : 'Đá Komatiite Siêu Mafic',
        albedo: 0.52,
        surfaceTempC: hash > 0.6 ? baseTempC + 280 : baseTempC,
        hardnessMpa: 64,
        timestamp: Date.now(),
      };
    case 'enceladus':
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['H₂O 91%', 'NaCl 4%', 'CO₂ 3%', 'NH₃ 2%'],
        mineralName: hash > 0.5 ? 'Cryogenic Brine Water Ice' : 'Carbonate Plume Salt',
        mineralNameVi: hash > 0.5 ? 'Băng Nước Muối Đại Dương Ngầm' : 'Muối Cacbonat Mạch Phun',
        albedo: 0.89,
        surfaceTempC: baseTempC,
        hardnessMpa: 11,
        timestamp: Date.now(),
      };
    case 'pluto':
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['N₂ 72%', 'CH₄ 18%', 'CO 7%', 'C₂H₆ 3%'],
        mineralName: hash > 0.5 ? 'Convecting Solid Nitrogen Ice' : 'Tholin Organic Regolith',
        mineralNameVi: hash > 0.5 ? 'Băng Nitơ Đối Lưu Rắn' : 'Bụi Hữu Cơ Tholin Đỏ',
        albedo: hash > 0.5 ? 0.68 : 0.24,
        surfaceTempC: baseTempC,
        hardnessMpa: 5,
        timestamp: Date.now(),
      };
    case 'mercury':
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['MgO 26%', 'SiO₂ 42%', 'Fe-Ni 18%', 'S 4%'],
        mineralName: hash > 0.5 ? 'Graphite-Rich Silicate Breccia' : 'Iron-Rich Impact Melt',
        mineralNameVi: hash > 0.5 ? 'Đá Dăm Silicat Giàu Than Chì' : 'Đá Nóng Chảy Va Chạm Giàu Sắt',
        albedo: 0.11,
        surfaceTempC: baseTempC,
        hardnessMpa: 210,
        timestamp: Date.now(),
      };
    case 'triton':
    default:
      return {
        worldId,
        x,
        z,
        elevationM,
        elements: ['N₂ 55%', 'H₂O 25%', 'CO₂ 12%', 'CH₄ 8%'],
        mineralName: hash > 0.5 ? 'Cantaloupe Water-Ice Crust' : 'Dark Nitrogen Geyser Soot',
        mineralNameVi: hash > 0.5 ? 'Vỏ Băng Dạng Vỏ Dưa Lưới' : 'Bồ Hóng Mạch Phun Nitơ',
        albedo: 0.72,
        surfaceTempC: baseTempC,
        hardnessMpa: 9,
        timestamp: Date.now(),
      };
  }
}

export const SurfaceExplorerVehicle: React.FC<SurfaceExplorerVehicleProps> = ({
  worldId,
  mode,
  gravityG,
  atmosphericDensity,
  baseTempC,
  sampleHeight,
  onTelemetry,
  onScanSample,
}) => {
  const rootRef = useRef<THREE.Group>(null);
  const roverGroupRef = useRef<THREE.Group>(null);
  const rotorGroupRef = useRef<THREE.Group>(null);
  const rotorTopRef = useRef<THREE.Group>(null);
  const rotorBotRef = useRef<THREE.Group>(null);
  const wheelsRef = useRef<Array<THREE.Mesh | null>>([null, null, null, null, null, null]);
  const laserBeamRef = useRef<THREE.Mesh>(null);
  const laserRingRef = useRef<THREE.Mesh>(null);

  const assets = useMemo(() => AssetManager.getInstance(), []);
  const kaptonGold = useMemo(() => assets.getKaptonFoilMap('gold'), [assets]);
  const hullMap = useMemo(() => assets.getAerospaceHullMap(), [assets]);
  const solarMap = useMemo(() => assets.getSolarArrayMap(), [assets]);

  // Persistent physics state (zero GC in useFrame)
  const phys = useRef({
    x: 0,
    y: 0.5,
    z: 2.5,
    vx: 0,
    vy: 0,
    vz: 0,
    heading: 0,
    pitch: 0,
    roll: 0,
    wheelAngle: 0,
    rotorRpm: 0,
    batteryPct: 100,
    laserTimer: 0,
    lastTelemetryMs: 0,
  });

  const keysRef = useRef<Set<string>>(new Set());
  const scratchNormal = useRef(new THREE.Vector3(0, 1, 0));
  const scratchForward = useRef(new THREE.Vector3());
  const scratchRight = useRef(new THREE.Vector3());
  const scratchMat = useRef(new THREE.Matrix4());
  const scratchQuat = useRef(new THREE.Quaternion());

  // Reset position cleanly on world change
  useEffect(() => {
    const startH = sampleHeight(0, 2.5);
    phys.current.x = 0;
    phys.current.z = 2.5;
    phys.current.y = startH + (mode === 'rotorcraft' ? 1.8 : 0.42);
    phys.current.vx = 0;
    phys.current.vy = 0;
    phys.current.vz = 0;
    phys.current.heading = 0;
    phys.current.laserTimer = 0;
  }, [worldId, sampleHeight, mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === 'f' || k === 'e') {
        touchVehicleInput.scanQueued = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => {
      keysRef.current.clear();
      touchVehicleInput.moveX = 0;
      touchVehicleInput.moveY = 0;
      touchVehicleInput.liftInput = 0;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    return () => {
      root?.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(Math.max(rawDelta, 0.001), 0.05);
    const p = phys.current;
    const keys = keysRef.current;

    const throttleKey =
      (keys.has('w') || keys.has('arrowup') ? 1 : 0) -
      (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const steerKey =
      (keys.has('a') || keys.has('arrowleft') ? 1 : 0) -
      (keys.has('d') || keys.has('arrowright') ? 1 : 0);
    const liftKey =
      (keys.has(' ') || keys.has('q') ? 1 : 0) -
      (keys.has('shift') || keys.has('c') ? 1 : 0);

    const throttle = THREE.MathUtils.clamp(throttleKey - touchVehicleInput.moveY, -1, 1);
    const steer = THREE.MathUtils.clamp(steerKey - touchVehicleInput.moveX, -1, 1);
    const liftCmd = THREE.MathUtils.clamp(liftKey + touchVehicleInput.liftInput, -1, 1);

    // Steering rotates heading smoothly
    const turnRate = mode === 'rover' ? 1.55 : 2.1;
    p.heading += steer * turnRate * dt;

    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);

    if (mode === 'rover') {
      const accel = 9.5;
      const targetVx = -sinH * throttle * 7.2;
      const targetVz = -cosH * throttle * 7.2;
      const damp = 1 - Math.exp(-accel * dt);
      p.vx = THREE.MathUtils.lerp(p.vx, targetVx, damp);
      p.vz = THREE.MathUtils.lerp(p.vz, targetVz, damp);
      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -72, 72);
      p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -72, 72);

      const groundY = sampleHeight(p.x, p.z);
      p.y = groundY + 0.42;
      p.vy = 0;

      // Finite difference slope normal (zero alloc)
      const eps = 0.6;
      const hL = sampleHeight(p.x - eps, p.z);
      const hR = sampleHeight(p.x + eps, p.z);
      const hD = sampleHeight(p.x, p.z - eps);
      const hU = sampleHeight(p.x, p.z + eps);
      scratchNormal.current.set(hL - hR, 2 * eps, hD - hU).normalize();

      scratchForward.current.set(-sinH, 0, -cosH);
      scratchRight.current.crossVectors(scratchForward.current, scratchNormal.current).normalize();
      scratchForward.current.crossVectors(scratchNormal.current, scratchRight.current).normalize();
      scratchMat.current.makeBasis(scratchRight.current, scratchNormal.current, scratchForward.current);
      scratchQuat.current.setFromRotationMatrix(scratchMat.current);

      const speed = Math.hypot(p.vx, p.vz);
      p.wheelAngle += (throttle >= 0 ? 1 : -1) * speed * dt * 2.8;
      p.rotorRpm = Math.max(0, p.rotorRpm - 1800 * dt);

      wheelsRef.current.forEach((w) => {
        if (w) w.rotation.x = p.wheelAngle;
      });
      p.pitch = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(scratchForward.current.y, -1, 1)));
      p.roll = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(scratchRight.current.y, -1, 1)));
    } else {
      // Coaxial Rotorcraft Lift Physics (scales aerodynamic lift with atmospheric density, augmented by cold-gas RCS on low-pressure worlds)
      const effectiveAtmo = Math.max(0.28, Math.min(2.2, Math.sqrt(Math.max(0.05, atmosphericDensity))));
      const targetRpm = 2200 + Math.max(0, liftCmd) * 650 + Math.abs(throttle) * 240;
      p.rotorRpm = THREE.MathUtils.lerp(p.rotorRpm, targetRpm, 1 - Math.exp(-5 * dt));

      const gAccel = Math.max(0.8, gravityG * 9.81);
      const hoverThrust = gAccel;
      const verticalAccel = liftCmd * (4.5 * effectiveAtmo + 3.2) + (hoverThrust - gAccel);
      p.vy = THREE.MathUtils.lerp(p.vy, liftCmd * 5.2, 1 - Math.exp(-4.0 * dt));
      void verticalAccel;

      const forwardSpeed = 12.5 * Math.min(1.4, effectiveAtmo + 0.35);
      p.vx = THREE.MathUtils.lerp(p.vx, -sinH * throttle * forwardSpeed, 1 - Math.exp(-3.2 * dt));
      p.vz = THREE.MathUtils.lerp(p.vz, -cosH * throttle * forwardSpeed, 1 - Math.exp(-3.2 * dt));

      p.x = THREE.MathUtils.clamp(p.x + p.vx * dt, -76, 76);
      p.z = THREE.MathUtils.clamp(p.z + p.vz * dt, -76, 76);

      const groundY = sampleHeight(p.x, p.z);
      const minFlyY = groundY + 0.9;
      const maxFlyY = groundY + 26.0;
      p.y = THREE.MathUtils.clamp(p.y + p.vy * dt, minFlyY, maxFlyY);
      if (p.y <= minFlyY + 0.02 && liftCmd === 0 && Math.abs(throttle) > 0.05) {
        p.y = THREE.MathUtils.lerp(p.y, groundY + 2.2, 1 - Math.exp(-2.5 * dt));
      }

      const bankPitch = -throttle * 0.22;
      const bankRoll = steer * 0.26;
      p.pitch = THREE.MathUtils.radToDeg(bankPitch);
      p.roll = THREE.MathUtils.radToDeg(bankRoll);

      scratchQuat.current.setFromEuler(new THREE.Euler(bankPitch, p.heading, bankRoll, 'YXZ'));

      const spinRad = (p.rotorRpm / 60) * Math.PI * 2 * dt;
      if (rotorTopRef.current) rotorTopRef.current.rotation.y += spinRad;
      if (rotorBotRef.current) rotorBotRef.current.rotation.y -= spinRad * 1.04;
    }

    if (rootRef.current) {
      rootRef.current.position.set(p.x, p.y, p.z);
      rootRef.current.quaternion.copy(scratchQuat.current);
    }
    if (roverGroupRef.current) {
      roverGroupRef.current.visible = mode === 'rover';
    }
    if (rotorGroupRef.current) {
      rotorGroupRef.current.visible = mode === 'rotorcraft';
    }

    // Rock-Laser Scan trigger & animation
    if (touchVehicleInput.scanQueued) {
      touchVehicleInput.scanQueued = false;
      p.laserTimer = 1.2;
      const targetX = p.x - sinH * 2.2;
      const targetZ = p.z - cosH * 2.2;
      const targetY = sampleHeight(targetX, targetZ);
      const sample = buildRockSample(worldId, targetX, targetZ, targetY, baseTempC);
      onScanSample?.(sample);
    }

    if (p.laserTimer > 0) {
      p.laserTimer = Math.max(0, p.laserTimer - dt);
    }
    const laserOn = p.laserTimer > 0;
    if (laserBeamRef.current) {
      laserBeamRef.current.visible = laserOn;
      if (laserOn) {
        laserBeamRef.current.scale.set(1, 1, 1 + 0.08 * Math.sin(p.laserTimer * 40));
      }
    }
    if (laserRingRef.current) {
      laserRingRef.current.visible = laserOn;
      if (laserOn) {
        const pulse = 0.7 + 0.5 * (1 - p.laserTimer / 1.2);
        laserRingRef.current.scale.setScalar(pulse);
      }
    }

    // Battery gentle drain & solar/RTG trickle recovery
    const draw = (Math.abs(throttle) * 0.4 + (mode === 'rotorcraft' ? 0.5 : 0.12) + (laserOn ? 0.6 : 0)) * dt;
    p.batteryPct = THREE.MathUtils.clamp(p.batteryPct - draw + 0.18 * dt, 12, 100);

    // Emit telemetry <= 12 Hz
    const now = performance.now();
    if (onTelemetry && now - p.lastTelemetryMs >= 85) {
      p.lastTelemetryMs = now;
      const groundY = sampleHeight(p.x, p.z);
      const headingDeg = ((THREE.MathUtils.radToDeg(-p.heading) % 360) + 360) % 360;
      onTelemetry({
        mode,
        speedMs: Number(Math.hypot(p.vx, p.vz).toFixed(2)),
        altitudeM: Number(Math.max(0, p.y - groundY).toFixed(2)),
        headingDeg: Math.round(headingDeg),
        pitchDeg: Math.round(p.pitch),
        rollDeg: Math.round(p.roll),
        rotorRpm: Math.round(p.rotorRpm),
        liftRatio: Number(Math.min(2.2, Math.max(0.25, atmosphericDensity)).toFixed(2)),
        batteryPct: Math.round(p.batteryPct),
        x: Number(p.x.toFixed(1)),
        z: Number(p.z.toFixed(1)),
        laserActive: laserOn,
      });
    }
  });

  const wheelPositions: Array<[number, number, number]> = [
    [-0.68, -0.18, -0.78],
    [0.68, -0.18, -0.78],
    [-0.72, -0.18, 0.0],
    [0.72, -0.18, 0.0],
    [-0.68, -0.18, 0.78],
    [0.68, -0.18, 0.78],
  ];

  return (
    <group ref={rootRef} name="surface-explorer-vehicle">
      {/* 1. 6-WHEEL ROCKER-BOGIE SCIENCE ROVER */}
      <group ref={roverGroupRef} visible={mode === 'rover'}>
        {/* Warm Electronics Box wrapped in Gold Kapton */}
        <mesh position={[0, 0.16, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.92, 0.36, 1.45]} />
          <meshStandardMaterial map={kaptonGold} metalness={0.86} roughness={0.28} />
        </mesh>
        {/* Top White Composite Deck */}
        <mesh position={[0, 0.36, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.98, 0.06, 1.5]} />
          <meshStandardMaterial map={hullMap} color="#f1f5f9" metalness={0.4} roughness={0.35} />
        </mesh>
        {/* Aft Finned MMRTG Power Source */}
        <mesh position={[0, 0.24, 0.88]} rotation={[0.35, 0, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.16, 0.18, 0.58, 12]} />
          <meshStandardMaterial color="#1e293b" emissive="#c2410c" emissiveIntensity={0.28} metalness={0.84} roughness={0.35} />
        </mesh>
        {/* Forward ChemCam Mast & Stereo NavCams */}
        <mesh position={[0.18, 0.72, -0.52]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.045, 0.055, 0.72, 10]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0.18, 1.08, -0.55]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.34, 0.16, 0.22]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.18, 1.08, -0.67]} rotation={[Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.05, 0.05, 0.04, 14]} />
          <meshStandardMaterial color="#06b6d4" emissive="#22d3ee" emissiveIntensity={1.1} />
        </mesh>
        {/* 6 Independent Articulated Titanium Wheels */}
        {wheelPositions.map(([wx, wy, wz], idx) => (
          <group key={idx} position={[wx, wy, wz]}>
            <mesh
              ref={(el) => {
                wheelsRef.current[idx] = el;
              }}
              rotation={[0, 0, Math.PI / 2]}
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.24, 0.24, 0.18, 16]} />
              <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 2. COAXIAL MARS/TITAN ROTORCRAFT (Dragonfly/Ingenuity Hybrid) */}
      <group ref={rotorGroupRef} visible={mode === 'rotorcraft'}>
        {/* Carbon-fiber Aerodynamic Fuselage */}
        <mesh position={[0, 0.08, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.68, 0.34, 1.28]} />
          <meshStandardMaterial map={hullMap} color="#e2e8f0" metalness={0.62} roughness={0.28} />
        </mesh>
        {/* Gold Kapton Thermal Belly & Solar Dorsal Strip */}
        <mesh position={[0, 0.26, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.56, 0.03, 1.1]} />
          <meshStandardMaterial map={solarMap} metalness={0.82} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.09, 0]} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.58, 0.08, 0.96]} />
          <meshStandardMaterial map={kaptonGold} metalness={0.9} roughness={0.25} />
        </mesh>
        {/* Twin Landing Skids */}
        {[-0.36, 0.36].map((sx, idx) => (
          <mesh key={idx} position={[sx, -0.34, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[0.06, 0.05, 1.15]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.35} />
          </mesh>
        ))}
        {/* Rotor Mast */}
        <mesh position={[0, 0.44, 0]} raycast={NOOP_RAYCAST}>
          <cylinderGeometry args={[0.05, 0.07, 0.42, 10]} />
          <meshStandardMaterial color="#334155" metalness={0.9} roughness={0.25} />
        </mesh>
        {/* Upper Coaxial Carbon Rotor */}
        <group ref={rotorTopRef} position={[0, 0.62, 0]}>
          <mesh raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.35, 0.02, 0.14]} />
            <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.25} />
          </mesh>
        </group>
        {/* Lower Counter-Rotating Carbon Rotor */}
        <group ref={rotorBotRef} position={[0, 0.48, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.15, 0.02, 0.14]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
        </group>
      </group>

      {/* 3. CHEMCAM ROCK-LASER SPECTROSCOPY BEAM (Zero Dynamic Lights) */}
      <mesh
        ref={laserBeamRef}
        position={[0.08, 0.28, -1.45]}
        rotation={[Math.PI / 3.1, 0, 0]}
        visible={false}
        raycast={NOOP_RAYCAST}
      >
        <cylinderGeometry args={[0.018, 0.045, 2.2, 8]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.88}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={laserRingRef}
        position={[0, -0.35, -2.2]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        raycast={NOOP_RAYCAST}
      >
        <ringGeometry args={[0.18, 0.34, 24]} />
        <meshBasicMaterial
          color="#34d399"
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
};

export default SurfaceExplorerVehicle;
