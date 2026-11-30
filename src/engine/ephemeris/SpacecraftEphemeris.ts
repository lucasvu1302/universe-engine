import * as THREE from 'three';
import { CELESTIAL_BODIES } from '@/data/celestialData';
import { SimulationClock } from '@/engine/simulation/SimulationClock';

export type HistoricProbeId =
  | 'parker_solar_probe'
  | 'cassini_huygens'
  | 'new_horizons'
  | 'juno'
  | 'voyager_2'
  | 'europa_clipper'
  | 'hubble';

export const HISTORIC_PROBE_IDS: readonly HistoricProbeId[] = [
  'parker_solar_probe',
  'hubble',
  'juno',
  'europa_clipper',
  'cassini_huygens',
  'new_horizons',
  'voyager_2',
] as const;

export interface HistoricProbeTelemetry {
  id: HistoricProbeId;
  name: string;
  nameVi: string;
  agency: string;
  launchYear: number;
  targetRegion: string;
  targetRegionVi: string;
  distanceAU: number;
  speedKms: number;
  powerSource: 'Solar' | 'RTG';
  powerWatts: number;
  powerHealthPct: number;
  rtgTempC?: number;
  heatShieldTempC?: number;
  signalDelayMin: number;
  status: 'ACTIVE' | 'EN_ROUTE' | 'INTERSTELLAR' | 'GRAND_FINALE';
  description: string;
  descriptionVi: string;
  accentColor: string;
  parentBody: 'sun' | 'earth' | 'jupiter' | 'saturn';
}

interface ProbeStaticSpec {
  id: HistoricProbeId;
  name: string;
  nameVi: string;
  agency: string;
  launchYear: number;
  targetRegion: string;
  targetRegionVi: string;
  powerSource: 'Solar' | 'RTG';
  basePowerWatts: number;
  powerHealthPct: number;
  status: HistoricProbeTelemetry['status'];
  description: string;
  descriptionVi: string;
  accentColor: string;
  parentBody: HistoricProbeTelemetry['parentBody'];
}

