import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import { CONSTELLATION_SPECS, raDecToCartesian } from '@/data/starCatalog';
import {
  ARECIBO_HEIGHT,
  ARECIBO_WIDTH,
  DEFAULT_NEXT_GEN_LAB_MODE,
  EHT_STATIONS,
  EXOTIC_EXOPLANETS_12,
  JWST_HEX_SEGMENTS,
  NEARBY_STARS_20LY,
  aberrateCosTheta,
  evaluateAlmaProtoplanetary,
  evaluateAlcubierreWarp,
  evaluateBiosignatureSpectrum,
  evaluateCepheidLadder,
  evaluateCircumbinaryWorlds,
  evaluateCosmicRayShower,
  evaluateDrakeEquation,
  evaluateEhtVlbi,
  evaluateExoSkyFromStar,
  evaluateHawkingEvaporation,
  evaluateInterstellarPropulsion,
  evaluateJwstPsf,
  evaluateMicrolensingPaczynski,
  evaluatePenroseErgosphere,
  evaluateRelativisticStarbow,
  evaluateSolarCoreFusion,
  evaluateSpaceElevatorTether,
  generateAreciboBitmap,
  generateDeepFieldGalaxies,
  generateSolarPhotonWalk,
  starRaDecTo3D,
  type NextGenLabModeId,
} from '@/simulation/cosmic/AdvancedAstrophysicsEngine';
import { useNextGenLabStore } from '@/stores/labs/useNextGenLabStore';
import { useAppStore } from '@/stores/useAppStore';

const MAX_NODES = 1200;
const MAX_LINE_VERTS = 2400;
const HEX_COUNT = 18;
const ARECIBO_COUNT = ARECIBO_WIDTH * ARECIBO_HEIGHT;

export interface NextGenAstrophysicsSceneProps {
  mode?: NextGenLabModeId;
}

function seeded01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Unified 3D WebGL scene for Next-Gen Astrophysics Suite (F49–F70).
 * Zero dynamic point/spot lights, zero per-frame allocations inside useFrame,
 * shared instanced GPU buffers, and full geometry/material disposal on unmount.
 */
