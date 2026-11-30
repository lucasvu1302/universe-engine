import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { CameraManager } from './CameraManager';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';

export interface GrandTourStep {
  id: string;
  bodyId: string;
  titleEn: string;
  titleVi: string;
  landmarkEn: string;
  landmarkVi: string;
  narrationEn: string;
  narrationVi: string;
  cameraOffsetMultiplier: [number, number, number];
  durationSec: number;
}

export const GRAND_TOUR_STEPS: GrandTourStep[] = [
  {
    id: 'tour-mercury',
    bodyId: 'mercury',
    titleEn: 'Mercury — Caloris & 3:2 Resonance',
    titleVi: 'Sao Thủy — Bồn Địa Caloris & Cộng Hưởng 3:2',
    landmarkEn: 'Caloris Basin & Scarps',
    landmarkVi: 'Bồn địa Caloris & Vách đứt gãy',
    narrationEn: 'Skim above Mercury’s scorched silicate crust and Caloris Basin at perihelion speed.',
    narrationVi: 'Lướt sát lớp vỏ silicat cháy nắng của Sao Thủy và bồn địa Caloris ở cận nhật.',
    cameraOffsetMultiplier: [2.4, 0.8, 2.2],
    durationSec: 10,
  },
  {
    id: 'tour-venus',
    bodyId: 'venus',
    titleEn: 'Venus — Super-Rotating Cloud Deck',
    titleVi: 'Sao Kim — Tầng Mây Siêu Quay 4 Ngày',
    landmarkEn: 'Aphrodite Terra & UV Y-Wave',
    landmarkVi: 'Cao nguyên Aphrodite & Sóng UV chữ Y',
    narrationEn: 'Glide over Venus’s sulfuric acid cloud bands whipping around the planet in four Earth days.',
    narrationVi: 'Bay qua tầng mây axit sunfuric siêu quay bốn ngày trên bầu trời Sao Kim.',
    cameraOffsetMultiplier: [2.5, 0.7, 2.4],
    durationSec: 10,
  },
  {
    id: 'tour-earth',
    bodyId: 'earth',
    titleEn: 'Earth — Pale Blue Oasis',
    titleVi: 'Trái Đất — Ốc Đảo Xanh Giữa Vũ Trụ',
    landmarkEn: 'Ocean Sunglint & Airglow Limb',
    landmarkVi: 'Lóa nắng đại dương & Vầng Airglow',
    narrationEn: 'Sweep along Earth’s sunlit terminator where ocean glint meets thin oxygen airglow.',
    narrationVi: 'Lướt dọc ranh giới ngày đêm Trái Đất với lóa nắng đại dương và quầng khí quyển xanh.',
    cameraOffsetMultiplier: [2.2, 0.6, 2.3],
    durationSec: 10,
  },
  {
    id: 'tour-mars',
    bodyId: 'mars',
    titleEn: 'Mars — Olympus Mons & Valles Marineris',
    titleVi: 'Sao Hỏa — Núi Lửa Olympus & Hẻm Vực Marineris',
    landmarkEn: 'Olympus Mons (21.9 km)',
    landmarkVi: 'Đỉnh Olympus Mons (21,9 km)',
    narrationEn: 'Fly past the towering shield volcano Olympus Mons and the 4,000 km Valles Marineris rift.',
    narrationVi: 'Vượt qua ngọn núi lửa khổng lồ Olympus Mons và khe nứt Valles Marineris dài 4.000 km.',
    cameraOffsetMultiplier: [2.4, 0.9, 2.1],
    durationSec: 10,
  },
  {
    id: 'tour-jupiter',
    bodyId: 'jupiter',
    titleEn: 'Jupiter — Great Red Spot & Io Plumes',
    titleVi: 'Sao Mộc — Vết Đỏ Lớn & Cột Phun Io',
    landmarkEn: 'Great Red Spot & Galilean Eclipses',
    landmarkVi: 'Vết Đỏ Lớn & Nhật thực Mặt trăng Galilean',
    narrationEn: 'Approach Jupiter’s turbulent belts, Great Red Spot anticyclone, and Io’s volcanic torus.',
    narrationVi: 'Tiếp cận các dải gió xoáy Vết Đỏ Lớn của Sao Mộc cùng vành plasma núi lửa từ Io.',
    cameraOffsetMultiplier: [2.3, 0.5, 2.6],
    durationSec: 11,
  },
  {
    id: 'tour-saturn',
    bodyId: 'saturn',
    titleEn: 'Saturn — Cassini Division & Polar Hexagon',
    titleVi: 'Sao Thổ — Khe Cassini & Lục Giác Cực Bắc',
    landmarkEn: 'Cassini Division & Hexagonal Jet',
    landmarkVi: 'Khe Cassini & Sóng Lục Giác Bắc Cực',
    narrationEn: 'Skim the icy Cassini Division and rise above Saturn’s persistent North Polar Hexagon.',
    narrationVi: 'Lướt ngang khe Cassini băng giá và vươn lên ngắm dòng tia lục giác tại Bắc cực Sao Thổ.',
    cameraOffsetMultiplier: [2.8, 1.35, 2.7],
    durationSec: 12,
  },
  {
    id: 'tour-uranus',
    bodyId: 'uranus',
    titleEn: 'Uranus — 98° Sideways Ice Giant',
    titleVi: 'Sao Thiên Vương — Thế Giới Nghiêng 98°',
    landmarkEn: 'Epsilon Ring & Polar Hood',
    landmarkVi: 'Vành Epsilon & Mũ Mù Cực',
    narrationEn: 'Inspect Uranus rolling sideways on its 97.77° axial tilt with dark narrow epsilon rings.',
    narrationVi: 'Quan sát Sao Thiên Vương lăn ngang với độ nghiêng trục 97,77° và hệ vành hẹp tối.',
    cameraOffsetMultiplier: [2.6, 1.0, 2.4],
    durationSec: 10,
  },
  {
    id: 'tour-neptune',
    bodyId: 'neptune',
    titleEn: 'Neptune — Supersonic Winds & Triton',
    titleVi: 'Sao Hải Vương — Gió Siêu Thanh & Triton',
    landmarkEn: 'Adams Ring Arcs & Triton Geysers',
    landmarkVi: 'Cung vành Adams & Mạch phun Nitơ Triton',
    narrationEn: 'Coast past Neptune’s cobalt methane storms, Adams ring arcs, and retrograde moon Triton.',
    narrationVi: 'Bay qua cơn bão metan xanh coban, cung vành Adams và vệ tinh quay ngược Triton.',
    cameraOffsetMultiplier: [2.5, 0.7, 2.5],
    durationSec: 10,
  },
  {
    id: 'tour-pluto',
    bodyId: 'dwarf_pluto',
    titleEn: 'Pluto & Charon — Sputnik Planitia Heart',
    titleVi: 'Pluto & Charon — Trái Tim Băng Nitơ Sputnik',
    landmarkEn: 'Sputnik Planitia & 20 Haze Layers',
    landmarkVi: 'Đồng bằng Sputnik & 20 Lớp Mù Xanh',
    narrationEn: 'Conclude the Grand Tour over Pluto’s nitrogen-ice heart and its binary partner Charon.',
    narrationVi: 'Khép lại Grand Tour bên trái tim băng nitơ Sputnik Planitia và hệ đôi Pluto–Charon.',
    cameraOffsetMultiplier: [3.1, 1.1, 2.8],
    durationSec: 11,
  },
];