export const HISTORIC_PROBE_SPECS: Record<HistoricProbeId, ProbeStaticSpec> = {
  parker_solar_probe: {
    id: 'parker_solar_probe',
    name: 'Parker Solar Probe',
    nameVi: 'Tàu Parker Solar Probe',
    agency: 'NASA',
    launchYear: 2018,
    targetRegion: 'Solar Corona (0.046 AU)',
    targetRegionVi: 'Nhật Hoa Mặt Trời (0.046 AU)',
    powerSource: 'Solar',
    basePowerWatts: 343,
    powerHealthPct: 98,
    status: 'ACTIVE',
    description:
      'Dives repeatedly through the Sun’s upper corona protected by a 11.4 cm carbon-composite thermal shield at up to 192 km/s.',
    descriptionVi:
      'Lao xuyên tầng nhật hoa Mặt Trời được bảo vệ bởi khiên nhiệt composite carbon dày 11,4 cm ở vận tốc kỷ lục tới 192 km/s.',
    accentColor: '#f59e0b',
    parentBody: 'sun',
  },
  hubble: {
    id: 'hubble',
    name: 'Hubble Space Telescope',
    nameVi: 'Kính Viễn Vọng Hubble',
    agency: 'NASA / ESA',
    launchYear: 1990,
    targetRegion: 'Low Earth Orbit (540 km)',
    targetRegionVi: 'Quỹ Đạo Trái Đất Thấp (540 km)',
    powerSource: 'Solar',
    basePowerWatts: 2800,
    powerHealthPct: 86,
    status: 'ACTIVE',
    description:
      '2.4-meter optical/UV space observatory operating in a 28.5° inclined LEO since 1990, delivering deep-field cosmology breakthroughs.',
    descriptionVi:
      'Đài thiên văn quang học/tử ngoại 2,4 m hoạt động ở quỹ đạo nghiêng 28,5° quanh Trái Đất từ năm 1990.',
    accentColor: '#38bdf8',
    parentBody: 'earth',
  },
  juno: {
    id: 'juno',
    name: 'Juno Polar Orbiter',
    nameVi: 'Tàu Quỹ Đạo Cực Juno',
    agency: 'NASA',
    launchYear: 2011,
    targetRegion: 'Jupiter Polar Orbit',
    targetRegionVi: 'Quỹ Đạo Cực Sao Mộc',
    powerSource: 'Solar',
    basePowerWatts: 435,
    powerHealthPct: 81,
    status: 'ACTIVE',
    description:
      'Tri-wing solar-powered probe mapping Jupiter’s deep gravitational field, polar cyclones, and magnetospheric aurora.',
    descriptionVi:
      'Tàu thăm dò ba cánh pin mặt trời lớn nhất từng tới Sao Mộc, lập bản đồ trường hấp dẫn sâu và cực quang vùng cực.',
    accentColor: '#fb923c',
    parentBody: 'jupiter',
  },
  europa_clipper: {
    id: 'europa_clipper',
    name: 'Europa Clipper',
    nameVi: 'Tàu Europa Clipper',
    agency: 'NASA',
    launchYear: 2024,
    targetRegion: 'Jovian Europa Corridor',
    targetRegionVi: 'Hành Lang Vệ Tinh Europa',
    powerSource: 'Solar',
    basePowerWatts: 700,
    powerHealthPct: 99,
    status: 'EN_ROUTE',
    description:
      'Radiation-hardened ice-penetrating radar explorer performing 49 close flybys of Europa’s subsurface ocean shell.',
    descriptionVi:
      'Tàu thám hiểm trang bị radar xuyên băng và vỏ chống bức xạ thực hiện 49 lượt bay sạt qua đại dương ngầm Europa.',
    accentColor: '#22d3ee',
    parentBody: 'jupiter',
  },
  cassini_huygens: {
    id: 'cassini_huygens',
    name: 'Cassini-Huygens',
    nameVi: 'Tàu Cassini-Huygens',
    agency: 'NASA / ESA / ASI',
    launchYear: 1997,
    targetRegion: 'Saturn Ring Plane (Grand Finale)',
    targetRegionVi: 'Vành Đai Sao Thổ (Grand Finale)',
    powerSource: 'RTG',
    basePowerWatts: 633,
    powerHealthPct: 74,
    status: 'GRAND_FINALE',
    description:
      'Flagship Saturn orbiter threading the narrow 2,400 km gap between Saturn’s cloud tops and D-ring powered by three Pu-238 RTGs.',
    descriptionVi:
      'Tàu thám hiểm chủ lực luồn qua khe hẹp giữa đỉnh mây Sao Thổ và vành đai D bằng 3 máy phát nhiệt điện đồng vị phóng xạ Pu-238.',
    accentColor: '#eab308',
    parentBody: 'saturn',
  },
  new_horizons: {
    id: 'new_horizons',
    name: 'New Horizons',
    nameVi: 'Tàu New Horizons',
    agency: 'NASA',
    launchYear: 2006,
    targetRegion: 'Kuiper Belt (60+ AU)',
    targetRegionVi: 'Vành Đai Kuiper (60+ AU)',
    powerSource: 'RTG',
    basePowerWatts: 185,
    powerHealthPct: 76,
    status: 'ACTIVE',
    description:
      'Fastest-launched planetary explorer crossing the Kuiper Belt after revealing Pluto’s nitrogen glaciers and Arrokoth.',
    descriptionVi:
      'Tàu thăm dò bay nhanh nhất qua hệ Pluto và tiếp tục khảo sát các thiên thể băng cổ đại trong vành đai Kuiper.',
    accentColor: '#c084fc',
    parentBody: 'sun',
  },
  voyager_2: {
    id: 'voyager_2',
    name: 'Voyager 2',
    nameVi: 'Tàu Voyager 2',
    agency: 'NASA',
    launchYear: 1977,
    targetRegion: 'Interstellar Medium (136 AU)',
    targetRegionVi: 'Không Gian Liên Sao (136 AU)',
    powerSource: 'RTG',
    basePowerWatts: 224,
    powerHealthPct: 47,
    status: 'INTERSTELLAR',
    description:
      'Only spacecraft to explore all four giant worlds, now sampling interstellar plasma beyond the heliopause toward Pavo.',
    descriptionVi:
      'Phi thuyền duy nhất từng viếng thăm cả 4 hành tinh khí-băng khổng lồ, hiện đang đo plasma liên sao vượt nhật mãn.',
    accentColor: '#a78bfa',
    parentBody: 'sun',
  },
};

