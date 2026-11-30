import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Sun } from '@/entities/Sun/Sun';
import { Planet } from '@/entities/Planet/Planet';
import { OrbitLine } from '@/entities/Orbits/OrbitLine';
import { AsteroidBelt } from '@/entities/Asteroids/AsteroidBelt';
import { StarField } from '@/entities/StarField/StarField';
import { BlackHole } from '@/entities/BlackHole/BlackHole';
import { Wormhole } from '@/entities/Wormhole/Wormhole';
import { Pulsar } from '@/entities/Pulsar/Pulsar';
import { ISSCupola } from '@/entities/Spacecraft/ISSCupola';
import { JWST } from '@/entities/Spacecraft/JWST';
import { Voyager } from '@/entities/Spacecraft/Voyager';
import { MeteorImpact } from '@/entities/Impacts/MeteorImpact';
import { TidalDisruption } from '@/entities/Impacts/TidalDisruption';
import { Supernova } from '@/entities/Impacts/Supernova';
import { CelestialOverlay } from '@/entities/Constellations/CelestialOverlay';
import { SolarStormAurora } from '@/entities/Phenomena/SolarStormAurora';
import { HohmannMissionOverlay } from '@/entities/Missions/HohmannMissionOverlay';
import { CometsLayer } from '@/entities/Comets/CometsLayer';
import { DwarfPlanetsLayer } from '@/entities/DwarfPlanets/DwarfPlanetsLayer';
import { MultiSpectralOverlay } from '@/entities/Phenomena/MultiSpectralOverlay';
import { AlignmentSightlinesOverlay } from '@/entities/Orbits/AlignmentSightlinesOverlay';
import { LightSpeedWavefrontOverlay } from '@/entities/Phenomena/LightSpeedWavefrontOverlay';
import { InterstellarInjectorOverlay } from '@/entities/Orbits/InterstellarInjectorOverlay';
import { ActiveTargetReticle } from '@/entities/Planet/ActiveTargetReticle';
import { TrojanKuiperLayer } from '@/entities/Asteroids/TrojanKuiperLayer';
import { PlanetaryMagnetospheresOverlay } from '@/entities/Phenomena/PlanetaryMagnetospheresOverlay';
import { HistoricProbesLayer } from '@/entities/Spacecraft/HistoricProbesLayer';
import { BarycenterMarkerLayer } from '@/entities/Orbits/BarycenterMarkerLayer';
import { JovianFluxTubeOverlay } from '@/entities/Phenomena/JovianFluxTubeOverlay';
import { SolarEvolutionTimelineLayer } from '@/scenes/SolarSystem/SolarEvolutionTimelineLayer';
import { ParkerSpiralOverlay } from '@/entities/Sun/ParkerSpiralOverlay';
import { GravityAssistOverlay } from '@/entities/Missions/GravityAssistOverlay';
import { computeSolarCycleState } from '@/simulation/heliophysics/SolarHelioPhysics';
import { CELESTIAL_BODIES, PLANET_KEYS } from '@/data/celestialData';
import {
  computeJ2000VisualPosition,
  J2000_ORBITAL_ELEMENTS,
} from '@/simulation/ephemeris/EphemerisJ2000Physics';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { CameraManager } from '@/engine/camera/CameraManager';
import { PlanetaryGrandTourDirector } from '@/engine/camera/PlanetaryGrandTourDirector';

interface SolarSystemSceneProps {
  onSelectPlanet: (id: string) => void;
  onFocusPlanet: (id: string) => void;
  onEnterWormhole: () => void;
  omitStarField?: boolean;
}