export type GrandTourListener = (step: GrandTourStep, index: number, progress: number) => void;

export class PlanetaryGrandTourDirector {
  private static instance: PlanetaryGrandTourDirector;
  private currentIndex = 0;
  private stepElapsed = 0;
  private transitElapsed = 0;
  private hudSyncElapsed = 0;
  private scratchPos: THREE.Vector3 | null = null;
  private scratchTarget: THREE.Vector3 | null = null;
  private listeners = new Set<GrandTourListener>();

  private constructor() {}

  public static getInstance(): PlanetaryGrandTourDirector {
    if (!PlanetaryGrandTourDirector.instance) {
      PlanetaryGrandTourDirector.instance = new PlanetaryGrandTourDirector();
    }
    return PlanetaryGrandTourDirector.instance;
  }

  public subscribe(listener: GrandTourListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState(): void {
    const step = this.getCurrentStep();
    const progress = this.getProgress();
    this.listeners.forEach((fn) => fn(step, this.currentIndex, progress));
  }

  public getCurrentStep(): GrandTourStep {
    return GRAND_TOUR_STEPS[this.currentIndex] ?? GRAND_TOUR_STEPS[0];
  }

  public getCurrentIndex(): number {
    return this.currentIndex;
  }

  public getProgress(): number {
    const step = this.getCurrentStep();
    return Math.min(1, Math.max(0, this.stepElapsed / Math.max(1, step.durationSec)));
  }

  public isInTransit(): boolean {
    if (!usePlanetSandboxStore.getState().grandTourActive) return false;
    const cam = CameraManager.getInstance();
    return cam.camera !== null && cam.state === 'TRANSITIONING' && this.transitElapsed < 3.0;
  }

  public startTour(startIndex = 0): void {
    usePlanetSandboxStore.getState().setGrandTourActive(true);
    this.goToStop(startIndex);
  }

  public stopTour(): void {
    usePlanetSandboxStore.getState().setGrandTourActive(false);
    this.stepElapsed = 0;
    this.transitElapsed = 0;
    this.emitState();
  }

  public nextStop(): void {
    const next = (this.currentIndex + 1) % GRAND_TOUR_STEPS.length;
    this.goToStop(next);
  }

  public prevStop(): void {
    const prev = (this.currentIndex - 1 + GRAND_TOUR_STEPS.length) % GRAND_TOUR_STEPS.length;
    this.goToStop(prev);
  }

  public goToStop(index: number): void {
    const safeIdx = ((Math.trunc(index) % GRAND_TOUR_STEPS.length) + GRAND_TOUR_STEPS.length) % GRAND_TOUR_STEPS.length;
    this.currentIndex = safeIdx;
    this.stepElapsed = 0;
    this.transitElapsed = 0;
    this.flyToCurrentStop();
    this.emitState();
  }

  private ensureScratch(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    if (!this.scratchPos) this.scratchPos = new THREE.Vector3();
    if (!this.scratchTarget) this.scratchTarget = new THREE.Vector3();
    return { pos: this.scratchPos, target: this.scratchTarget };
  }

  private flyToCurrentStop(): void {
    const step = this.getCurrentStep();
    const cam = CameraManager.getInstance();
    if (!cam.camera) return;

    const { pos, target } = this.ensureScratch();
    const body = CELESTIAL_BODIES[step.bodyId];
    const radius = body?.visualRadius ?? 1.5;

    cam.getLiveBodyPosition(step.bodyId, target);
    pos.set(
      target.x + radius * step.cameraOffsetMultiplier[0],
      target.y + radius * step.cameraOffsetMultiplier[1],
      target.z + radius * step.cameraOffsetMultiplier[2]
    );
    cam.flyTo(pos.clone(), target.clone(), 2.2);
  }

  public update(delta: number): void {
    if (!usePlanetSandboxStore.getState().grandTourActive) return;
    const dt = Number.isFinite(delta) && delta > 0 ? Math.min(delta, 0.05) : 0;
    if (dt <= 0) return;

    const cam = CameraManager.getInstance();
    if (cam.camera !== null && cam.state === 'TRANSITIONING' && this.transitElapsed < 3.0) {
      this.transitElapsed += dt;
      this.stepElapsed = 0;
      this.hudSyncElapsed += dt;
      if (this.hudSyncElapsed >= 1 / 12) {
        this.hudSyncElapsed = 0;
        this.emitState();
      }
      return;
    }

    this.stepElapsed += dt;
    this.hudSyncElapsed += dt;

    const step = this.getCurrentStep();
    if (this.stepElapsed >= step.durationSec) {
      this.nextStop();
      return;
    }

    if (cam.camera && cam.state !== 'TRANSITIONING') {
      const { pos, target } = this.ensureScratch();
      const body = CELESTIAL_BODIES[step.bodyId];
      const radius = body?.visualRadius ?? 1.5;
      cam.getLiveBodyPosition(step.bodyId, target);
      const orbitAngle = this.stepElapsed * 0.14;
      const horiz = Math.hypot(step.cameraOffsetMultiplier[0], step.cameraOffsetMultiplier[2]) * radius;
      pos.set(
        target.x + Math.cos(orbitAngle) * horiz,
        target.y + radius * step.cameraOffsetMultiplier[1],
        target.z + Math.sin(orbitAngle) * horiz
      );
      cam.camera.position.lerp(pos, 1 - Math.exp(-2.2 * dt));
      cam.camera.lookAt(target);
    }

    if (this.hudSyncElapsed >= 1 / 12) {
      this.hudSyncElapsed = 0;
      this.emitState();
    }
  }
}