export type ProbeBodyCenters = Partial<Record<'earth' | 'jupiter' | 'saturn', THREE.Vector3>>;

export class SpacecraftEphemeris {
  private static instance: SpacecraftEphemeris;

  private readonly scratchSunToEarth = new THREE.Vector3();
  private readonly scratchBaseL2 = new THREE.Vector3();
  private readonly scratchPerpRight = new THREE.Vector3();
  private readonly scratchPerpUp = new THREE.Vector3();
  private readonly scratchParentCenter = new THREE.Vector3();
  private readonly scratchProbePos = new THREE.Vector3();

  private constructor() {}

  public static getInstance(): SpacecraftEphemeris {
    if (!SpacecraftEphemeris.instance) {
      SpacecraftEphemeris.instance = new SpacecraftEphemeris();
    }
    return SpacecraftEphemeris.instance;
  }

  private resolvePlanetCenter(
    bodyId: 'earth' | 'jupiter' | 'saturn',
    simTime: number,
    out: THREE.Vector3,
    bodyCenters?: ProbeBodyCenters
  ): THREE.Vector3 {
    const provided = bodyCenters?.[bodyId];
    if (provided) {
      return out.copy(provided);
    }
    const body = CELESTIAL_BODIES[bodyId];
    if (!body) {
      return out.set(0, 0, 0);
    }
    return SimulationClock.calculateOrbitPosition(
      {
        distance: body.visualDistance,
        speed: body.orbitalSpeed,
        eccentricity: body.type === 'rocky' ? 0.04 : 0.01,
        inclinationDeg: body.orbitalInclinationDeg ?? 0.0,
      },
      simTime,
      out
    );
  }

  /**
   * Calculate live ISS position relative to Earth's center.
   * Inclination = 51.6 degrees, Period ~ 92.6 minutes.
   */
  public getISSPosition(simTime: number, earthCenter: THREE.Vector3, target = new THREE.Vector3()): THREE.Vector3 {
    const out = target;
    const orbitRadius = CELESTIAL_BODIES.earth.visualRadius + 1.15; // 420 km altitude
    const orbitalSpeed = 0.22; // Smooth cinematic LEO glide (~28.5s per orbit at 1x)
    const angle = simTime * orbitalSpeed + 2.35; // Start over sunlit blue Earth limb instead of midnight shadow
    const incRad = THREE.MathUtils.degToRad(51.6);

    const x = Math.cos(angle) * orbitRadius;
    const z = Math.sin(angle) * orbitRadius * Math.cos(incRad);
    const y = -Math.sin(angle) * orbitRadius * Math.sin(incRad);

    return out.set(earthCenter.x + x, earthCenter.y + y, earthCenter.z + z);
  }

  /**
   * Calculate James Webb Space Telescope (JWST) position at Sun-Earth L2 Halo Orbit.
   * 1.5 million km beyond Earth on anti-solar axis.
   */
  public getJWSTPosition(simTime: number, earthCenter: THREE.Vector3, target = new THREE.Vector3()): THREE.Vector3 {
    const out = target;
    // Vector from Sun (0, 0, 0) to Earth without allocating or cloning
    this.scratchSunToEarth.copy(earthCenter);
    if (this.scratchSunToEarth.lengthSq() > 0) {
      this.scratchSunToEarth.normalize();
    } else {
      this.scratchSunToEarth.set(1, 0, 0);
    }
    const l2Distance = 7.5; // Visual distance beyond Earth along anti-solar line

    // Halo orbit around L2 in the plane orthogonal to the Sun-Earth axis
    this.scratchPerpRight.set(-this.scratchSunToEarth.z, 0, this.scratchSunToEarth.x);
    if (this.scratchPerpRight.lengthSq() > 1e-6) {
      this.scratchPerpRight.normalize();
    } else {
      this.scratchPerpRight.set(0, 0, 1);
    }
    this.scratchPerpUp.crossVectors(this.scratchSunToEarth, this.scratchPerpRight).normalize();

    const haloRadius = 0.85;
    const haloAngle = simTime * 0.14;
    const cosH = Math.cos(haloAngle) * haloRadius;
    const sinH = Math.sin(haloAngle) * haloRadius;

    this.scratchBaseL2.copy(earthCenter).addScaledVector(this.scratchSunToEarth, l2Distance);
    return out
      .copy(this.scratchBaseL2)
      .addScaledVector(this.scratchPerpRight, cosH)
      .addScaledVector(this.scratchPerpUp, sinH);
  }