export const SolarSystemScene: React.FC<SolarSystemSceneProps> = ({
  onSelectPlanet,
  onFocusPlanet,
  onEnterWormhole,
  omitStarField = false,
}) => {
  const selectedTarget = useAppStore((state) => state.targetId);
  const activeMeteor = useAppStore((state) => state.activeMeteor);
  const setActiveMeteor = useAppStore((state) => state.setActiveMeteor);
  const activeTidal = useAppStore((state) => state.activeTidal);
  const setActiveTidal = useAppStore((state) => state.setActiveTidal);
  const activeSupernova = useAppStore((state) => state.activeSupernova);
  const setActiveSupernova = useAppStore((state) => state.setActiveSupernova);
  const solarStormActive = useAppStore((state) => state.solarStormActive);
  const missionPlannerOpen = useAppStore((state) => state.missionPlannerOpen);
  const missionGravityAssist = useAppStore((state) => state.missionGravityAssist);
  const slingshotPresetId = useAppStore((state) => state.slingshotPresetId);
  const slingshotFlybyAltitudeRadii = useAppStore((state) => state.slingshotFlybyAltitudeRadii);
  const slingshotTabActive = useAppStore((state) => state.slingshotTabActive);
  const skyCoordGridMode = useAppStore((state) => state.skyCoordGridMode);
  const precessionYear = useAppStore((state) => state.precessionYear);
  const showPrecessionTrail = useAppStore((state) => state.showPrecessionTrail);
  const alignmentObservatoryOpen = useAppStore((state) => state.alignmentObservatoryOpen);
  const scienceMode = useAppStore((state) => state.scienceMode);
  const lightSpeedDsnOpen = useAppStore((state) => state.lightSpeedDsnOpen);
  const showProbeTrails = useAppStore((state) => state.showProbeTrails);
  const selectedProbeId = useAppStore((state) => state.selectedProbeId);
  const setSelectedProbeId = useAppStore((state) => state.setSelectedProbeId);
  const setPovLockedProbeId = useAppStore((state) => state.setPovLockedProbeId);
  const tabletopActive = useAppStore((state) => state.webXrTabletopPreview || state.webXrOpen);

  const j2000EpochEnabled = usePlanetSandboxStore((s) => s.j2000EpochEnabled);
  const epochYear = usePlanetSandboxStore((s) => s.epochYear);
  const epochDayOfYear = usePlanetSandboxStore((s) => s.epochDayOfYear);
  const sandboxBodies = usePlanetSandboxStore((s) => s.bodies);
  const solarEvolutionEra = usePlanetSandboxStore((s) => s.solarEvolutionEra);
  const showMechanicsOverlay = usePlanetSandboxStore((s) => s.showMechanicsOverlay);
  const solarChannel = usePlanetSandboxStore((s) => s.solarChannel);
  const solarCutawayAngleDeg = usePlanetSandboxStore((s) => s.solarCutawayAngleDeg);
  const solarHelioPMode = usePlanetSandboxStore((s) => s.solarHelioPMode);
  const solarCycleYear = usePlanetSandboxStore((s) => s.solarCycleYear);
  const parkerSpiralEnabled = usePlanetSandboxStore((s) => s.parkerSpiralEnabled);
  const solarWindSpeedKms = usePlanetSandboxStore((s) => s.solarWindSpeedKms);
  const hcsTiltDeg = usePlanetSandboxStore((s) => s.hcsTiltDeg);

  const solarCycleState = useMemo(
    () => computeSolarCycleState({ epochYear, solarCycleYear }),
    [epochYear, solarCycleYear]
  );

  const j2000OrbitPaths = useMemo(() => {
    if (!j2000EpochEnabled) return null;
    const paths: Record<string, THREE.Vector3[]> = {};
    const segments = 256;
    for (const key of PLANET_KEYS) {
      const body = CELESTIAL_BODIES[key];
      const periodDays = J2000_ORBITAL_ELEMENTS[key]?.periodDays ?? body.orbitalPeriodDays ?? 365.25;
      const distScale = sandboxBodies[key]?.orbitalDistanceScale ?? 1.0;
      const scaledDist = body.visualDistance * distScale;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < segments; i++) {
        const daySample = epochDayOfYear + (i / segments) * periodDays;
        pts.push(
          computeJ2000VisualPosition(key, epochYear, daySample, scaledDist, new THREE.Vector3())
        );
      }
      if (pts.length > 0) {
        pts.push(pts[0].clone());
      }
      paths[key] = pts;
    }
    return paths;
  }, [j2000EpochEnabled, epochYear, epochDayOfYear, sandboxBodies]);

  const earthPosRef = useRef(new THREE.Vector3());
  const jupiterPosRef = useRef(new THREE.Vector3());
  const jupiterFluxGroupRef = useRef<THREE.Group>(null);
  const ioPosRef = useRef(new THREE.Vector3());
  const solarGroupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const cam = CameraManager.getInstance();
    cam.getLiveBodyPosition('earth', earthPosRef.current);
    cam.getLiveBodyPosition('jupiter', jupiterPosRef.current);
    cam.getLiveBodyPosition('io', ioPosRef.current);
    ioPosRef.current.sub(jupiterPosRef.current);

    if (jupiterFluxGroupRef.current) {
      jupiterFluxGroupRef.current.position.copy(jupiterPosRef.current);
    }

    PlanetaryGrandTourDirector.getInstance().update(delta);
  }, -1);

  useFrame(() => {
    const solarGroup = solarGroupRef.current;
    if (!solarGroup) return;

    const blend = CameraManager.getInstance().galaxyBlend;
    if (blend <= 0.001) {
      solarGroup.visible = true;
      solarGroup.scale.setScalar(1);
    } else if (blend >= 0.58) {
      solarGroup.visible = false;
    } else {
      solarGroup.visible = true;
      const t = blend / 0.58;
      const s = t * t * (3 - 2 * t);
      solarGroup.scale.setScalar(Math.max(0.015, Math.pow(1 - s, 2.2)));
    }
  });

  const showBarycenter =
    showMechanicsOverlay ||
    selectedTarget === 'sun' ||
    selectedTarget === 'earth' ||
    selectedTarget === 'dwarf_pluto';
  const showJovianFluxTube =
    showMechanicsOverlay || selectedTarget === 'jupiter' || selectedTarget === 'io';

  return (
    <group>
      {/* 360° Volumetric Starfield with Distant Galaxies and Nebulae (stays continuous across Solar System <-> Galaxy) */}
      {!omitStarField && <StarField />}

      <group ref={solarGroupRef}>
      {/* 3D Constellation Sky-Map, Coordinate Grids, Axial Precession & Goldilocks Habitable Zone Overlay */}
      <CelestialOverlay
        skyCoordGridMode={skyCoordGridMode}
        precessionYear={precessionYear}
        showPrecessionTrail={showPrecessionTrail}
      />

      {/* Centerpiece Sun with 6-channel SDO/HMI spectroscopy, Hale cycle & 4-zone cutaway */}
      <Sun
        onSelect={() => onSelectPlanet('sun')}
        solarChannel={solarChannel}
        solarCutawayAngleDeg={solarCutawayAngleDeg}
        solarHelioPMode={solarHelioPMode}
        solarCycleYear={solarCycleYear}
        epochYear={epochYear}
      />

      {/* Heliospheric Parker Spiral & Wavy Current Sheet (0.1..30 AU) */}
      <ParkerSpiralOverlay
        enabled={parkerSpiralEnabled}
        solarWindSpeedKms={solarWindSpeedKms}
        hcsTiltDeg={hcsTiltDeg}
        sunRadius={CELESTIAL_BODIES.sun.visualRadius}
        halePolaritySign={solarCycleState.halePolaritySign}
      />

      {/* P83: 4.6B-Year Solar System Evolution Timeline Layer */}
      <SolarEvolutionTimelineLayer
        era={solarEvolutionEra}
        visible={solarEvolutionEra !== 'present'}
        sunRadius={CELESTIAL_BODIES.sun.visualRadius}
        earthVisualDistance={CELESTIAL_BODIES.earth.visualDistance}
      />

      {/* P05: True Earth-Moon, Sun-Jupiter & Pluto-Charon Barycenter Wobble Markers */}
      <BarycenterMarkerLayer visible={showBarycenter} />

      {/* Planetary Orbits and Bodies (including hierarchical Moons) */}
      {PLANET_KEYS.map((key) => {
        const body = CELESTIAL_BODIES[key];
        const isSelected = selectedTarget === key;
        const distScale = sandboxBodies[key]?.orbitalDistanceScale ?? 1.0;
        const orbitEcc = body.eccentricity ?? (body.type === 'rocky' ? 0.04 : 0.01);
        const customPoints = j2000EpochEnabled ? j2000OrbitPaths?.[key] : undefined;

        return (
          <React.Fragment key={key}>
            {/* Orbit Path Line matching exact Keplerian / J2000 3D parameters */}
            <OrbitLine
              distance={body.visualDistance * distScale}
              color={body.color}
              isSelected={isSelected}
              dimmed={Boolean(selectedTarget && selectedTarget !== 'sun')}
              eccentricity={orbitEcc}
              inclinationDeg={body.orbitalInclinationDeg ?? 0.0}
              customPoints={customPoints}
            />

            {/* Planet Body */}
            <Planet
              data={body}
              onSelect={onSelectPlanet}
              onFocus={onFocusPlanet}
            />
          </React.Fragment>
        );
      })}

      {/* P25: Io-Jupiter 5 MA Alfvén Magnetic Flux Tube Overlay */}
      <group
        ref={jupiterFluxGroupRef}
        rotation={[THREE.MathUtils.degToRad(CELESTIAL_BODIES.jupiter.axialTiltDeg), 0, 0]}
      >
        <JovianFluxTubeOverlay
          jupiterRadius={CELESTIAL_BODIES.jupiter.visualRadius}
          ioOrbitRadius={CELESTIAL_BODIES.io.visualDistance}
          ioPosRef={ioPosRef}
          visible={showJovianFluxTube}
        />
      </group>

      {/* Shared Single-Mesh Target Selection Reticle (O11) */}
      <ActiveTargetReticle />

      {/* Main Asteroid Belt between Mars and Jupiter */}
      <AsteroidBelt />

      {/* Trojan Clouds, Sun-Earth L1-L5, Kuiper Belt & Selectable Asteroids Vesta/Pallas/Psyche/Bennu (F09-F16) */}
      <TrojanKuiperLayer onSelect={onSelectPlanet} onFocus={onFocusPlanet} />

      {/* Jupiter + Io Plasma Torus & Tilted Uranus/Neptune Magnetospheres */}
      <PlanetaryMagnetospheresOverlay />

      {/* Active High-Eccentricity Comets with Dual Ion/Dust Tails */}
      <CometsLayer onSelect={onSelectPlanet} onFocus={onFocusPlanet} />

      {/* 7 Dwarf Planets on Inclined Eccentric Orbits (+ Pluto-Charon Barycenter, Haumea & Quaoar Dual Rings, Sedna) */}
      <DwarfPlanetsLayer onSelect={onSelectPlanet} onFocus={onFocusPlanet} />

      {/* Deep-space outliers hidden during WebXR tabletop preview so they do not crowd the tabletop frustum */}
      <group name="deep-space-outliers" visible={!tabletopActive}>
        {/* Supermassive Relativistic Black Hole Destination ("Gargantua") in Deep Space */}
        <BlackHole
          onSelect={onSelectPlanet}
          onFocus={onFocusPlanet}
        />

        {/* 4D Spherical Wormhole near Saturn (Interstellar Portal) */}
        <Wormhole
          position={[190, 8, 120]}
          onEnterWormhole={onEnterWormhole}
        />

        {/* Relativistic High-Energy Pulsar / Neutron Star */}
        <Pulsar
          position={[-650, 220, -750]}
          onSelect={() => onFocusPlanet('pulsar')}
        />
      </group>

      {/* International Space Station in Low Earth Orbit */}
      <ISSCupola
        earthPosition={earthPosRef.current}
        onFocus={() => onFocusPlanet('iss')}
      />

      {/* James Webb Space Telescope at Sun-Earth L2 */}
      <JWST
        earthPosition={earthPosRef.current}
        onFocus={() => onFocusPlanet('jwst')}
      />

      {/* Historic Voyager 1 & Voyager 2 Probes at the Heliopause border */}
      <Voyager id="voyager1" onFocus={() => onFocusPlanet('voyager1')} />
      <Voyager id="voyager2" onFocus={() => onFocusPlanet('voyager2')} />

      {/* 7 Historic Deep-Space Probes (Parker, Cassini, New Horizons, Juno, Voyager 2, Europa Clipper, Hubble) */}
      <HistoricProbesLayer
        showTrails={showProbeTrails}
        selectedProbeId={selectedProbeId}
        onSelectProbe={(id) => {
          setSelectedProbeId(id);
          onSelectPlanet(id);
        }}
        onPovLock={(id) => {
          setSelectedProbeId(id);
          setPovLockedProbeId(id);
          onFocusPlanet(id);
        }}
      />

      {/* Sandbox Cataclysms */}
      <MeteorImpact
        active={activeMeteor}
        targetPosition={[earthPosRef.current.x, earthPosRef.current.y, earthPosRef.current.z]}
        onComplete={() => setActiveMeteor(false)}
      />

      <TidalDisruption
        active={activeTidal}
        blackHolePosition={[0, 180, -1200]}
        onComplete={() => setActiveTidal(false)}
      />

      <Supernova
        active={activeSupernova}
        position={[-220, 90, -180]}
        onComplete={() => setActiveSupernova(false)}
      />

      {/* Live 3D Solar Storm, Dipole Magnetosphere & Polar Aurora System */}
      {solarStormActive && <SolarStormAurora earthPosRef={earthPosRef} />}

      {/* Live 3D Hohmann Transfer Orbit & Autonomous Probe Launcher */}
      {missionPlannerOpen && <HohmannMissionOverlay earthPosRef={earthPosRef} />}

      {/* Multi-Planet Patched-Conic Gravity Assist Slingshot Trajectory Overlay */}
      <GravityAssistOverlay
        visible={missionPlannerOpen && (slingshotTabActive || missionGravityAssist)}
        presetId={slingshotPresetId}
        flybyAltitudeRadii={slingshotFlybyAltitudeRadii}
      />

      {/* Live 3D J2000 Alignment Sightlines & Heliocentric Phase Arc */}
      {alignmentObservatoryOpen && <AlignmentSightlinesOverlay />}

      {/* Live 3D Multi-Spectral EM Observatory Overlay (Optical / IR / UV / X-Ray / Radio) */}
      {scienceMode && <MultiSpectralOverlay />}

      {/* Live 1c Wavefront & Deep Space Network Carrier Beam */}
      {lightSpeedDsnOpen && <LightSpeedWavefrontOverlay />}

      {/* Custom Elliptic & Hyperbolic Kepler / Interstellar Orbit Injector */}
      <InterstellarInjectorOverlay />
      </group>
    </group>
  );
};