export const NextGenAstrophysicsScene: React.FC<NextGenAstrophysicsSceneProps> = ({ mode: propMode }) => {
  const appStoreMode = useAppStore(
    (s) => (s as unknown as { nextGenLabMode?: NextGenLabModeId }).nextGenLabMode
  );
  const localMode = useNextGenLabStore((s) => s.mode);
  const activeMode: NextGenLabModeId = propMode ?? appStoreMode ?? localMode ?? DEFAULT_NEXT_GEN_LAB_MODE;

  const params = useNextGenLabStore();

  const nodesRef = useRef<THREE.InstancedMesh>(null);
  const hexRef = useRef<THREE.InstancedMesh>(null);
  const areciboRef = useRef<THREE.InstancedMesh>(null);
  const primaryMeshRef = useRef<THREE.Mesh>(null);
  const secondaryMeshRef = useRef<THREE.Mesh>(null);
  const tertiaryMeshRef = useRef<THREE.Mesh>(null);
  const ringMeshRef = useRef<THREE.Mesh>(null);
  const outerRingMeshRef = useRef<THREE.Mesh>(null);
  const shellMeshRef = useRef<THREE.Mesh>(null);
  const coneMeshRef = useRef<THREE.Mesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorScratch = useMemo(() => new THREE.Color(), []);

  // Precomputed deterministic lookup datasets
  const areciboGrid = useMemo(() => generateAreciboBitmap(), []);
  const photonWalkPts = useMemo(() => generateSolarPhotonWalk(220, 7, 4.6), []);
  const deepFieldData = useMemo(
    () => generateDeepFieldGalaxies(760, params.deepFieldMaxZ),
    [params.deepFieldMaxZ]
  );

  // Precomputed starfield seeds for relativistic starbow / cosmic shower / Hawking / ALMA
  const unitSeeds = useMemo(() => {
    const arr = new Float32Array(MAX_NODES * 4);
    for (let i = 0; i < MAX_NODES; i++) {
      const u1 = seeded01(i * 3 + 1);
      const u2 = seeded01(i * 3 + 2);
      const u3 = seeded01(i * 3 + 3);
      const theta = u1 * Math.PI * 2;
      const phi = Math.acos(2 * u2 - 1);
      arr[i * 4 + 0] = Math.sin(phi) * Math.cos(theta);
      arr[i * 4 + 1] = Math.cos(phi);
      arr[i * 4 + 2] = Math.sin(phi) * Math.sin(theta);
      arr[i * 4 + 3] = u3;
    }
    return arr;
  }, []);

  // Shared GPU geometries & materials (disposed on unmount)
  const gpu = useMemo(() => {
    const nodeGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.94,
    });

    const hexGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.14, 6);
    hexGeo.rotateX(Math.PI * 0.5);
    const hexMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      metalness: 0.85,
      roughness: 0.22,
      emissive: '#78350f',
      emissiveIntensity: 0.28,
    });

    const areciboGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const areciboMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
    });

    const primaryGeo = new THREE.SphereGeometry(2.1, 32, 24);
    const primaryMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      roughness: 0.35,
      metalness: 0.15,
      emissive: '#0c4a6e',
      emissiveIntensity: 0.4,
    });

    const secondaryGeo = new THREE.SphereGeometry(0.85, 24, 18);
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      roughness: 0.4,
      metalness: 0.2,
      emissive: '#78350f',
      emissiveIntensity: 0.35,
    });

    const tertiaryGeo = new THREE.SphereGeometry(0.45, 16, 12);
    const tertiaryMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.85,
    });

    const ringGeo = new THREE.TorusGeometry(3.5, 0.14, 16, 80);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const outerRingGeo = new THREE.RingGeometry(2.4, 5.2, 64);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const shellGeo = new THREE.SphereGeometry(4.4, 28, 20);
    const shellMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
    });

    const coneGeo = new THREE.ConeGeometry(2.6, 8.5, 24, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const linePos = new Float32Array(MAX_LINE_VERTS * 3);
    const lineCol = new Float32Array(MAX_LINE_VERTS * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));
    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lineSegs = new THREE.LineSegments(lineGeo, lineMat);
    lineSegs.raycast = NOOP_RAYCAST;
    lineSegs.frustumCulled = false;

    return {
      nodeGeo,
      nodeMat,
      hexGeo,
      hexMat,
      areciboGeo,
      areciboMat,
      primaryGeo,
      primaryMat,
      secondaryGeo,
      secondaryMat,
      tertiaryGeo,
      tertiaryMat,
      ringGeo,
      ringMat,
      outerRingGeo,
      outerRingMat,
      shellGeo,
      shellMat,
      coneGeo,
      coneMat,
      linePos,
      lineCol,
      lineGeo,
      lineMat,
      lineSegs,
    };
  }, []);

  useEffect(() => {
    return () => {
      gpu.nodeGeo.dispose();
      gpu.nodeMat.dispose();
      gpu.hexGeo.dispose();
      gpu.hexMat.dispose();
      gpu.areciboGeo.dispose();
      gpu.areciboMat.dispose();
      gpu.primaryGeo.dispose();
      gpu.primaryMat.dispose();
      gpu.secondaryGeo.dispose();
      gpu.secondaryMat.dispose();
      gpu.tertiaryGeo.dispose();
      gpu.tertiaryMat.dispose();
      gpu.ringGeo.dispose();
      gpu.ringMat.dispose();
      gpu.outerRingGeo.dispose();
      gpu.outerRingMat.dispose();
      gpu.shellGeo.dispose();
      gpu.shellMat.dispose();
      gpu.coneGeo.dispose();
      gpu.coneMat.dispose();
      gpu.lineGeo.dispose();
      gpu.lineMat.dispose();
    };
  }, [gpu]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const nodes = nodesRef.current;
    const hex = hexRef.current;
    const arecibo = areciboRef.current;
    const pMesh = primaryMeshRef.current;
    const sMesh = secondaryMeshRef.current;
    const tMesh = tertiaryMeshRef.current;
    const rMesh = ringMeshRef.current;
    const orMesh = outerRingMeshRef.current;
    const shMesh = shellMeshRef.current;
    const cMesh = coneMeshRef.current;

    if (!nodes || !hex || !arecibo || !pMesh || !sMesh || !tMesh || !rMesh || !orMesh || !shMesh || !cMesh) {
      return;
    }

    // Default visibility reset (zero allocations)
    nodes.count = 0;
    hex.count = 0;
    arecibo.count = 0;
    pMesh.visible = false;
    sMesh.visible = false;
    tMesh.visible = false;
    rMesh.visible = false;
    orMesh.visible = false;
    shMesh.visible = false;
    cMesh.visible = false;
    pMesh.scale.set(1, 1, 1);
    sMesh.scale.set(1, 1, 1);
    tMesh.scale.set(1, 1, 1);
    rMesh.scale.set(1, 1, 1);
    orMesh.scale.set(1, 1, 1);
    shMesh.scale.set(1, 1, 1);
    cMesh.scale.set(1, 1, 1);
    pMesh.rotation.set(0, 0, 0);
    sMesh.rotation.set(0, 0, 0);
    rMesh.rotation.set(Math.PI * 0.5, 0, 0);
    orMesh.rotation.set(Math.PI * 0.5, 0, 0);

    let lineVertCount = 0;
    const pushSegment = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      r: number,
      g: number,
      b: number
    ) => {
      if (lineVertCount + 2 > MAX_LINE_VERTS) return;
      const base = lineVertCount * 3;
      gpu.linePos[base + 0] = ax;
      gpu.linePos[base + 1] = ay;
      gpu.linePos[base + 2] = az;
      gpu.linePos[base + 3] = bx;
      gpu.linePos[base + 4] = by;
      gpu.linePos[base + 5] = bz;
      gpu.lineCol[base + 0] = r;
      gpu.lineCol[base + 1] = g;
      gpu.lineCol[base + 2] = b;
      gpu.lineCol[base + 3] = r;
      gpu.lineCol[base + 4] = g;
      gpu.lineCol[base + 5] = b;
      lineVertCount += 2;
    };

    const setNode = (
      idx: number,
      x: number,
      y: number,
      z: number,
      scale: number,
      hexCol: string
    ) => {
      if (idx >= MAX_NODES) return;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      nodes.setMatrixAt(idx, dummy.matrix);
      colorScratch.set(hexCol);
      nodes.setColorAt(idx, colorScratch);
    };

    if (activeMode === 'jwst_psf_optics') {
      const psf = evaluateJwstPsf(
        params.jwstWavelengthUm,
        params.jwstTiltErrorNm,
        params.jwstPistonMm
      );
      hex.count = HEX_COUNT;
      const tiltScale = (params.jwstTiltErrorNm / 400) * 0.25;
      for (let i = 0; i < HEX_COUNT; i++) {
        const seg = JWST_HEX_SEGMENTS[i];
        dummy.position.set(seg.xMeters * 1.05, seg.yMeters * 1.05, -1.2);
        dummy.rotation.set(
          Math.sin(i * 1.7 + t * 0.8) * tiltScale,
          Math.cos(i * 2.1 + t * 0.7) * tiltScale,
          0
        );
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        hex.setMatrixAt(i, dummy.matrix);
        colorScratch.set(psf.coPhased ? '#fbbf24' : '#f97316');
        hex.setColorAt(i, colorScratch);
      }
      hex.instanceMatrix.needsUpdate = true;
      if (hex.instanceColor) hex.instanceColor.needsUpdate = true;

      // Secondary mirror tripod struts + mirror
      tMesh.visible = true;
      tMesh.position.set(0, 0, 3.8);
      tMesh.scale.setScalar(0.8);
      gpu.tertiaryMat.color.set('#fde047');
      pushSegment(0, 2.8, -1.1, 0, 0, 3.8, 0.9, 0.75, 0.25);
      pushSegment(-2.4, -1.5, -1.1, 0, 0, 3.8, 0.9, 0.75, 0.25);
      pushSegment(2.4, -1.5, -1.1, 0, 0, 3.8, 0.9, 0.75, 0.25);

      // 6-fold diffraction spike beams ahead of focal plane
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3;
        const len = 4.6 * psf.spikeContrast;
        pushSegment(0, 0, -3.5, Math.cos(ang) * len, Math.sin(ang) * len, -3.5, 0.35, 0.85, 1.0);
      }

      // Photon wavefield nodes
      const nCount = 120;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const ang = (i / nCount) * Math.PI * 2 * 3;
        const z = -3.4 + ((t * 1.8 + i * 0.08) % 7.2);
        const rad = 0.4 + ((i % 6) * 0.48);
        setNode(i, Math.cos(ang) * rad, Math.sin(ang) * rad, z, 0.35, '#bae6fd');
      }
    } else if (activeMode === 'exoplanet_biosignature') {
      const bio = evaluateBiosignatureSpectrum(
        params.bioTargetId,
        params.bioCloudFraction,
        params.bioTransits
      );
      pMesh.visible = true;
      pMesh.position.set(-2.5, 0, -1.5);
      pMesh.scale.setScalar(1.45);
      gpu.primaryMat.color.set(bio.target.id === 'wasp_39b' ? '#fef08a' : '#fb7185');
      gpu.primaryMat.emissive.set(bio.target.id === 'wasp_39b' ? '#ca8a04' : '#9f1239');

      // Transiting planet + atmospheric transmission ring
      const orbitAng = Math.sin(t * 0.65) * 0.65;
      const px = Math.sin(orbitAng) * 3.6;
      const pz = 2.0 + Math.cos(orbitAng) * 0.5;
      sMesh.visible = true;
      sMesh.position.set(px, 0, pz);
      sMesh.scale.setScalar(1.1);
      gpu.secondaryMat.color.set('#0f172a');
      gpu.secondaryMat.emissive.set('#1e293b');

      rMesh.visible = true;
      rMesh.position.set(px, 0, pz);
      rMesh.rotation.set(0, 0, 0);
      rMesh.scale.setScalar(0.32);
      gpu.ringMat.color.set(bio.biosignatureScore > 55 ? '#34d399' : '#38bdf8');
      gpu.ringMat.opacity = 0.78 * bio.cloudDamping;

      // Spectral photon stream
      const nCount = 160;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const sIdx = i % bio.samples.length;
        const samp = bio.samples[sIdx];
        const z = -1.2 + ((t * 2.5 + i * 0.12) % 8.5);
        const spread = 0.8 + (samp.wavelengthUm / 5.5) * 2.2;
        const angle = (i * 0.618) * Math.PI * 2;
        const col =
          samp.dominantMolecule === 'H2O'
            ? '#38bdf8'
            : samp.dominantMolecule === 'CH4'
            ? '#fbbf24'
            : samp.dominantMolecule === 'CO2'
            ? '#fb7185'
            : samp.dominantMolecule === 'O3'
            ? '#34d399'
            : samp.dominantMolecule === 'SO2'
            ? '#a78bfa'
            : '#94a3b8';
        setNode(i, px * 0.35 + Math.cos(angle) * spread * 0.45, Math.sin(angle) * spread * 0.45, z, 0.42, col);
      }
    } else if (activeMode === 'solar_core_fusion') {
      const solar = evaluateSolarCoreFusion(params.solarCoreTempMK, params.solarRadiusFrac);
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.setScalar(0.55);
      gpu.primaryMat.color.set('#fef08a');
      gpu.primaryMat.emissive.set('#f59e0b');

      shMesh.visible = true;
      shMesh.position.set(0, 0, 0);
      shMesh.scale.setScalar(1.08);
      gpu.shellMat.color.set('#fb923c');
      gpu.shellMat.opacity = 0.24;

      // Jagged photon random walk segments
      const walkSteps = Math.floor(photonWalkPts.length / 3) - 1;
      for (let i = 0; i < walkSteps; i++) {
        const a = i * 3;
        const b = (i + 1) * 3;
        pushSegment(
          photonWalkPts[a],
          photonWalkPts[a + 1],
          photonWalkPts[a + 2],
          photonWalkPts[b],
          photonWalkPts[b + 1],
          photonWalkPts[b + 2],
          1.0,
          0.72,
          0.2
        );
      }

      // Neutrinos streaming ballistically outward at c (cyan) + trapped photons (amber)
      const nCount = 140;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const dx = unitSeeds[i * 4 + 0];
        const dy = unitSeeds[i * 4 + 1];
        const dz = unitSeeds[i * 4 + 2];
        if (i < 60) {
          const r = (t * 4.8 * solar.ppChainRateRel * 0.5 + unitSeeds[i * 4 + 3] * 6.5) % 6.8;
          setNode(i, dx * r, dy * r, dz * r, 0.45, '#22d3ee');
        } else {
          const wIdx = (Math.floor(t * 6 + i * 3) % walkSteps) * 3;
          setNode(
            i,
            photonWalkPts[wIdx] + dx * 0.12,
            photonWalkPts[wIdx + 1] + dy * 0.12,
            photonWalkPts[wIdx + 2] + dz * 0.12,
            0.38,
            '#fbbf24'
          );
        }
      }
    } else if (activeMode === 'eht_vlbi_array') {
      const eht = evaluateEhtVlbi(params.ehtTargetId, params.ehtFreqGhz, params.ehtStationCount);
      // Earth sphere
      pMesh.visible = true;
      pMesh.position.set(-2.8, 0, 0);
      pMesh.rotation.y = t * 0.28;
      pMesh.scale.setScalar(1.1);
      gpu.primaryMat.color.set('#1d4ed8');
      gpu.primaryMat.emissive.set('#0f172a');

      // M87* / Sgr A* shadow crescent on right
      sMesh.visible = true;
      sMesh.position.set(3.2, 0, 0);
      sMesh.scale.setScalar(0.95);
      gpu.secondaryMat.color.set('#020617');
      gpu.secondaryMat.emissive.set('#000000');

      rMesh.visible = true;
      rMesh.position.set(3.2, 0, 0);
      rMesh.rotation.set(0.35, 0.2, 0);
      rMesh.scale.setScalar(0.46);
      gpu.ringMat.color.set('#fb923c');
      gpu.ringMat.opacity = 0.88;

      // Station markers + VLBI baselines
      const activeCount = eht.activeStationCount;
      nodes.count = Math.min(MAX_NODES, activeCount + eht.uvPoints.length);
      for (let i = 0; i < activeCount; i++) {
        const st = EHT_STATIONS[i];
        const lat = (st.latDeg * Math.PI) / 180;
        const lon = (st.lonDeg * Math.PI) / 180 + t * 0.28;
        const r = 2.35;
        const sx = -2.8 + r * Math.cos(lat) * Math.cos(lon);
        const sy = r * Math.sin(lat);
        const sz = r * Math.cos(lat) * Math.sin(lon);
        setNode(i, sx, sy, sz, 0.55, '#34d399');

        if (i > 0) {
          const prev = EHT_STATIONS[i - 1];
          const pLat = (prev.latDeg * Math.PI) / 180;
          const pLon = (prev.lonDeg * Math.PI) / 180 + t * 0.28;
          pushSegment(
            sx,
            sy,
            sz,
            -2.8 + r * Math.cos(pLat) * Math.cos(pLon),
            r * Math.sin(pLat),
            r * Math.cos(pLat) * Math.sin(pLon),
            0.2,
            0.85,
            0.95
          );
        }
      }

      // (u,v) synthesized cloud points projected in space around target
      for (let k = 0; k < eht.uvPoints.length && activeCount + k < MAX_NODES; k++) {
        const uv = eht.uvPoints[k];
        setNode(
          activeCount + k,
          3.2 + uv.uGlam * 0.22,
          uv.vGlam * 0.22,
          -1.6,
          0.22,
          '#fbbf24'
        );
      }
    } else if (activeMode === 'cosmic_ray_shower') {
      const cr = evaluateCosmicRayShower(params.cosmicRayLogE, params.cosmicRayZenithDeg);
      const zenRad = (cr.zenithDeg * Math.PI) / 180;
      const sinZ = Math.sin(zenRad);
      const cosZ = Math.cos(zenRad);

      // Ground plane detector grid
      orMesh.visible = true;
      orMesh.position.set(0, -4.0, 0);
      orMesh.rotation.set(Math.PI * 0.5, 0, 0);
      orMesh.scale.setScalar(1.2);
      gpu.outerRingMat.color.set('#0284c7');
      gpu.outerRingMat.opacity = 0.28;

      // Cherenkov light cone
      cMesh.visible = true;
      cMesh.position.set(0, 0.2, 0);
      cMesh.rotation.set(0, 0, -zenRad * 0.6);
      cMesh.scale.set(0.75 + (cr.log10EnergyEv - 15) * 0.14, 1.0, 0.75 + (cr.log10EnergyEv - 15) * 0.14);
      gpu.coneMat.color.set('#38bdf8');
      gpu.coneMat.opacity = 0.26;

      // Primary track
      pushSegment(-sinZ * 6.5, 6.2, 0, 0, 1.8, 0, 1.0, 0.3, 0.4);

      const nCount = 420;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const depth = ((t * 0.55 + unitSeeds[i * 4 + 3]) % 1.0);
        const y = 3.2 - depth * 7.1;
        const spread = depth * (1.2 + (cr.log10EnergyEv - 15) * 0.35);
        const ang = unitSeeds[i * 4 + 0] * Math.PI * 2;
        const radial = Math.sqrt(Math.abs(unitSeeds[i * 4 + 1])) * spread;
        const shiftX = (1 - depth) * (-sinZ * 1.4) + depth * sinZ * 1.1;
        const col = i % 5 === 0 ? '#a78bfa' : i % 2 === 0 ? '#38bdf8' : '#22d3ee';
        setNode(i, shiftX + Math.cos(ang) * radial, y, Math.sin(ang) * radial * cosZ, 0.36, col);
      }
    } else if (activeMode === 'alma_protoplanetary') {
      const alma = evaluateAlmaProtoplanetary(params.almaPlanetMassMjup, params.almaPlanetOrbitAu);
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.setScalar(0.55);
      gpu.primaryMat.color.set('#fde68a');
      gpu.primaryMat.emissive.set('#d97706');

      const planetR = 1.2 + (alma.planetOrbitAu / 100) * 5.2;
      const pAngle = t * (2.6 / Math.sqrt(planetR));
      sMesh.visible = true;
      sMesh.position.set(Math.cos(pAngle) * planetR, 0, Math.sin(pAngle) * planetR);
      sMesh.scale.setScalar(0.28 + alma.planetMassMjup * 0.03);
      gpu.secondaryMat.color.set('#38bdf8');
      gpu.secondaryMat.emissive.set('#0284c7');

      const dustCount = 960;
      nodes.count = dustCount;
      for (let i = 0; i < dustCount; i++) {
        const rNorm = unitSeeds[i * 4 + 3];
        const radius = 1.1 + rNorm * 5.8;
        const rAu = ((radius - 1.1) / 5.8) * 105;
        // Carve HL Tauri & Hill gap visually
        const inGap =
          Math.abs(rAu - alma.planetOrbitAu) < alma.gapWidthAu * 0.65 ||
          Math.abs(rAu - 13.5) < 2.2 ||
          Math.abs(rAu - 64.0) < 3.0;
        if (inGap && i % 7 !== 0) {
          setNode(i, 999, 999, 999, 0.001, '#000000');
          continue;
        }
        const ang = unitSeeds[i * 4 + 0] * Math.PI * 2 + t * (1.8 / Math.pow(radius, 1.2));
        const yJitter = unitSeeds[i * 4 + 1] * 0.14;
        const col = Math.abs(rAu - (alma.planetOrbitAu + alma.gapWidthAu)) < 3.5 ? '#fde047' : '#fb923c';
        setNode(i, Math.cos(ang) * radius, yJitter, Math.sin(ang) * radius, 0.34, col);
      }
    } else if (activeMode === 'cepheid_ladder') {
      const cep = evaluateCepheidLadder(params.cepheidPeriodDays, params.cepheidApparentMag);
      const pulseHz = Math.max(0.4, 4.5 / Math.sqrt(cep.periodDays));
      const pulse = 0.88 + 0.28 * Math.sin(t * pulseHz * Math.PI);

      // Pulsating Cepheid star
      pMesh.visible = true;
      pMesh.position.set(-4.2, 0, 0);
      pMesh.scale.setScalar(0.7 * pulse);
      gpu.primaryMat.color.set('#fde047');
      gpu.primaryMat.emissive.set('#ca8a04');

      // Type Ia SN host galaxy rung
      sMesh.visible = true;
      sMesh.position.set(4.2, 0.4, -1.5);
      sMesh.scale.setScalar(0.95);
      gpu.secondaryMat.color.set('#38bdf8');
      gpu.secondaryMat.emissive.set('#1d4ed8');

      // Intermediate galaxy rung
      tMesh.visible = true;
      tMesh.position.set(0, -0.2, -0.6);
      tMesh.scale.setScalar(1.0);
      gpu.tertiaryMat.color.set('#f472b6');

      pushSegment(-4.2, 0, 0, 0, -0.2, -0.6, 0.98, 0.85, 0.25);
      pushSegment(0, -0.2, -0.6, 4.2, 0.4, -1.5, 0.25, 0.8, 1.0);

      const nCount = 240;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const ang = (i / nCount) * Math.PI * 2 * 4;
        const r = 0.6 + unitSeeds[i * 4 + 3] * 1.8;
        const cx = i < 120 ? 0 : 4.2;
        const cy = i < 120 ? -0.2 : 0.4;
        const cz = i < 120 ? -0.6 : -1.5;
        setNode(i, cx + Math.cos(ang) * r, cy + unitSeeds[i * 4 + 1] * 0.22, cz + Math.sin(ang) * r * 0.55, 0.28, i < 120 ? '#fbcfe8' : '#bae6fd');
      }
    } else if (activeMode === 'microlensing_rogue') {
      const ml = evaluateMicrolensingPaczynski(
        params.microlensU0,
        params.microlensTeDays,
        params.microlensDayOffset
      );
      // Background star
      pMesh.visible = true;
      pMesh.position.set(0, 0, -3.5);
      pMesh.scale.setScalar(0.55 * Math.min(2.4, Math.sqrt(ml.currentMagnification)));
      gpu.primaryMat.color.set('#fef08a');
      gpu.primaryMat.emissive.set('#f59e0b');

      // Foreground rogue planet lens
      const lensX = (ml.dayOffset / Math.max(0.5, ml.einsteinTimeDays)) * 2.1;
      const lensY = ml.impactU0 * 1.8;
      sMesh.visible = true;
      sMesh.position.set(lensX, lensY, 1.5);
      sMesh.scale.setScalar(0.36);
      gpu.secondaryMat.color.set('#334155');
      gpu.secondaryMat.emissive.set('#0f172a');

      // Einstein ring swells when alignment is closest
      rMesh.visible = true;
      rMesh.position.set(lensX * 0.5, lensY * 0.5, 0.2);
      rMesh.rotation.set(0, 0, 0);
      rMesh.scale.setScalar(0.35 + Math.min(1.0, (ml.currentMagnification - 1) * 0.22));
      gpu.ringMat.color.set('#38bdf8');
      gpu.ringMat.opacity = Math.min(0.95, 0.2 + (ml.currentMagnification - 1) * 0.25);

      const nCount = 120;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const ang = (i / nCount) * Math.PI * 2;
        const rad = 1.2 + Math.sin(ang * 2 + t) * 0.18;
        setNode(i, lensX * 0.5 + Math.cos(ang) * rad, lensY * 0.5 + Math.sin(ang) * rad, 0.2, 0.28, '#fde047');
      }
    } else if (activeMode === 'relativistic_starbow') {
      const sb = evaluateRelativisticStarbow(params.starbowBetaC);
      const nCount = 700;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const dx = unitSeeds[i * 4 + 0];
        const dy = unitSeeds[i * 4 + 1];
        const dz = unitSeeds[i * 4 + 2];
        const cosRest = -dz; // flight toward -Z
        const cosPrime = aberrateCosTheta(cosRest, sb.betaC);
        const sinPrime = Math.sqrt(Math.max(0, 1 - cosPrime * cosPrime));
        const phi = Math.atan2(dy, dx);
        const r = 7.5 + unitSeeds[i * 4 + 3] * 3.5;
        const px = r * sinPrime * Math.cos(phi);
        const py = r * sinPrime * Math.sin(phi);
        const pz = -r * cosPrime;

        const doppler = 1 / (sb.gamma * (1 - sb.betaC * cosPrime));
        const col =
          doppler > 2.2
            ? '#818cf8'
            : doppler > 1.25
            ? '#38bdf8'
            : doppler > 0.85
            ? '#fef08a'
            : '#ef4444';
        setNode(i, px, py, pz, 0.42, col);
      }

      // Apex flight reticle ring
      rMesh.visible = true;
      rMesh.position.set(0, 0, -5.0);
      rMesh.rotation.set(0, 0, 0);
      rMesh.scale.setScalar(0.55);
      gpu.ringMat.color.set(sb.bowRingColorHex);
      gpu.ringMat.opacity = 0.72;
    } else if (activeMode === 'alcubierre_warp') {
      const warp = evaluateAlcubierreWarp(params.warpVelocityC, params.warpBubbleRadiusM, 12);
      // Central flat spacecraft prism
      tMesh.visible = true;
      tMesh.position.set(0, 0, 0);
      tMesh.scale.set(0.8, 0.45, 1.9);
      gpu.tertiaryMat.color.set('#e2e8f0');

      // Negative-energy Alcubierre toroidal ring
      rMesh.visible = true;
      rMesh.position.set(0, 0, 0);
      rMesh.rotation.set(0, 0, t * 0.4);
      rMesh.scale.setScalar(0.75);
      gpu.ringMat.color.set('#a78bfa');
      gpu.ringMat.opacity = 0.85;

      // Spacetime metric mesh grid (contracted ahead -Z, expanded behind +Z)
      const cols = 12;
      const rows = 14;
      const amp = Math.min(2.2, warp.warpVelocityC * 0.16);
      const gridY = (ix: number, iz: number) => {
        const x = -5.5 + (ix / (cols - 1)) * 11;
        const z = -6.5 + (iz / (rows - 1)) * 13;
        const r = Math.hypot(x, z);
        const f = Math.exp(-(r * r) / 8.5);
        // Front (-z) dips (contraction), aft (+z) peaks (expansion)
        return { x, y: -1.4 + (-z / 3.2) * f * amp, z };
      };
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const p0 = gridY(ix, iz);
          if (ix + 1 < cols) {
            const p1 = gridY(ix + 1, iz);
            pushSegment(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, 0.35, 0.75, 1.0);
          }
          if (iz + 1 < rows) {
            const p2 = gridY(ix, iz + 1);
            pushSegment(p0.x, p0.y, p0.z, p2.x, p2.y, p2.z, 0.65, 0.45, 1.0);
          }
        }
      }
    } else if (activeMode === 'space_elevator_tether') {
      const elev = evaluateSpaceElevatorTether(params.elevatorSpeedKmh, params.elevatorStrengthGpa);
      pMesh.visible = true;
      pMesh.position.set(0, -3.6, 0);
      pMesh.rotation.y = t * 0.25;
      pMesh.scale.setScalar(0.85);
      gpu.primaryMat.color.set('#2563eb');
      gpu.primaryMat.emissive.set('#0f172a');

      // GEO station ring
      rMesh.visible = true;
      rMesh.position.set(0, 1.8, 0);
      rMesh.rotation.set(Math.PI * 0.5, 0, 0);
      rMesh.scale.setScalar(0.35);
      gpu.ringMat.color.set('#34d399');
      gpu.ringMat.opacity = 0.7;

      // Counterweight
      sMesh.visible = true;
      sMesh.position.set(0, 5.2, 0);
      sMesh.scale.setScalar(0.38);
      gpu.secondaryMat.color.set('#cbd5e1');
      gpu.secondaryMat.emissive.set('#334155');

      // Climber ascending with Coriolis bow deflection
      const climbFrac = (t * (elev.climberSpeedKmh / 400) * 0.25) % 1.0;
      const bow = (elev.lateralDeflectionDeg / 18.0) * 1.4;
      const segs = 20;
      for (let i = 0; i < segs; i++) {
        const f0 = i / segs;
        const f1 = (i + 1) / segs;
        const y0 = -1.8 + f0 * 7.0;
        const y1 = -1.8 + f1 * 7.0;
        const x0 = Math.sin(f0 * Math.PI) * bow;
        const x1 = Math.sin(f1 * Math.PI) * bow;
        pushSegment(x0, y0, 0, x1, y1, 0, 0.3, 0.9, 0.95);
      }
      tMesh.visible = true;
      tMesh.position.set(Math.sin(climbFrac * Math.PI) * bow, -1.8 + climbFrac * 7.0, 0);
      tMesh.scale.setScalar(0.55);
      gpu.tertiaryMat.color.set('#fbbf24');
    } else if (activeMode === 'interstellar_propulsion') {
      const prop = evaluateInterstellarPropulsion(params.propulsionConcept, params.propulsionDistLy);
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.set(0.35, 0.35, 1.15);
      gpu.primaryMat.color.set('#e2e8f0');
      gpu.primaryMat.emissive.set('#1e293b');

      if (prop.concept.id === 'starshot_laser') {
        orMesh.visible = true;
        orMesh.position.set(0, 0, 1.6);
        orMesh.rotation.set(0, 0, 0);
        orMesh.scale.setScalar(0.55);
        gpu.outerRingMat.color.set('#38bdf8');
        gpu.outerRingMat.opacity = 0.65;
        pushSegment(0, 0, 7.5, 0, 0, 1.6, 0.2, 0.85, 1.0);
      } else if (prop.concept.id === 'bussard_ramjet') {
        cMesh.visible = true;
        cMesh.position.set(0, 0, -2.8);
        cMesh.rotation.set(Math.PI * 0.5, 0, 0);
        cMesh.scale.set(1.2, 0.7, 1.2);
        gpu.coneMat.color.set('#a78bfa');
        gpu.coneMat.opacity = 0.3;
      }

      const nCount = 240;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const z = ((t * 4.5 + unitSeeds[i * 4 + 3] * 8.0) % 8.0);
        const spread = prop.concept.id === 'starshot_laser' ? 0.15 : 0.25 + z * 0.18;
        const ang = i * 1.1;
        setNode(
          i,
          Math.cos(ang) * spread,
          Math.sin(ang) * spread,
          prop.concept.id === 'bussard_ramjet' ? -6.5 + z : 1.5 + z,
          0.35,
          prop.concept.colorHex
        );
      }
    } else if (activeMode === 'penrose_ergosphere') {
      const kerr = evaluatePenroseErgosphere(params.kerrSpinA, params.penroseSplitDeg);
      // Event horizon
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.setScalar(0.62 * kerr.eventHorizonRg);
      gpu.primaryMat.color.set('#020617');
      gpu.primaryMat.emissive.set('#000000');

      // Oblate ergosphere boundary
      shMesh.visible = true;
      shMesh.position.set(0, 0, 0);
      shMesh.scale.set(0.7, 0.48, 0.7);
      gpu.shellMat.color.set('#a78bfa');
      gpu.shellMat.opacity = 0.28;

      // Frame-dragged spiral lines
      for (let arm = 0; arm < 6; arm++) {
        const baseA = (arm / 6) * Math.PI * 2 + t * kerr.frameDragOmega * 2.2;
        for (let step = 0; step < 12; step++) {
          const r0 = 1.6 + step * 0.35;
          const r1 = 1.6 + (step + 1) * 0.35;
          const a0 = baseA - step * 0.24 * kerr.spinA;
          const a1 = baseA - (step + 1) * 0.24 * kerr.spinA;
          pushSegment(Math.cos(a0) * r0, 0, Math.sin(a0) * r0, Math.cos(a1) * r1, 0, Math.sin(a1) * r1, 0.65, 0.45, 1.0);
        }
      }

      // Penrose boost particles
      const nCount = 120;
      nodes.count = nCount;
      for (let i = 0; i < nCount; i++) {
        const ph = (t * 1.4 + i * 0.21) % 4.0;
        const r = ph < 2 ? 4.8 - ph * 1.3 : 2.2 + (ph - 2) * 2.3;
        const ang = i * 0.5 + ph * (1.2 + kerr.spinA);
        setNode(i, Math.cos(ang) * r, (unitSeeds[i * 4 + 1] * 0.25), Math.sin(ang) * r, 0.36, ph > 2 ? '#34d399' : '#f43f5e');
      }
    } else if (activeMode === 'hawking_evaporation') {
      const hawk = evaluateHawkingEvaporation(params.hawkingLogMassKg);
      const normSmall = 1 - (hawk.massLog10Kg - 5) / 25;
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.setScalar(Math.max(0.18, 1.15 - normSmall * 0.92));
      gpu.primaryMat.color.set('#020617');
      gpu.primaryMat.emissive.set(hawk.stage === 'planck_flash' ? '#22d3ee' : '#000000');

      rMesh.visible = true;
      rMesh.position.set(0, 0, 0);
      rMesh.rotation.set(t * 0.5, t * 0.3, 0);
      rMesh.scale.setScalar(0.32 + normSmall * 0.45);
      gpu.ringMat.color.set(
        hawk.stage === 'planck_flash' ? '#e0f2fe' : hawk.stage === 'gamma_glow' ? '#a78bfa' : '#ef4444'
      );
      gpu.ringMat.opacity = 0.4 + normSmall * 0.55;

      const nCount = 320;
      nodes.count = nCount;
      const speed = 1.2 + normSmall * 4.5;
      const col =
        hawk.stage === 'planck_flash' ? '#e0f2fe' : hawk.stage === 'gamma_glow' ? '#38bdf8' : '#fb7185';
      for (let i = 0; i < nCount; i++) {
        const r = 0.6 + ((t * speed + unitSeeds[i * 4 + 3] * 6.0) % 6.2);
        setNode(
          i,
          unitSeeds[i * 4 + 0] * r,
          unitSeeds[i * 4 + 1] * r,
          unitSeeds[i * 4 + 2] * r,
          0.32 + normSmall * 0.25,
          col
        );
      }
    } else if (activeMode === 'circumbinary_worlds') {
      const cb = evaluateCircumbinaryWorlds(
        params.circumbinaryType,
        params.circumbinarySepAu,
        0.32,
        params.circumbinaryPlanetAu
      );
      const binSepScene = Math.min(4.8, Math.max(0.8, cb.binarySepAu * 0.45));
      const angB = t * 1.4;
      pMesh.visible = true;
      pMesh.position.set(Math.cos(angB) * binSepScene * 0.35, 0, Math.sin(angB) * binSepScene * 0.35);
      pMesh.scale.setScalar(0.45);
      gpu.primaryMat.color.set('#fde047');
      gpu.primaryMat.emissive.set('#d97706');

      sMesh.visible = true;
      sMesh.position.set(-Math.cos(angB) * binSepScene * 0.65, 0, -Math.sin(angB) * binSepScene * 0.65);
      sMesh.scale.setScalar(0.58);
      gpu.secondaryMat.color.set('#fb7185');
      gpu.secondaryMat.emissive.set('#be123c');

      // Habitable zone torus
      rMesh.visible = true;
      rMesh.position.set(
        cb.orbitType === 's_type' ? pMesh.position.x : 0,
        0,
        cb.orbitType === 's_type' ? pMesh.position.z : 0
      );
      rMesh.rotation.set(Math.PI * 0.5, 0, 0);
      rMesh.scale.setScalar(0.95);
      gpu.ringMat.color.set('#34d399');
      gpu.ringMat.opacity = 0.42;

      // Exoplanet
      const pOrbitScene = cb.planetOrbitAu * 2.5;
      const pAng = t * 0.9;
      tMesh.visible = true;
      tMesh.position.set(
        (cb.orbitType === 's_type' ? pMesh.position.x : 0) + Math.cos(pAng) * pOrbitScene,
        0,
        (cb.orbitType === 's_type' ? pMesh.position.z : 0) + Math.sin(pAng) * pOrbitScene
      );
      tMesh.scale.setScalar(0.75);
      gpu.tertiaryMat.color.set(cb.dynamicallyStable ? '#38bdf8' : '#ef4444');
    } else if (activeMode === 'nearby_stars_20ly') {
      // Sol at origin
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.scale.setScalar(0.28);
      gpu.primaryMat.color.set('#fde047');
      gpu.primaryMat.emissive.set('#f59e0b');

      // 20 ly sphere grid
      shMesh.visible = true;
      shMesh.position.set(0, 0, 0);
      shMesh.scale.setScalar(2.05);
      gpu.shellMat.color.set('#38bdf8');
      gpu.shellMat.opacity = 0.12;

      nodes.count = NEARBY_STARS_20LY.length;
      for (let i = 0; i < NEARBY_STARS_20LY.length; i++) {
        const st = NEARBY_STARS_20LY[i];
        const [sx, sy, sz] = starRaDecTo3D(st.raHours, st.decDeg, st.distLy, 0.44);
        const isSel = st.id === params.selectedStarId;
        setNode(i, sx, sy, sz, isSel ? 1.85 : 0.85, st.colorHex);
        pushSegment(0, 0, 0, sx, sy, sz, isSel ? 0.2 : 0.12, isSel ? 0.95 : 0.4, isSel ? 1.0 : 0.6);
        if (isSel) {
          rMesh.visible = true;
          rMesh.position.set(sx, sy, sz);
          rMesh.rotation.set(t * 0.8, t * 0.6, 0);
          rMesh.scale.setScalar(0.18);
          gpu.ringMat.color.set('#22d3ee');
          gpu.ringMat.opacity = 0.95;
        }
      }
    } else if (activeMode === 'exotic_exoplanets_12') {
      const ex =
        EXOTIC_EXOPLANETS_12.find((p) => p.id === params.selectedExoticPlanetId) ??
        EXOTIC_EXOPLANETS_12[0];
      pMesh.visible = true;
      pMesh.position.set(0, 0, 0);
      pMesh.rotation.y = t * 0.35;
      if (ex.archetype === 'tidal_egg') {
        pMesh.scale.set(1.55, 1.05, 1.05);
      } else {
        pMesh.scale.setScalar(1.25);
      }
      gpu.primaryMat.color.set(ex.primaryColorHex);
      gpu.primaryMat.emissive.set(ex.secondaryColorHex);
      gpu.primaryMat.emissiveIntensity = ex.archetype === 'lava_world' ? 0.72 : 0.28;

      if (ex.archetype === 'mega_rings') {
        orMesh.visible = true;
        orMesh.position.set(0, 0, 0);
        orMesh.rotation.set(Math.PI * 0.42, 0.25, 0);
        orMesh.scale.setScalar(1.55);
        gpu.outerRingMat.color.set('#fbbf24');
        gpu.outerRingMat.opacity = 0.68;

        const nCount = 480;
        nodes.count = nCount;
        for (let i = 0; i < nCount; i++) {
          const r = 3.2 + (i % 12) * 0.42;
          const ang = unitSeeds[i * 4 + 0] * Math.PI * 2 + t * (1.5 / Math.sqrt(r));
          const x = Math.cos(ang) * r;
          const z = Math.sin(ang) * r;
          setNode(i, x, z * 0.22, z * 0.96, 0.28, i % 3 === 0 ? '#fef3c7' : '#d97706');
        }
      } else if (ex.archetype === 'circumbinary' || ex.archetype === 'ancient_pulsar') {
        sMesh.visible = true;
        sMesh.position.set(-4.5, 1.4, -3.0);
        sMesh.scale.setScalar(0.65);
        gpu.secondaryMat.color.set(ex.secondaryColorHex);
        tMesh.visible = true;
        tMesh.position.set(-2.6, -0.8, -3.5);
        tMesh.scale.setScalar(0.8);
        gpu.tertiaryMat.color.set('#fb7185');
      } else {
        // Atmospheric winds / molten iron rain / lava embers
        const nCount = 180;
        nodes.count = nCount;
        for (let i = 0; i < nCount; i++) {
          const lat = (unitSeeds[i * 4 + 1] - 0.5) * 1.8;
          const lon = unitSeeds[i * 4 + 0] * Math.PI * 2 + t * 1.3;
          const rad = 2.8 + unitSeeds[i * 4 + 3] * 0.35;
          setNode(
            i,
            rad * Math.cos(lat) * Math.cos(lon),
            rad * Math.sin(lat),
            rad * Math.cos(lat) * Math.sin(lon),
            0.3,
            ex.secondaryColorHex
          );
        }
      }
    } else if (activeMode === 'exo_sky_planetarium') {
      const sky = evaluateExoSkyFromStar(params.selectedStarId);
      const [ox, oy, oz] = starRaDecTo3D(
        sky.observerStar.raHours,
        sky.observerStar.decDeg,
        sky.observerStar.distLy,
        0.55
      );
      // Observer star & golden Sol marker
      pMesh.visible = true;
      pMesh.position.set(-ox * 0.25, -oy * 0.25, -oz * 0.25);
      pMesh.scale.setScalar(0.32);
      gpu.primaryMat.color.set('#fde047');
      gpu.primaryMat.emissive.set('#f59e0b');

      shMesh.visible = true;
      shMesh.position.set(0, 0, 0);
      shMesh.scale.setScalar(2.4);
      gpu.shellMat.color.set('#6366f1');
      gpu.shellMat.opacity = 0.14;

      let nodeIdx = 0;
      for (let c = 0; c < CONSTELLATION_SPECS.length; c++) {
        const spec = CONSTELLATION_SPECS[c];
        for (let p = 0; p < spec.pairs.length; p++) {
          const [a, b] = spec.pairs[p];
          const [ax, ay, az] = raDecToCartesian(a[0], a[1], 11.0);
          const [bx, by, bz] = raDecToCartesian(b[0], b[1], 11.0);
          // Shift by observer offset vector to simulate constellation distortion
          const sax = ax - ox * 0.55;
          const say = ay - oy * 0.55;
          const saz = az - oz * 0.55;
          const sbx = bx - ox * 0.55;
          const sby = by - oy * 0.55;
          const sbz = bz - oz * 0.55;
          pushSegment(sax, say, saz, sbx, sby, sbz, 0.45, 0.78, 1.0);
          if (nodeIdx + 2 < MAX_NODES) {
            setNode(nodeIdx++, sax, say, saz, 0.55, '#e0f2fe');
            setNode(nodeIdx++, sbx, sby, sbz, 0.55, '#e0f2fe');
          }
        }
      }
      nodes.count = nodeIdx;
    } else if (activeMode === 'seti_drake_arecibo') {
      const drake = evaluateDrakeEquation({
        rStar: 2.0,
        fp: 0.85,
        ne: 0.4,
        fl: params.drakeFl,
        fi: params.drakeFi,
        fc: params.drakeFc,
        lYears: params.drakeLYears,
      });
      arecibo.count = ARECIBO_COUNT;
      const rotY = Math.sin(t * 0.35) * 0.25;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (let y = 0; y < ARECIBO_HEIGHT; y++) {
        for (let x = 0; x < ARECIBO_WIDTH; x++) {
          const idx = y * ARECIBO_WIDTH + x;
          const bit = areciboGrid[idx];
          const lx = (x - ARECIBO_WIDTH * 0.5) * 0.19;
          const ly = (ARECIBO_HEIGHT * 0.5 - y) * 0.14;
          dummy.position.set(lx * cosR, ly, lx * sinR);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.setScalar(bit ? 0.95 : 0.16);
          dummy.updateMatrix();
          arecibo.setMatrixAt(idx, dummy.matrix);

          if (!bit) {
            colorScratch.set('#0f172a');
          } else if (y < 12) {
            colorScratch.set('#fbbf24');
          } else if (y < 43) {
            colorScratch.set('#38bdf8');
          } else if (y < 55) {
            colorScratch.set('#f43f5e');
          } else if (y < 61) {
            colorScratch.set('#fde047');
          } else {
            colorScratch.set('#a78bfa');
          }
          arecibo.setColorAt(idx, colorScratch);
        }
      }
      arecibo.instanceMatrix.needsUpdate = true;
      if (arecibo.instanceColor) arecibo.instanceColor.needsUpdate = true;

      // Drake Galactic civilizations ring
      const civNodes = Math.min(200, Math.max(8, Math.round(Math.sqrt(drake.nCivilizations) * 2)));
      nodes.count = civNodes;
      for (let i = 0; i < civNodes; i++) {
        const ang = (i / civNodes) * Math.PI * 2 + t * 0.12;
        const r = 6.2 + (i % 5) * 0.35;
        setNode(i, Math.cos(ang) * r, -5.2, Math.sin(ang) * r, 0.45, '#34d399');
      }
    } else if (activeMode === 'deep_field_3d') {
      const galaxies = deepFieldData.galaxies;
      nodes.count = Math.min(MAX_NODES, galaxies.length);
      for (let i = 0; i < galaxies.length && i < MAX_NODES; i++) {
        const g = galaxies[i];
        const zDepth = (g.redshiftZ / Math.max(2, deepFieldData.maxRedshiftZ)) * 16 - 8;
        const coneR = 0.6 + ((zDepth + 8) / 16) * 5.2;
        setNode(i, g.xNorm * coneR, g.yNorm * coneR, -zDepth, g.sizeRel * 0.72, g.colorHex);
      }
      // Cone bounding lines
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        pushSegment(
          Math.cos(a) * 0.6,
          Math.sin(a) * 0.6,
          8.0,
          Math.cos(a) * 5.8,
          Math.sin(a) * 5.8,
          -8.0,
          0.22,
          0.68,
          0.95
        );
      }
    }

    if (nodes.count > 0) {
      nodes.instanceMatrix.needsUpdate = true;
      if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
    }

    gpu.lineGeo.setDrawRange(0, lineVertCount);
    gpu.lineGeo.attributes.position.needsUpdate = true;
    gpu.lineGeo.attributes.color.needsUpdate = true;
  });

  return (
    <group name="next-gen-astrophysics-scene">
      <ambientLight intensity={0.52} />
      <directionalLight position={[10, 14, 12]} intensity={1.15} />

      <primitive object={gpu.lineSegs} />

      <mesh ref={primaryMeshRef} geometry={gpu.primaryGeo} material={gpu.primaryMat} raycast={NOOP_RAYCAST} />
      <mesh ref={secondaryMeshRef} geometry={gpu.secondaryGeo} material={gpu.secondaryMat} raycast={NOOP_RAYCAST} />
      <mesh ref={tertiaryMeshRef} geometry={gpu.tertiaryGeo} material={gpu.tertiaryMat} raycast={NOOP_RAYCAST} />
      <mesh ref={ringMeshRef} geometry={gpu.ringGeo} material={gpu.ringMat} raycast={NOOP_RAYCAST} />
      <mesh ref={outerRingMeshRef} geometry={gpu.outerRingGeo} material={gpu.outerRingMat} raycast={NOOP_RAYCAST} />
      <mesh ref={shellMeshRef} geometry={gpu.shellGeo} material={gpu.shellMat} raycast={NOOP_RAYCAST} />
      <mesh ref={coneMeshRef} geometry={gpu.coneGeo} material={gpu.coneMat} raycast={NOOP_RAYCAST} />

      <instancedMesh
        ref={nodesRef}
        args={[gpu.nodeGeo, gpu.nodeMat, MAX_NODES]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <instancedMesh
        ref={hexRef}
        args={[gpu.hexGeo, gpu.hexMat, HEX_COUNT]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
      <instancedMesh
        ref={areciboRef}
        args={[gpu.areciboGeo, gpu.areciboMat, ARECIBO_COUNT]}
        raycast={NOOP_RAYCAST}
        frustumCulled={false}
      />
    </group>
  );
};