  /**
   * Backward-compatible alias to Voyager 1 position.
   */
  public getVoyagerPosition(target = new THREE.Vector3()): THREE.Vector3 {
    return this.getVoyager1Position(target);
  }

  /**
   * Calculate Voyager 1 position at ~163 AU heading towards Constellation Ophiuchus.
   */
  public getVoyager1Position(target = new THREE.Vector3()): THREE.Vector3 {
    const out = target;
    const distance = 420.0; // Scaled visual distance at edge of Solar System
    const ra = THREE.MathUtils.degToRad(261.0);
    const dec = THREE.MathUtils.degToRad(35.0);

    const x = distance * Math.cos(dec) * Math.cos(ra);
    const y = distance * Math.sin(dec);
    const z = distance * Math.cos(dec) * Math.sin(ra);

    return out.set(x, y, z);
  }

  /**
   * Calculate Voyager 2 position at ~136 AU heading towards Constellation Pavo.
   */
  public getVoyager2Position(target = new THREE.Vector3()): THREE.Vector3 {
    const out = target;
    const distance = 360.0;
    const ra = THREE.MathUtils.degToRad(300.0);
    const dec = THREE.MathUtils.degToRad(-48.0);

    const x = distance * Math.cos(dec) * Math.cos(ra);
    const y = distance * Math.sin(dec);
    const z = distance * Math.cos(dec) * Math.sin(ra);

    return out.set(x, y, z);
  }

  /**
   * Deterministic zero-allocation world coordinates for all 7 historic deep-space & orbital probes.
   */
  public getHistoricProbePosition(
    id: HistoricProbeId,
    simTime: number,
    target = new THREE.Vector3(),
    bodyCenters?: ProbeBodyCenters
  ): THREE.Vector3 {
    const out = target;
    switch (id) {
      case 'parker_solar_probe': {
        // High-eccentricity heliocentric dive grazing close to the Sun (r_peri ~ 21.2, r_apo ~ 54)
        const e = 0.44;
        const a = 37.6;
        const meanAnom = simTime * 0.42 + 0.65;
        const trueAnom = meanAnom + 2 * e * Math.sin(meanAnom) + 1.25 * e * e * Math.sin(2 * meanAnom);
        const r = (a * (1 - e * e)) / (1 + e * Math.cos(trueAnom));
        const inc = THREE.MathUtils.degToRad(3.4);
        const x = r * Math.cos(trueAnom);
        const zFlat = r * Math.sin(trueAnom);
        return out.set(x, zFlat * Math.sin(inc), zFlat * Math.cos(inc));
      }
      case 'hubble': {
        const earthCenter = this.resolvePlanetCenter('earth', simTime, this.scratchParentCenter, bodyCenters);
        const orbitRadius = CELESTIAL_BODIES.earth.visualRadius + 1.55;
        const angle = simTime * 0.19 + 0.8;
        const incRad = THREE.MathUtils.degToRad(28.5);
        return out.set(
          earthCenter.x + Math.cos(angle) * orbitRadius,
          earthCenter.y + Math.sin(angle) * orbitRadius * Math.sin(incRad),
          earthCenter.z + Math.sin(angle) * orbitRadius * Math.cos(incRad)
        );
      }
      case 'juno': {
        const jupCenter = this.resolvePlanetCenter('jupiter', simTime, this.scratchParentCenter, bodyCenters);
        const e = 0.35;
        const a = CELESTIAL_BODIES.jupiter.visualRadius + 5.8;
        const theta = simTime * 0.32 + 1.1;
        const r = (a * (1 - e * e)) / (1 + e * Math.cos(theta));
        // Polar 89-deg inclination over Jupiter's north/south poles
        const inc = THREE.MathUtils.degToRad(89.0);
        const lx = r * Math.cos(theta) * 0.65;
        const ly = r * Math.sin(theta) * Math.sin(inc);
        const lz = r * Math.sin(theta) * Math.cos(inc) + r * Math.cos(theta) * 0.4;
        return out.set(jupCenter.x + lx, jupCenter.y + ly, jupCenter.z + lz);
      }
      case 'europa_clipper': {
        const jupCenter = this.resolvePlanetCenter('jupiter', simTime, this.scratchParentCenter, bodyCenters);
        const europaDist = CELESTIAL_BODIES.europa?.visualDistance ?? 12.2;
        const e = 0.24;
        const a = europaDist + 1.6;
        const theta = simTime * 0.28 + 3.4;
        const r = (a * (1 - e * e)) / (1 + e * Math.cos(theta));
        const inc = THREE.MathUtils.degToRad(14.5);
        return out.set(
          jupCenter.x + r * Math.cos(theta),
          jupCenter.y + r * Math.sin(theta) * Math.sin(inc),
          jupCenter.z + r * Math.sin(theta) * Math.cos(inc)
        );
      }
      case 'cassini_huygens': {
        const satCenter = this.resolvePlanetCenter('saturn', simTime, this.scratchParentCenter, bodyCenters);
        const e = 0.28;
        const a = CELESTIAL_BODIES.saturn.visualRadius + 5.6;
        const theta = simTime * 0.36 + 2.1;
        const r = (a * (1 - e * e)) / (1 + e * Math.cos(theta));
        const inc = THREE.MathUtils.degToRad(62.0);
        return out.set(
          satCenter.x + r * Math.cos(theta),
          satCenter.y + r * Math.sin(theta) * Math.sin(inc),
          satCenter.z + r * Math.sin(theta) * Math.cos(inc)
        );
      }
      case 'new_horizons': {
        // Outbound Kuiper Belt cruise beyond Pluto toward Sagittarius
        const baseDist = 295.0 + Math.min(25, Math.abs(simTime) * 0.04);
        const ra = THREE.MathUtils.degToRad(288.0);
        const dec = THREE.MathUtils.degToRad(-20.0);
        const cosDec = Math.cos(dec);
        return out.set(
          baseDist * cosDec * Math.cos(ra),
          baseDist * Math.sin(dec),
          baseDist * cosDec * Math.sin(ra)
        );
      }
      case 'voyager_2':
        return this.getVoyager2Position(out);
    }
  }

  /**
   * Populates a deterministic orbital/cruise trail path for any of the 7 historic probes.
   */
  public getHistoricProbeTrail(
    id: HistoricProbeId,
    simTime: number,
    segments = 48,
    outPoints?: THREE.Vector3[],
    bodyCenters?: ProbeBodyCenters
  ): THREE.Vector3[] {
    const count = Math.max(8, segments);
    const pts: THREE.Vector3[] =
      outPoints && outPoints.length === count
        ? outPoints
        : Array.from({ length: count }, () => new THREE.Vector3());

    if (id === 'new_horizons' || id === 'voyager_2') {
      const tip = this.getHistoricProbePosition(id, simTime, this.scratchProbePos, bodyCenters);
      const tailRatio = id === 'voyager_2' ? 0.55 : 0.42;
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const scale = THREE.MathUtils.lerp(tailRatio, 1.0, t);
        pts[i].copy(tip).multiplyScalar(scale);
      }
      return pts;
    }

    // Periodic orbital span backward in time from simTime
    const spanSec =
      id === 'parker_solar_probe'
        ? (Math.PI * 2) / 0.42
        : id === 'hubble'
        ? (Math.PI * 2) / 0.19
        : id === 'juno'
        ? (Math.PI * 2) / 0.32
        : id === 'europa_clipper'
        ? (Math.PI * 2) / 0.28
        : (Math.PI * 2) / 0.36;

    // For planet-orbiting probes, keep the trail centered on the planet's live position at simTime
    // so the orbital ellipse stays anchored to the moving planet!
    if (id === 'hubble' || id === 'juno' || id === 'europa_clipper' || id === 'cassini_huygens') {
      const parentId = HISTORIC_PROBE_SPECS[id].parentBody as 'earth' | 'jupiter' | 'saturn';
      const liveCenter = this.resolvePlanetCenter(parentId, simTime, this.scratchBaseL2, bodyCenters);
      const lockedCenters: ProbeBodyCenters = { [parentId]: liveCenter };
      for (let i = 0; i < count; i++) {
        const sampleT = simTime - ((count - 1 - i) / (count - 1)) * spanSec;
        this.getHistoricProbePosition(id, sampleT, pts[i], lockedCenters);
      }
      return pts;
    }

    for (let i = 0; i < count; i++) {
      const sampleT = simTime - ((count - 1 - i) / (count - 1)) * spanSec;
      this.getHistoricProbePosition(id, sampleT, pts[i], bodyCenters);
    }
    return pts;
  }

  /**
   * Computes live deterministic telemetry (distance in AU, speed in km/s, power & signal delay) for a probe.
   */
  public getHistoricProbeTelemetry(id: HistoricProbeId, simTime: number): HistoricProbeTelemetry {
    const spec = HISTORIC_PROBE_SPECS[id];
    const pos = this.getHistoricProbePosition(id, simTime, this.scratchProbePos);
    const rUnits = pos.length();

    let distanceAU = 1.0;
    let speedKms = 29.8;
    let powerWatts = spec.basePowerWatts;
    let rtgTempC: number | undefined;
    let heatShieldTempC: number | undefined;

    switch (id) {
      case 'parker_solar_probe': {
        // Map visual radius 21..54 -> 0.046..0.73 AU
        const t = THREE.MathUtils.clamp((rUnits - 21.0) / 33.0, 0, 1);
        distanceAU = Number((0.046 + t * 0.68).toFixed(3));
        speedKms = Number((192.0 - t * 134.0).toFixed(1));
        heatShieldTempC = Math.round(1377 - t * 980);
        powerWatts = Math.round(spec.basePowerWatts * (0.92 + (1 - t) * 0.12));
        break;
      }
      case 'hubble': {
        distanceAU = 1.0;
        speedKms = 7.59;
        powerWatts = Math.round(spec.basePowerWatts * (0.94 + 0.06 * Math.sin(simTime * 0.19)));
        break;
      }
      case 'juno': {
        distanceAU = 5.204;
        speedKms = Number((57.8 - 18.0 * (0.5 + 0.5 * Math.sin(simTime * 0.32))).toFixed(1));
        powerWatts = Math.round(spec.basePowerWatts * 0.96);
        break;
      }
      case 'europa_clipper': {
        distanceAU = 5.204;
        speedKms = Number((34.2 + 4.5 * Math.cos(simTime * 0.28)).toFixed(1));
        powerWatts = Math.round(spec.basePowerWatts * 0.99);
        break;
      }
      case 'cassini_huygens': {
        distanceAU = 9.582;
        speedKms = Number((34.0 + 9.0 * (0.5 + 0.5 * Math.cos(simTime * 0.36))).toFixed(1));
        powerWatts = spec.basePowerWatts;
        rtgTempC = 212;
        break;
      }
      case 'new_horizons': {
        distanceAU = Number((60.4 + Math.max(0, simTime) * 0.002).toFixed(2));
        speedKms = 13.7;
        powerWatts = spec.basePowerWatts;
        rtgTempC = 178;
        break;
      }
      case 'voyager_2': {
        distanceAU = 136.2;
        speedKms = 15.37;
        powerWatts = spec.basePowerWatts;
        rtgTempC = 148;
        break;
      }
    }

    // 1 AU light-time = 8.317 minutes
    const signalDelayMin = Number((Math.max(0.002, Math.abs(distanceAU - 1.0) + (spec.parentBody === 'earth' ? 0.00003 : 0.12)) * 8.317).toFixed(2));

    return {
      id: spec.id,
      name: spec.name,
      nameVi: spec.nameVi,
      agency: spec.agency,
      launchYear: spec.launchYear,
      targetRegion: spec.targetRegion,
      targetRegionVi: spec.targetRegionVi,
      distanceAU,
      speedKms,
      powerSource: spec.powerSource,
      powerWatts,
      powerHealthPct: spec.powerHealthPct,
      rtgTempC,
      heatShieldTempC,
      signalDelayMin,
      status: spec.status,
      description: spec.description,
      descriptionVi: spec.descriptionVi,
      accentColor: spec.accentColor,
      parentBody: spec.parentBody,
    };
  }
}
