import * as THREE from 'three';
import type { MechPaintId } from '@/stores/useAppStore';
import {
  createAlienChitinTexture,
  createArmorMetalTexture,
  createFabricWeaveTexture,
} from '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
import { disposeObjectTree, NOOP_RAYCAST } from '@/engine/three/sceneCleanup';
import type {
  SanctuaryHairId,
  SanctuaryOutfitId,
  SanctuaryPetId,
} from '@/engine/progression/cosmicPrestigeMath';

export { disposeObjectTree, NOOP_RAYCAST };
export type { SanctuaryHairId, SanctuaryOutfitId, SanctuaryPetId };

const sharedGeoCache = new Map<string, THREE.BufferGeometry>();
const sharedMatCache = new Map<string, THREE.Material>();

function getSharedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  const existing = sharedGeoCache.get(key);
  if (existing) return existing as T;
  const geo = create();
  geo.userData.sharedTemplate = true;
  geo.userData.localOwned = false;
  sharedGeoCache.set(key, geo);
  return geo;
}

function getSharedMat<T extends THREE.Material>(key: string, create: () => T): T {
  const existing = sharedMatCache.get(key);
  if (existing) return existing as T;
  const mat = create();
  mat.userData.sharedTemplate = true;
  mat.userData.localOwned = false;
  sharedMatCache.set(key, mat);
  return mat;
}

function addContactShadow(root: THREE.Group, radius: number): void {
  const shadowGeo = getSharedGeo(`contact_shadow_${radius}`, () => {
    const g = new THREE.CircleGeometry(radius, 20);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const shadowMat = getSharedMat('contact_shadow_mat', () =>
    new THREE.MeshBasicMaterial({
      color: '#020617',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const disc = new THREE.Mesh(shadowGeo, shadowMat);
  disc.position.y = 0.025;
  disc.castShadow = false;
  disc.receiveShadow = false;
  disc.raycast = NOOP_RAYCAST;
  root.add(disc);
}

export type SanctuaryHumanPose = 'idle' | 'walk' | 'bow' | 'meditate' | 'ring_bell';

export interface RealisticHumanOptions {
  outfit?: SanctuaryOutfitId | string;
  hair?: SanctuaryHairId | string;
  accentHex?: string;
  skinToneHex?: string;
  hasIncense?: boolean;
  hasLantern?: boolean;
}

export interface ArticulatedRig {
  root: THREE.Group;
  torso?: THREE.Object3D;
  chest?: THREE.Object3D;
  neck?: THREE.Object3D;
  head?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftForearm?: THREE.Object3D;
  rightForearm?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftShin?: THREE.Object3D;
  rightShin?: THREE.Object3D;
  jetpackFlame?: THREE.Object3D;
  visorMesh?: THREE.Mesh;
  incenseItem?: THREE.Object3D;
  lanternItem?: THREE.Object3D;
}

function makeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  m.raycast = NOOP_RAYCAST;
  return m;
}

const VALID_OUTFITS = new Set<SanctuaryOutfitId>([
  'astral_robe',
  'lotus_tunic',
  'commander_coat',
  'eva_suit',
]);

const VALID_HAIRS = new Set<SanctuaryHairId>(['short_sleek', 'topknot_zen', 'long_flowing']);

const OUTFIT_PALETTES: Record<
  SanctuaryOutfitId,
  { primary: string; secondary: string; sash: string; flaredHem: boolean }
> = {
  astral_robe: { primary: '#475569', secondary: '#1e293b', sash: '#f59e0b', flaredHem: true },
  lotus_tunic: { primary: '#e2e8f0', secondary: '#94a3b8', sash: '#fb7185', flaredHem: true },
  commander_coat: { primary: '#1e3a8a', secondary: '#0f172a', sash: '#38bdf8', flaredHem: false },
  eva_suit: { primary: '#f1f5f9', secondary: '#334155', sash: '#22d3ee', flaredHem: false },
};

/**
 * Builds an articulated 2-segment human-proportioned arm (upper arm + elbow pivot + forearm + hand).
 */
function buildJointedArm(
  side: -1 | 1,
  sleeveMat: THREE.Material,
  skinMat: THREE.Material,
  cuffMat: THREE.Material
): { shoulder: THREE.Group; forearm: THREE.Group } {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.25, 0.3, 0);

  const upper = makeMesh(new THREE.CapsuleGeometry(0.064, 0.2, 6, 10), sleeveMat);
  upper.position.set(0, -0.14, 0);
  shoulder.add(upper);

  const forearm = new THREE.Group();
  forearm.position.set(0, -0.28, 0);

  const elbowSphere = makeMesh(new THREE.SphereGeometry(0.06, 10, 8), sleeveMat);
  const lower = makeMesh(new THREE.CapsuleGeometry(0.052, 0.18, 6, 10), skinMat);
  lower.position.set(0, -0.13, 0);
  const cuff = makeMesh(new THREE.TorusGeometry(0.056, 0.015, 6, 12), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, -0.02, 0);
  const hand = makeMesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
  hand.scale.set(0.85, 1.15, 0.72);
  hand.position.set(0, -0.27, 0.01);

  forearm.add(elbowSphere, lower, cuff, hand);
  shoulder.add(forearm);
  return { shoulder, forearm };
}

/**
 * Builds an articulated 2-segment human leg (thigh + knee pivot + shin + sculpted shoe).
 */
function buildJointedLeg(
  side: -1 | 1,
  pantsMat: THREE.Material,
  shoeMat: THREE.Material
): { hip: THREE.Group; shin: THREE.Group } {
  const hip = new THREE.Group();
  hip.position.set(side * 0.125, 0.89, 0);

  const thigh = makeMesh(new THREE.CapsuleGeometry(0.088, 0.28, 6, 12), pantsMat);
  thigh.position.set(0, -0.2, 0);
  hip.add(thigh);

  const shin = new THREE.Group();
  shin.position.set(0, -0.41, 0);

  const knee = makeMesh(new THREE.SphereGeometry(0.078, 10, 8), pantsMat);
  const calf = makeMesh(new THREE.CapsuleGeometry(0.068, 0.28, 6, 12), pantsMat);
  calf.position.set(0, -0.19, 0);

  const foot = makeMesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), shoeMat);
  foot.rotation.x = Math.PI / 2;
  foot.position.set(0, -0.41, 0.06);

  shin.add(knee, calf, foot);
  hip.add(shin);
  return { hip, shin };
}

/**
 * Builds a realistic sculpted 3D human character rig (~1.75m human proportions) with
 * LatheGeometry torso/robe contours, face features, hairstyle variants, and 2-segment elbows/knees.
 */
export function buildRealisticHumanRig(options: RealisticHumanOptions = {}): ArticulatedRig {
  const outfitId: SanctuaryOutfitId = VALID_OUTFITS.has(options.outfit as SanctuaryOutfitId)
    ? (options.outfit as SanctuaryOutfitId)
    : 'astral_robe';
  const hairId: SanctuaryHairId = VALID_HAIRS.has(options.hair as SanctuaryHairId)
    ? (options.hair as SanctuaryHairId)
    : 'short_sleek';
  const palette = OUTFIT_PALETTES[outfitId];
  const accentHex = options.accentHex ?? palette.sash;

  const root = new THREE.Group();
  const robeTex = createFabricWeaveTexture(palette.primary, accentHex);

  const outfitMat = new THREE.MeshStandardMaterial({
    color: robeTex ? '#ffffff' : palette.primary,
    map: robeTex ?? undefined,
    roughness: 0.62,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.secondary,
    roughness: 0.52,
    metalness: 0.24,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.3,
    roughness: 0.36,
    metalness: 0.3,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinToneHex ?? '#eac0a2',
    roughness: 0.54,
    metalness: 0.02,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: '#c97c72',
    roughness: 0.48,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#1e1b18',
    roughness: 0.64,
    metalness: 0.16,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const irisMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });

  addContactShadow(root, 0.44);

  // Torso sculpted with LatheGeometry so waist, ribcage, and flared tunic read organically
  const torso = new THREE.Group();
  torso.position.set(0, 1.09, 0);
  root.add(torso);

  const profilePts = palette.flaredHem
    ? [
        new THREE.Vector2(0.01, -0.34),
        new THREE.Vector2(0.24, -0.34),
        new THREE.Vector2(0.19, -0.14),
        new THREE.Vector2(0.15, 0.0),
        new THREE.Vector2(0.21, 0.22),
        new THREE.Vector2(0.19, 0.34),
        new THREE.Vector2(0.08, 0.38),
        new THREE.Vector2(0.0, 0.38),
      ]
    : [
        new THREE.Vector2(0.01, -0.18),
        new THREE.Vector2(0.17, -0.18),
        new THREE.Vector2(0.15, 0.0),
        new THREE.Vector2(0.21, 0.24),
        new THREE.Vector2(0.19, 0.34),
        new THREE.Vector2(0.08, 0.38),
        new THREE.Vector2(0.0, 0.38),
      ];
  const chestGeo = new THREE.LatheGeometry(profilePts, 18);
  const chest = makeMesh(chestGeo, outfitMat);
  chest.scale.set(1.06, 1.0, 0.72);
  torso.add(chest);

  const waistBelt = makeMesh(new THREE.TorusGeometry(0.16, 0.028, 8, 20), sashMat);
  waistBelt.rotation.x = Math.PI / 2;
  waistBelt.scale.set(1.04, 0.76, 1);
  waistBelt.position.set(0, -0.02, 0);
  torso.add(waistBelt);

  // Flowing sash tassel hanging naturally in front of waist
  const sashTassel = makeMesh(new THREE.BoxGeometry(0.065, 0.24, 0.025), sashMat);
  sashTassel.position.set(0.05, -0.15, 0.145);
  torso.add(sashTassel);

  const lapel = makeMesh(new THREE.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), sashMat);
  lapel.position.set(0, 0.29, 0.07);
  lapel.rotation.set(Math.PI * 0.68, 0, 0);
  torso.add(lapel);

  // Neck + Sculpted Ovoid Human Head
  const neck = makeMesh(new THREE.CylinderGeometry(0.058, 0.068, 0.14, 12), skinMat);
  neck.position.set(0, 0.42, 0.01);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.57, 0.02);
  torso.add(head);

  const cranium = makeMesh(new THREE.SphereGeometry(0.145, 22, 18), skinMat);
  cranium.scale.set(0.88, 1.08, 0.94);
  head.add(cranium);

  // Jawline contour & soft lips
  const chin = makeMesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
  chin.scale.set(0.95, 0.72, 0.85);
  chin.position.set(0, -0.092, 0.052);
  const mouth = makeMesh(new THREE.CapsuleGeometry(0.008, 0.026, 4, 6), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.058, 0.125);
  head.add(chin, mouth);

  // Nose bridge & Ears
  const nose = makeMesh(new THREE.ConeGeometry(0.022, 0.055, 8), skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.01, 0.142);
  head.add(nose);

  const earGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const earL = makeMesh(earGeo, skinMat);
  earL.scale.set(0.45, 1.15, 0.75);
  earL.position.set(-0.128, -0.01, -0.01);
  const earR = makeMesh(earGeo.clone(), skinMat);
  earR.scale.set(0.45, 1.15, 0.75);
  earR.position.set(0.128, -0.01, -0.01);
  head.add(earL, earR);

  // Eyes, Catchlights & Eyebrows
  for (const side of [-1, 1] as const) {
    const sclera = makeMesh(new THREE.SphereGeometry(0.02, 10, 8), eyeWhiteMat);
    sclera.position.set(side * 0.048, 0.018, 0.118);
    const iris = makeMesh(new THREE.SphereGeometry(0.012, 8, 8), irisMat);
    iris.position.set(side * 0.048, 0.018, 0.13);
    const catchlight = makeMesh(new THREE.SphereGeometry(0.004, 6, 6), eyeWhiteMat);
    catchlight.position.set(side * 0.048 + 0.004, 0.022, 0.139);
    const brow = makeMesh(new THREE.BoxGeometry(0.045, 0.01, 0.014), hairMat);
    brow.position.set(side * 0.048, 0.048, 0.122);
    brow.rotation.z = side * -0.06;
    head.add(sclera, iris, catchlight, brow);
  }

  // Hairstyles (short_sleek / topknot_zen / long_flowing)
  const hairCap = makeMesh(
    new THREE.SphereGeometry(0.152, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.scale.set(0.9, 1.06, 0.96);
  hairCap.position.set(0, 0.015, -0.008);
  head.add(hairCap);

  if (hairId === 'topknot_zen') {
    const bun = makeMesh(new THREE.SphereGeometry(0.062, 12, 10), hairMat);
    bun.position.set(0, 0.185, -0.04);
    const pin = makeMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), sashMat);
    pin.rotation.z = Math.PI * 0.42;
    pin.position.set(0, 0.19, -0.04);
    head.add(bun, pin);
  } else if (hairId === 'long_flowing') {
    const backFall = makeMesh(new THREE.CapsuleGeometry(0.11, 0.24, 6, 12), hairMat);
    backFall.scale.set(1.05, 1, 0.52);
    backFall.position.set(0, -0.1, -0.085);
    head.add(backFall);
  }

  // Arms (2-segment shoulder + elbow/forearm)
  const left = buildJointedArm(-1, outfitMat, skinMat, sashMat);
  const right = buildJointedArm(1, outfitMat, skinMat, sashMat);
  torso.add(left.shoulder, right.shoulder);

  // Optional handheld incense stick for Sanctuary rituals
  let incenseItem: THREE.Group | undefined;
  if (options.hasIncense) {
    incenseItem = new THREE.Group();
    incenseItem.position.set(0, -0.26, 0.05);
    const stick = makeMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), trimMat);
    stick.rotation.x = Math.PI * 0.35;
    stick.position.set(0, 0.06, 0.08);
    const ember = makeMesh(new THREE.SphereGeometry(0.016, 8, 8), sashMat);
    ember.position.set(0, 0.13, 0.19);
    incenseItem.add(stick, ember);
    right.forearm.add(incenseItem);
  }

  // Legs (2-segment hip + knee/shin)
  const leftL = buildJointedLeg(-1, trimMat, trimMat);
  const rightL = buildJointedLeg(1, trimMat, trimMat);
  root.add(leftL.hip, rightL.hip);

  return {
    root,
    torso,
    chest,
    neck,
    head,
    leftArm: left.shoulder,
    rightArm: right.shoulder,
    leftForearm: left.forearm,
    rightForearm: right.forearm,
    leftLeg: leftL.hip,
    rightLeg: rightL.hip,
    leftShin: leftL.shin,
    rightShin: rightL.shin,
    incenseItem,
  };
}

/**
 * Animates a realistic Sanctuary human avatar smoothly through idle, walk, bow (namaste), meditate (lotus seat), or bell strike poses.
 */
export function animateSanctuaryHumanPose(
  rig: ArticulatedRig,
  elapsed: number,
  speedNorm: number,
  pose: SanctuaryHumanPose
): void {
  const breathe = Math.sin(elapsed * 2.1) * 0.025;

  if (pose === 'meditate') {
    rig.root.position.y = -0.46;
    if (rig.torso) rig.torso.rotation.set(0.06 + breathe * 0.4, 0, 0);
    if (rig.head) rig.head.rotation.set(0.12, 0, 0);
    if (rig.leftLeg) rig.leftLeg.rotation.set(-1.35, -0.52, 0);
    if (rig.rightLeg) rig.rightLeg.rotation.set(-1.35, 0.52, 0);
    if (rig.leftShin) rig.leftShin.rotation.set(2.05, 0, 0.42);
    if (rig.rightShin) rig.rightShin.rotation.set(2.05, 0, -0.42);
    if (rig.leftArm) rig.leftArm.rotation.set(-0.32, 0.18, 0.22);
    if (rig.rightArm) rig.rightArm.rotation.set(-0.32, -0.18, -0.22);
    if (rig.leftForearm) rig.leftForearm.rotation.set(-1.12, 0.38, 0);
    if (rig.rightForearm) rig.rightForearm.rotation.set(-1.12, -0.38, 0);
    return;
  }

  rig.root.position.y = 0;

  if (pose === 'bow') {
    const bowDepth = 0.42 + Math.sin(elapsed * 3.0) * 0.04;
    if (rig.torso) rig.torso.rotation.set(bowDepth, 0, 0);
    if (rig.head) rig.head.rotation.set(0.18, 0, 0);
    // Clasped palms at chest height
    if (rig.leftArm) rig.leftArm.rotation.set(-0.75, 0.35, -0.2);
    if (rig.rightArm) rig.rightArm.rotation.set(-0.75, -0.35, 0.2);
    if (rig.leftForearm) rig.leftForearm.rotation.set(-1.15, 0.3, 0);
    if (rig.rightForearm) rig.rightForearm.rotation.set(-1.15, -0.3, 0);
    if (rig.leftLeg) rig.leftLeg.rotation.set(0, 0, 0);
    if (rig.rightLeg) rig.rightLeg.rotation.set(0, 0, 0);
    if (rig.leftShin) rig.leftShin.rotation.set(0.08, 0, 0);
    if (rig.rightShin) rig.rightShin.rotation.set(0.08, 0, 0);
    return;
  }

  if (pose === 'ring_bell') {
    const strike = Math.sin(elapsed * 8.0) * 0.45;
    if (rig.torso) rig.torso.rotation.set(0.12, -0.18 + strike * 0.2, 0);
    if (rig.rightArm) rig.rightArm.rotation.set(-1.25 + strike, 0, -0.15);
    if (rig.rightForearm) rig.rightForearm.rotation.set(-0.65, 0, 0);
    if (rig.leftArm) rig.leftArm.rotation.set(-0.2, 0, 0.12);
    if (rig.leftForearm) rig.leftForearm.rotation.set(-0.3, 0, 0);
    if (rig.leftLeg) rig.leftLeg.rotation.set(0.1, 0, 0);
    if (rig.rightLeg) rig.rightLeg.rotation.set(-0.1, 0, 0);
    if (rig.leftShin) rig.leftShin.rotation.set(0.05, 0, 0);
    if (rig.rightShin) rig.rightShin.rotation.set(0.15, 0, 0);
    return;
  }

  // Smooth walk / idle stride with natural knee & elbow flexion
  const strideAmp = Math.min(1, speedNorm);
  const phase = elapsed * 8.2;
  const legSwing = Math.sin(phase) * 0.62 * strideAmp;
  const kneeL = Math.max(0.05, Math.sin(phase - 0.9) * 0.72 * strideAmp);
  const kneeR = Math.max(0.05, Math.sin(phase + Math.PI - 0.9) * 0.72 * strideAmp);

  if (rig.torso) rig.torso.rotation.set(strideAmp * 0.08 + breathe * 0.3, Math.sin(phase) * 0.06 * strideAmp, 0);
  if (rig.head) rig.head.rotation.set(breathe * 0.5, 0, 0);
  if (rig.leftLeg) rig.leftLeg.rotation.set(legSwing, 0, 0);
  if (rig.rightLeg) rig.rightLeg.rotation.set(-legSwing, 0, 0);
  if (rig.leftShin) rig.leftShin.rotation.set(kneeL, 0, 0);
  if (rig.rightShin) rig.rightShin.rotation.set(kneeR, 0, 0);

  if (rig.leftArm) rig.leftArm.rotation.set(-legSwing * 0.72, 0, 0.08);
  if (rig.rightArm) rig.rightArm.rotation.set(legSwing * 0.72, 0, -0.08);
  if (rig.leftForearm) rig.leftForearm.rotation.set(-0.25 - strideAmp * 0.35, 0, 0);
  if (rig.rightForearm) rig.rightForearm.rotation.set(-0.25 - strideAmp * 0.35, 0, 0);
}

/**
 * Builds an accompanying spirit pet or mini TARS companion for Sanctuary & Space explorations.
 */
export function buildCompanionPetRig(petId: Exclude<SanctuaryPetId, 'none'>): ArticulatedRig {
  if (petId === 'mini_tars') {
    return buildMiniTarsRig();
  }

  const root = new THREE.Group();
  const isCrane = petId === 'nebula_crane';
  const mainMat = new THREE.MeshStandardMaterial({
    color: isCrane ? '#f8fafc' : '#f472b6',
    emissive: isCrane ? '#38bdf8' : '#db2777',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: isCrane ? '#7dd3fc' : '#fde047',
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });

  if (isCrane) {
    const body = makeMesh(new THREE.CapsuleGeometry(0.1, 0.24, 6, 10), mainMat);
    body.rotation.x = Math.PI * 0.42;
    const wingGeo = new THREE.BoxGeometry(0.42, 0.025, 0.16);
    const leftArm = makeMesh(wingGeo, glowMat, false, false);
    leftArm.position.set(-0.24, 0.05, 0);
    const rightArm = makeMesh(wingGeo.clone(), glowMat, false, false);
    rightArm.position.set(0.24, 0.05, 0);
    const neck = makeMesh(new THREE.CapsuleGeometry(0.032, 0.16, 4, 8), mainMat);
    neck.rotation.x = 0.28;
    neck.position.set(0, 0.1, 0.15);
    const head = makeMesh(new THREE.ConeGeometry(0.05, 0.16, 8), mainMat);
    head.rotation.x = Math.PI * 0.48;
    head.position.set(0, 0.18, 0.25);
    root.add(body, leftArm, rightArm, neck, head);
    return { root, torso: body, leftArm, rightArm, head };
  }

  // Radiant Curved Two-Tier Celestial Lotus Spirit
  const core = makeMesh(new THREE.SphereGeometry(0.12, 14, 12), glowMat, false, false);
  root.add(core);
  const outerGeo = new THREE.SphereGeometry(0.095, 10, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = makeMesh(outerGeo, mainMat, false, false);
    petal.scale.set(0.62, 0.3, 1.45);
    petal.position.set(Math.sin(a) * 0.18, -0.02, Math.cos(a) * 0.18);
    petal.rotation.y = a;
    petal.rotation.x = -0.35;
    root.add(petal);
  }
  const innerGeo = new THREE.SphereGeometry(0.075, 8, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    const petal = makeMesh(innerGeo, mainMat, false, false);
    petal.scale.set(0.55, 0.28, 1.2);
    petal.position.set(Math.sin(a) * 0.11, 0.05, Math.cos(a) * 0.11);
    petal.rotation.y = a;
    petal.rotation.x = -0.65;
    root.add(petal);
  }
  return { root, torso: core };
}

/**
 * Builds an articulated 3D Space Explorer / Combat Astronaut rig with contoured Lathe torso,
 * 2-segment arms & legs with knee/elbow joints, human head behind gold visor, and jetpack.
 * Every geometry & material is locally owned and must be freed via `disposeObjectTree`.
 */
export function buildAstronautRig(accentHex = '#38bdf8'): ArticulatedRig {
  const root = new THREE.Group();
  const suitTex = createArmorMetalTexture('#e2e8f0', accentHex);

  const suitMat = new THREE.MeshStandardMaterial({
    color: suitTex ? '#ffffff' : '#e2e8f0',
    map: suitTex ?? undefined,
    roughness: 0.36,
    metalness: 0.28,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.52,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.45,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#b45309',
    emissiveIntensity: 0.65,
    roughness: 0.08,
    metalness: 0.96,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.88,
  });
  const coreFlameMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0.95,
  });

  addContactShadow(root, 0.48);

  // Sculpted Suit Torso + Chest Armor Console
  const torso = new THREE.Group();
  torso.position.set(0, 1.15, 0);
  root.add(torso);

  const torsoLathe = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.02, -0.32),
      new THREE.Vector2(0.24, -0.32),
      new THREE.Vector2(0.22, -0.06),
      new THREE.Vector2(0.29, 0.24),
      new THREE.Vector2(0.26, 0.36),
      new THREE.Vector2(0.08, 0.4),
    ],
    18
  );
  const chest = makeMesh(torsoLathe, suitMat);
  chest.scale.set(1.12, 1.0, 0.76);
  torso.add(chest);

  const harness = makeMesh(new THREE.BoxGeometry(0.42, 0.32, 0.36), darkJointMat);
  harness.position.set(0, 0.1, 0.04);
  const chestCore = makeMesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), accentMat);
  chestCore.position.set(0, 0.12, 0.22);
  torso.add(harness, chestCore);

  // Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const pL = makeMesh(pauldronGeo, suitMat);
  pL.position.set(-0.4, 0.28, 0);
  pL.rotation.z = 0.42;
  const pR = makeMesh(pauldronGeo.clone(), suitMat);
  pR.position.set(0.4, 0.28, 0);
  pR.rotation.z = -0.42;
  torso.add(pL, pR);

  const belt = makeMesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 14), darkJointMat);
  belt.scale.set(1.05, 1, 0.76);
  belt.position.set(0, -0.28, 0);
  torso.add(belt);

  // Jetpack backpack + twin armored nozzles
  const pack = makeMesh(new THREE.CapsuleGeometry(0.22, 0.3, 6, 12), darkJointMat);
  pack.scale.set(1.15, 1.0, 0.72);
  pack.position.set(0, 0.06, -0.3);
  torso.add(pack);

  const packStripe = makeMesh(new THREE.BoxGeometry(0.42, 0.09, 0.28), accentMat);
  packStripe.position.set(0, 0.18, -0.3);
  torso.add(packStripe);

  // Dual thruster cones with bright plasma inner cores
  const jetpackFlame = new THREE.Group();
  jetpackFlame.position.set(0, -0.34, -0.32);
  const coneGeo = new THREE.ConeGeometry(0.11, 0.62, 10);
  coneGeo.rotateX(Math.PI);
  const coreConeGeo = new THREE.ConeGeometry(0.055, 0.42, 8);
  coreConeGeo.rotateX(Math.PI);
  const flameL = makeMesh(coneGeo, flameMat);
  flameL.position.set(-0.16, -0.24, 0);
  const flameR = makeMesh(coneGeo.clone(), flameMat);
  flameR.position.set(0.16, -0.24, 0);
  const coreL = makeMesh(coreConeGeo, coreFlameMat);
  coreL.position.set(-0.16, -0.18, 0);
  const coreR = makeMesh(coreConeGeo.clone(), coreFlameMat);
  coreR.position.set(0.16, -0.18, 0);
  jetpackFlame.add(flameL, flameR, coreL, coreR);
  torso.add(jetpackFlame);

  // Helmet & Gold Reflective Visor + Specular Rim Highlight
  const head = new THREE.Group();
  head.position.set(0, 0.63, 0);
  torso.add(head);

  const helmet = makeMesh(new THREE.SphereGeometry(0.31, 20, 16), suitMat);
  head.add(helmet);

  const visorMesh = makeMesh(new THREE.SphereGeometry(0.25, 18, 14), visorMat);
  visorMesh.scale.set(1.02, 0.82, 0.84);
  visorMesh.position.set(0, 0.02, 0.13);
  const visorCollar = makeMesh(new THREE.TorusGeometry(0.25, 0.025, 8, 22), darkJointMat);
  visorCollar.position.set(0, 0.02, 0.12);
  head.add(visorMesh, visorCollar);

  const antenna = makeMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), accentMat);
  antenna.position.set(0.26, 0.18, -0.05);
  head.add(antenna);

  // 2-Segment Articulated Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.42, 0.28, 0);
  const armUpperL = makeMesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 10), suitMat);
  armUpperL.position.set(0, -0.15, 0);
  const leftForearm = new THREE.Group();
  leftForearm.position.set(0, -0.31, 0);
  const armLowerL = makeMesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 10), darkJointMat);
  armLowerL.position.set(0, -0.14, 0);
  leftForearm.add(armLowerL);
  leftArm.add(armUpperL, leftForearm);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.42, 0.28, 0);
  const armUpperR = makeMesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 10), suitMat);
  armUpperR.position.set(0, -0.15, 0);
  const rightForearm = new THREE.Group();
  rightForearm.position.set(0, -0.31, 0);
  const armLowerR = makeMesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 10), darkJointMat);
  armLowerR.position.set(0, -0.14, 0);
  // Mounted Plasma Rifle / Tool on right forearm
  const rifle = makeMesh(new THREE.BoxGeometry(0.14, 0.15, 0.6), darkJointMat);
  rifle.position.set(0, -0.2, 0.28);
  const rifleTip = makeMesh(new THREE.BoxGeometry(0.1, 0.1, 0.16), accentMat);
  rifleTip.position.set(0, -0.2, 0.6);
  rightForearm.add(armLowerR, rifle, rifleTip);
  rightArm.add(armUpperR, rightForearm);
  torso.add(rightArm);

  // 2-Segment Articulated Legs (Thigh + Knee + Shin + Boot)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.78, 0);
  const thighL = makeMesh(new THREE.CapsuleGeometry(0.115, 0.26, 6, 10), suitMat);
  thighL.position.set(0, -0.17, 0);
  const leftShin = new THREE.Group();
  leftShin.position.set(0, -0.34, 0);
  const shinL = makeMesh(new THREE.CapsuleGeometry(0.098, 0.24, 6, 10), suitMat);
  shinL.position.set(0, -0.16, 0);
  const bootL = makeMesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 10), darkJointMat);
  bootL.rotation.x = Math.PI / 2;
  bootL.position.set(0, -0.33, 0.05);
  leftShin.add(shinL, bootL);
  leftLeg.add(thighL, leftShin);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.78, 0);
  const thighR = makeMesh(new THREE.CapsuleGeometry(0.115, 0.26, 6, 10), suitMat);
  thighR.position.set(0, -0.17, 0);
  const rightShin = new THREE.Group();
  rightShin.position.set(0, -0.34, 0);
  const shinR = makeMesh(new THREE.CapsuleGeometry(0.098, 0.24, 6, 10), suitMat);
  shinR.position.set(0, -0.16, 0);
  const bootR = makeMesh(new THREE.CapsuleGeometry(0.105, 0.16, 6, 10), darkJointMat);
  bootR.rotation.x = Math.PI / 2;
  bootR.position.set(0, -0.33, 0.05);
  rightShin.add(shinR, bootR);
  rightLeg.add(thighR, rightShin);
  root.add(rightLeg);

  return {
    root,
    torso,
    chest,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    jetpackFlame,
    visorMesh,
  };
}

/**
 * Animates humanoid astronaut or mech limbs cleanly with knee/elbow flexion and zero allocations.
 */
export function animateHumanoidRun(
  rig: ArticulatedRig,
  elapsed: number,
  speedNorm: number,
  jetpacking: boolean
): void {
  const s = Math.min(1, speedNorm);
  const swing = Math.sin(elapsed * 11.5) * 0.68 * s;
  if (rig.leftLeg) rig.leftLeg.rotation.x = jetpacking ? -0.25 : swing;
  if (rig.rightLeg) rig.rightLeg.rotation.x = jetpacking ? 0.22 : -swing;
  if (rig.leftShin) {
    rig.leftShin.rotation.x = jetpacking ? 0.45 : Math.max(0.06, Math.sin(elapsed * 11.5 - 0.85) * 0.72 * s);
  }
  if (rig.rightShin) {
    rig.rightShin.rotation.x = jetpacking ? 0.35 : Math.max(0.06, Math.sin(elapsed * 11.5 + Math.PI - 0.85) * 0.72 * s);
  }
  if (rig.leftArm) rig.leftArm.rotation.x = jetpacking ? -0.45 : -swing * 0.82;
  if (rig.rightArm) rig.rightArm.rotation.x = jetpacking ? -0.35 : -0.32 + swing * 0.25;
  if (rig.leftForearm) rig.leftForearm.rotation.x = -0.3 - s * 0.35;
  if (rig.rightForearm) rig.rightForearm.rotation.x = -0.25;
  if (rig.torso) {
    rig.torso.rotation.x = jetpacking ? 0.18 : s * 0.08;
  }
  if (rig.jetpackFlame) {
    const flameScale = jetpacking ? 1.15 + Math.sin(elapsed * 42) * 0.25 : s > 0.2 ? 0.38 : 0.12;
    rig.jetpackFlame.scale.set(1, flameScale, 1);
    rig.jetpackFlame.visible = flameScale > 0.14;
  }
}

/**
 * Builds a hovering miniature TARS companion monolith.
 */
export function buildMiniTarsRig(): ArticulatedRig {
  const root = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.35,
    metalness: 0.78,
  });
  const screenMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  for (let i = 0; i < 4; i++) {
    const slab = makeMesh(new THREE.BoxGeometry(0.14, 0.78, 0.18), metalMat);
    slab.position.set((i - 1.5) * 0.16, 0, 0);
    root.add(slab);
  }
  const screen = makeMesh(new THREE.BoxGeometry(0.26, 0.12, 0.03), screenMat);
  screen.position.set(-0.08, 0.18, 0.1);
  root.add(screen);

  return { root };
}

const MECH_PAINTS: Record<MechPaintId, { primary: string; secondary: string; glow: string }> = {
  cobalt: { primary: '#2563eb', secondary: '#1e293b', glow: '#38bdf8' },
  crimson: { primary: '#dc2626', secondary: '#1f2937', glow: '#fb923c' },
  gold: { primary: '#d97706', secondary: '#1c1917', glow: '#fde047' },
  obsidian: { primary: '#334155', secondary: '#0f172a', glow: '#a855f7' },
};

/**
 * Builds an imposing 8-meter articulated bipedal Orbital Space Mech with twin weapons
 * (Plasma Autocannon left arm + Armor-Piercing Railgun right arm) and dorsal thrusters.
 */
export function buildSpaceMechRig(paint: MechPaintId = 'cobalt'): ArticulatedRig {
  const palette = MECH_PAINTS[paint] ?? MECH_PAINTS.cobalt;
  const root = new THREE.Group();

  const armorMat = getSharedMat(`mech:${paint}:armor`, () => {
    const hullTex = createArmorMetalTexture(palette.primary, palette.glow);
    return new THREE.MeshStandardMaterial({
      color: hullTex ? '#ffffff' : palette.primary,
      map: hullTex ?? undefined,
      roughness: 0.28,
      metalness: 0.72,
    });
  });
  const frameMat = getSharedMat(`mech:${paint}:frame`, () =>
    new THREE.MeshStandardMaterial({
      color: palette.secondary,
      roughness: 0.46,
      metalness: 0.62,
    })
  );
  const glowMat = getSharedMat(`mech:${paint}:glow`, () =>
    new THREE.MeshStandardMaterial({
      color: palette.glow,
      emissive: palette.glow,
      emissiveIntensity: 2.0,
      roughness: 0.18,
      metalness: 0.25,
      toneMapped: false,
    })
  );
  const flameMat = getSharedMat(`mech:${paint}:flame`, () =>
    new THREE.MeshBasicMaterial({
      color: palette.glow,
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    })
  );

  addContactShadow(root, 1.35);

  // Heavy Torso & Armored Sensor Head & Arc Reactor
  const torso = new THREE.Group();
  torso.position.set(0, 2.37, 0);
  root.add(torso);

  const hull = makeMesh(getSharedGeo('mech:hull', () => new THREE.BoxGeometry(1.7, 1.45, 1.2)), armorMat);
  torso.add(hull);

  const chestBevel = makeMesh(
    getSharedGeo('mech:chest_bevel', () => new THREE.BoxGeometry(1.38, 0.92, 1.32)),
    frameMat
  );
  chestBevel.position.set(0, 0.05, 0.04);
  torso.add(chestBevel);

  const reactorRing = makeMesh(
    getSharedGeo('mech:reactor_ring', () => new THREE.TorusGeometry(0.28, 0.06, 8, 20)),
    frameMat
  );
  reactorRing.position.set(0, -0.05, 0.71);
  const reactorCore = makeMesh(
    getSharedGeo('mech:reactor_core', () => new THREE.SphereGeometry(0.2, 14, 12)),
    glowMat
  );
  reactorCore.scale.set(1, 1, 0.45);
  reactorCore.position.set(0, -0.05, 0.72);
  torso.add(reactorRing, reactorCore);

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0.15);
  const headDome = makeMesh(
    getSharedGeo('mech:head_dome', () => new THREE.CylinderGeometry(0.38, 0.52, 0.48, 8)),
    armorMat
  );
  const headVisor = makeMesh(
    getSharedGeo('mech:head_visor', () => new THREE.BoxGeometry(0.66, 0.16, 0.22)),
    glowMat
  );
  headVisor.position.set(0, 0.02, 0.36);
  head.add(headDome, headVisor);
  torso.add(head);

  const cockpitVisor = makeMesh(
    getSharedGeo('mech:cockpit_visor', () => new THREE.BoxGeometry(0.95, 0.32, 0.35)),
    glowMat
  );
  cockpitVisor.position.set(0, 0.36, 0.55);
  torso.add(cockpitVisor);

  // Angled Shoulder Pauldrons & Stabilizer Fins
  const pauldronGeo = getSharedGeo('mech:pauldron', () => new THREE.BoxGeometry(0.78, 0.68, 1.18));
  const pauldronL = makeMesh(pauldronGeo, armorMat);
  pauldronL.position.set(-1.18, 0.46, 0);
  pauldronL.rotation.z = 0.14;
  const pauldronR = makeMesh(pauldronGeo, armorMat);
  pauldronR.position.set(1.18, 0.46, 0);
  pauldronR.rotation.z = -0.14;
  torso.add(pauldronL, pauldronR);

  // Dorsal Booster Thrusters
  const jetpackFlame = new THREE.Group();
  jetpackFlame.position.set(0, -0.1, -0.78);
  const coneGeo = getSharedGeo('mech:jet_cone', () => {
    const g = new THREE.ConeGeometry(0.24, 1.15, 10);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const jetL = makeMesh(coneGeo, flameMat);
  jetL.position.set(-0.45, 0.2, -0.45);
  const jetR = makeMesh(coneGeo, flameMat);
  jetR.position.set(0.45, 0.2, -0.45);
  jetpackFlame.add(jetL, jetR);
  torso.add(jetpackFlame);

  // Left Arm: Twin Rotary Plasma Autocannon
  const armUpperGeo = getSharedGeo('mech:arm_upper', () => new THREE.BoxGeometry(0.42, 0.9, 0.46));
  const plasmaPodGeo = getSharedGeo('mech:plasma_pod', () => new THREE.BoxGeometry(0.48, 0.44, 1.38));
  const barrelGeo = getSharedGeo('mech:barrel', () => new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8));

  const leftArm = new THREE.Group();
  leftArm.position.set(-1.32, 0.05, 0.1);
  const lUpper = makeMesh(armUpperGeo, frameMat);
  lUpper.position.set(0, -0.35, 0);
  const plasmaPod = makeMesh(plasmaPodGeo, armorMat);
  plasmaPod.position.set(0, -0.72, 0.55);
  const barrel1 = makeMesh(barrelGeo, glowMat);
  barrel1.rotation.x = Math.PI / 2;
  barrel1.position.set(-0.11, -0.72, 1.35);
  const barrel2 = makeMesh(barrelGeo, glowMat);
  barrel2.rotation.x = Math.PI / 2;
  barrel2.position.set(0.11, -0.72, 1.35);
  leftArm.add(lUpper, plasmaPod, barrel1, barrel2);
  torso.add(leftArm);

  // Right Arm: Heavy Magnetic Railgun with Accelerator Coils
  const rightArm = new THREE.Group();
  rightArm.position.set(1.32, 0.05, 0.1);
  const rUpper = makeMesh(armUpperGeo, frameMat);
  rUpper.position.set(0, -0.35, 0);
  const railHousing = makeMesh(
    getSharedGeo('mech:rail_housing', () => new THREE.BoxGeometry(0.44, 0.48, 1.8)),
    frameMat
  );
  railHousing.position.set(0, -0.72, 0.72);
  const railCore = makeMesh(
    getSharedGeo('mech:rail_core', () => new THREE.BoxGeometry(0.18, 0.18, 2.05)),
    glowMat
  );
  railCore.position.set(0, -0.72, 0.96);
  const coilGeo = getSharedGeo('mech:rail_coil', () => new THREE.TorusGeometry(0.24, 0.04, 6, 12));
  for (let c = 0; c < 3; c++) {
    const coil = makeMesh(coilGeo, glowMat);
    coil.position.set(0, -0.72, 0.5 + c * 0.52);
    rightArm.add(coil);
  }
  rightArm.add(rUpper, railHousing, railCore);
  torso.add(rightArm);

  // Pelvis & Articulated Mech Legs + Knee Armor
  const pelvis = makeMesh(getSharedGeo('mech:pelvis', () => new THREE.BoxGeometry(1.15, 0.42, 0.85)), frameMat);
  pelvis.position.set(0, 1.5, 0);
  root.add(pelvis);

  const legGeo = getSharedGeo('mech:leg', () => new THREE.BoxGeometry(0.52, 1.38, 0.58));
  const footGeo = getSharedGeo('mech:foot', () => new THREE.BoxGeometry(0.68, 0.3, 0.95));
  const kneePadGeo = getSharedGeo('mech:knee_pad', () => new THREE.BoxGeometry(0.58, 0.36, 0.25));

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.52, 1.4, 0);
  const lLegMesh = makeMesh(legGeo, armorMat);
  lLegMesh.position.set(0, -0.68, 0);
  const lKnee = makeMesh(kneePadGeo, frameMat);
  lKnee.position.set(0, -0.62, 0.32);
  const lFoot = makeMesh(footGeo, frameMat);
  lFoot.position.set(0, -1.24, 0.15);
  leftLeg.add(lLegMesh, lKnee, lFoot);
  root.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.52, 1.4, 0);
  const rLegMesh = makeMesh(legGeo, armorMat);
  rLegMesh.position.set(0, -0.68, 0);
  const rKnee = makeMesh(kneePadGeo, frameMat);
  rKnee.position.set(0, -0.62, 0.32);
  const rFoot = makeMesh(footGeo, frameMat);
  rFoot.position.set(0, -1.24, 0.15);
  rightLeg.add(rLegMesh, rKnee, rFoot);
  root.add(rightLeg);

  return { root, head, torso, leftArm, rightArm, leftLeg, rightLeg, jetpackFlame };
}

/**
 * Builds an aggressive Alien Drone / Mechanical Parasite enemy mesh.
 */
export function buildAlienDroneRig(accentHex = '#ef4444'): ArticulatedRig {
  const root = new THREE.Group();

  const shellMat = getSharedMat(`alien_drone:${accentHex}:shell`, () => {
    const chitinTex = createAlienChitinTexture('#1e1b4b', accentHex);
    return new THREE.MeshStandardMaterial({
      color: chitinTex ? '#ffffff' : '#1e1b4b',
      map: chitinTex ?? undefined,
      roughness: 0.32,
      metalness: 0.68,
    });
  });
  const glowMat = getSharedMat(`alien_drone:${accentHex}:glow`, () =>
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  addContactShadow(root, 0.65);

  const body = makeMesh(
    getSharedGeo('alien_drone:body', () => new THREE.OctahedronGeometry(0.62, 1)),
    shellMat
  );
  body.scale.set(1.15, 0.75, 1.25);
  body.position.set(0, 0.72, 0);
  root.add(body);

  const eye = makeMesh(
    getSharedGeo('alien_drone:eye', () => new THREE.SphereGeometry(0.24, 12, 10)),
    glowMat
  );
  eye.position.set(0, 0.76, 0.56);
  root.add(eye);

  const spikeGeo = getSharedGeo('alien_drone:spike', () => new THREE.ConeGeometry(0.12, 0.72, 6));
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = makeMesh(spikeGeo, shellMat);
    leg.position.set(Math.cos(angle) * 0.65, 0.42, Math.sin(angle) * 0.65);
    leg.rotation.z = Math.cos(angle) * 0.65;
    leg.rotation.x = -Math.sin(angle) * 0.65;
    root.add(leg);
  }

  return { root, torso: body };
}

/**
 * Builds a menacing bespoke 3D alien swarmer creature (stalker or heavy ravager) with
 * segmented chitin carapace, 4 glowing compound eyes, serrated mandibles, twin scythe foreclaws & 4 legs.
 */
export function buildAlienSwarmRig(variant: 'stalker' | 'ravager' = 'stalker'): ArticulatedRig {
  const root = new THREE.Group();
  const isRavager = variant === 'ravager';
  const chitinHex = isRavager ? '#4c0519' : '#311042';
  const glowHex = isRavager ? '#fb923c' : '#f43f5e';

  const shellMat = getSharedMat(`alien_swarm:${variant}:shell`, () => {
    const tex = createAlienChitinTexture(chitinHex, glowHex);
    return new THREE.MeshStandardMaterial({
      color: tex ? '#ffffff' : chitinHex,
      map: tex ?? undefined,
      roughness: 0.34,
      metalness: 0.52,
    });
  });
  const boneMat = getSharedMat('alien_swarm:bone', () =>
    new THREE.MeshStandardMaterial({
      color: '#1e1b4b',
      roughness: 0.45,
      metalness: 0.6,
    })
  );
  const eyeGlowMat = getSharedMat(`alien_swarm:${variant}:eye_glow`, () =>
    new THREE.MeshBasicMaterial({ color: glowHex })
  );

  addContactShadow(root, isRavager ? 0.92 : 0.75);

  const torso = new THREE.Group();
  torso.position.set(0, 0.78, 0);
  root.add(torso);

  // Hunched armored thorax + abdomen
  const thorax = makeMesh(
    getSharedGeo('alien_swarm:thorax', () => new THREE.CapsuleGeometry(0.36, 0.46, 6, 12)),
    shellMat
  );
  thorax.rotation.x = Math.PI * 0.38;
  thorax.scale.set(1.1, 1.0, 0.9);
  const abdomen = makeMesh(
    getSharedGeo('alien_swarm:abdomen', () => new THREE.SphereGeometry(0.34, 12, 10)),
    boneMat
  );
  abdomen.scale.set(0.92, 0.85, 1.35);
  abdomen.position.set(0, 0.06, -0.52);
  torso.add(thorax, abdomen);

  // 3 Dorsal glowing bioluminescent spines
  for (let s = 0; s < 3; s++) {
    const spineGeo = getSharedGeo(
      `alien_swarm:spine_${s}`,
      () => new THREE.ConeGeometry(0.08, 0.42 - s * 0.06, 5)
    );
    const spine = makeMesh(spineGeo, eyeGlowMat);
    spine.rotation.x = -0.35;
    spine.position.set(0, 0.34 - s * 0.05, 0.1 - s * 0.28);
    torso.add(spine);
  }

  // Sculpted predator head with 4 compound eyes + serrated mandibles
  const head = new THREE.Group();
  head.position.set(0, 0.16, 0.48);
  const skull = makeMesh(
    getSharedGeo('alien_swarm:skull', () => new THREE.ConeGeometry(0.28, 0.52, 7)),
    shellMat
  );
  skull.rotation.x = Math.PI * 0.52;
  head.add(skull);

  const bigEyeGeo = getSharedGeo('alien_swarm:big_eye', () => new THREE.SphereGeometry(0.055, 8, 8));
  const smallEyeGeo = getSharedGeo('alien_swarm:small_eye', () => new THREE.SphereGeometry(0.036, 6, 6));
  const mandibleGeo = getSharedGeo('alien_swarm:mandible', () => new THREE.ConeGeometry(0.05, 0.34, 5));

  for (const side of [-1, 1] as const) {
    const bigEye = makeMesh(bigEyeGeo, eyeGlowMat);
    bigEye.position.set(side * 0.13, 0.05, 0.12);
    const smallEye = makeMesh(smallEyeGeo, eyeGlowMat);
    smallEye.position.set(side * 0.08, 0.09, 0.2);
    const mandible = makeMesh(mandibleGeo, boneMat);
    mandible.rotation.set(Math.PI * 0.55, 0, side * 0.35);
    mandible.position.set(side * 0.12, -0.06, 0.24);
    head.add(bigEye, smallEye, mandible);
  }
  torso.add(head);

  // Scythe foreclaws (leftArm / rightArm)
  const clawUpperGeo = getSharedGeo('alien_swarm:claw_upper', () => new THREE.CapsuleGeometry(0.09, 0.32, 5, 8));
  const clawBladeGeo = getSharedGeo('alien_swarm:claw_blade', () => new THREE.ConeGeometry(0.08, 0.58, 4));
  const buildClaw = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.4, 0.04, 0.25);
    const upper = makeMesh(clawUpperGeo, boneMat);
    upper.rotation.x = 0.55;
    upper.position.set(0, -0.14, 0.16);
    const blade = makeMesh(clawBladeGeo, eyeGlowMat);
    blade.rotation.x = Math.PI * 0.62;
    blade.position.set(side * 0.04, -0.32, 0.42);
    arm.add(upper, blade);
    return arm;
  };
  const leftArm = buildClaw(-1);
  const rightArm = buildClaw(1);
  torso.add(leftArm, rightArm);

  // Splayed insectoid leg pairs (leftLeg / rightLeg)
  const femurGeo = getSharedGeo('alien_swarm:femur', () => new THREE.CapsuleGeometry(0.065, 0.42, 4, 8));
  const tibiaGeo = getSharedGeo('alien_swarm:tibia', () => new THREE.ConeGeometry(0.055, 0.52, 5));
  const buildLegPair = (side: -1 | 1): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.34, 0.58, 0);
    for (const zOff of [-0.22, 0.18]) {
      const femur = makeMesh(femurGeo, boneMat);
      femur.position.set(side * 0.2, -0.18, zOff);
      femur.rotation.z = side * -0.58;
      const tibia = makeMesh(tibiaGeo, shellMat);
      tibia.rotation.z = Math.PI + side * 0.18;
      tibia.position.set(side * 0.38, -0.42, zOff);
      legGroup.add(femur, tibia);
    }
    return legGroup;
  };
  const leftLeg = buildLegPair(-1);
  const rightLeg = buildLegPair(1);
  root.add(leftLeg, rightLeg);

  if (isRavager) {
    root.scale.setScalar(1.22);
  }

  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * Builds a nocturnal Exo-Miner armored Acid Beetle with glowing dorsal venom sac,
 * articulated mandibles, compound eyes & 6 scuttling legs.
 */
export function buildSpaceBugRig(): ArticulatedRig {
  const root = new THREE.Group();

  const shellMat = getSharedMat('space_bug:shell', () => {
    const tex = createAlienChitinTexture('#27272a', '#84cc16');
    return new THREE.MeshStandardMaterial({
      color: tex ? '#ffffff' : '#27272a',
      map: tex ?? undefined,
      roughness: 0.3,
      metalness: 0.55,
    });
  });
  const acidGlowMat = getSharedMat('space_bug:acid_glow', () =>
    new THREE.MeshStandardMaterial({
      color: '#a3e635',
      emissive: '#65a30d',
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );
  const eyeMat = getSharedMat('space_bug:eye', () => new THREE.MeshBasicMaterial({ color: '#fb7185' }));

  addContactShadow(root, 0.68);

  const torso = new THREE.Group();
  torso.position.set(0, 0.52, 0);
  root.add(torso);

  const carapace = makeMesh(
    getSharedGeo('space_bug:carapace', () => new THREE.SphereGeometry(0.46, 14, 12)),
    shellMat
  );
  carapace.scale.set(1.08, 0.62, 1.36);
  const venomSac = makeMesh(
    getSharedGeo('space_bug:venom_sac', () => new THREE.SphereGeometry(0.28, 12, 10)),
    acidGlowMat
  );
  venomSac.scale.set(0.95, 0.68, 1.1);
  venomSac.position.set(0, 0.16, -0.22);
  torso.add(carapace, venomSac);

  const head = new THREE.Group();
  head.position.set(0, -0.02, 0.54);
  const headPlate = makeMesh(
    getSharedGeo('space_bug:head_plate', () => new THREE.BoxGeometry(0.42, 0.24, 0.34)),
    shellMat
  );
  head.add(headPlate);
  const eyeGeo = getSharedGeo('space_bug:eye', () => new THREE.SphereGeometry(0.058, 8, 8));
  const pincerGeo = getSharedGeo('space_bug:pincer', () => new THREE.ConeGeometry(0.055, 0.32, 5));
  for (const side of [-1, 1] as const) {
    const eye = makeMesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.16, 0.06, 0.12);
    const pincer = makeMesh(pincerGeo, acidGlowMat);
    pincer.rotation.set(Math.PI * 0.5, 0, side * 0.28);
    pincer.position.set(side * 0.14, -0.04, 0.26);
    head.add(eye, pincer);
  }
  torso.add(head);

  const legGeo = getSharedGeo('space_bug:leg', () => new THREE.ConeGeometry(0.06, 0.52, 5));
  const buildTripod = (side: -1 | 1): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(side * 0.42, 0.42, 0);
    for (const zOff of [-0.32, 0, 0.32]) {
      const leg = makeMesh(legGeo, shellMat);
      leg.position.set(side * 0.24, -0.22, zOff);
      leg.rotation.z = Math.PI + side * 0.45;
      grp.add(leg);
    }
    return grp;
  };
  const leftLeg = buildTripod(-1);
  const rightLeg = buildTripod(1);
  root.add(leftLeg, rightLeg);

  return { root, torso, head, leftLeg, rightLeg };
}

/**
 * Builds a Zero-G bioluminescent Void Parasite with pulsing core, armored fang ring & 4 tendrils.
 */
export function buildZeroGParasiteRig(): ArticulatedRig {
  const root = new THREE.Group();

  const bodyMat = getSharedMat('zerog_parasite:body', () => {
    const tex = createAlienChitinTexture('#3b0764', '#f43f5e');
    return new THREE.MeshStandardMaterial({
      color: tex ? '#ffffff' : '#3b0764',
      map: tex ?? undefined,
      roughness: 0.28,
      metalness: 0.65,
    });
  });
  const glowMat = getSharedMat('zerog_parasite:glow', () =>
    new THREE.MeshBasicMaterial({ color: '#fb7185' })
  );
  const eyeMat = getSharedMat('zerog_parasite:eye', () =>
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );

  const torso = new THREE.Group();
  root.add(torso);

  const crown = makeMesh(
    getSharedGeo('zerog_parasite:crown', () => new THREE.IcosahedronGeometry(0.54, 1)),
    bodyMat
  );
  crown.scale.set(1.1, 0.85, 1.25);
  const core = makeMesh(
    getSharedGeo('zerog_parasite:core', () => new THREE.SphereGeometry(0.32, 12, 10)),
    glowMat
  );
  core.position.set(0, 0.04, 0.15);
  torso.add(crown, core);

  const head = new THREE.Group();
  head.position.set(0, 0.1, 0.45);
  const eyeGeo = getSharedGeo('zerog_parasite:eye', () => new THREE.SphereGeometry(0.075, 8, 8));
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.55;
    const eye = makeMesh(eyeGeo, eyeMat);
    eye.position.set(Math.sin(a) * 0.22, Math.cos(a) * 0.12, 0.14);
    head.add(eye);
  }
  torso.add(head);

  const tendrilSegGeo = getSharedGeo('zerog_parasite:tendril_seg', () => new THREE.ConeGeometry(0.11, 0.85, 6));
  const tendrilTipGeo = getSharedGeo('zerog_parasite:tendril_tip', () => new THREE.SphereGeometry(0.08, 6, 6));
  const makeTendril = (x: number, y: number): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(x, y, -0.2);
    const seg1 = makeMesh(tendrilSegGeo, bodyMat);
    seg1.rotation.x = -Math.PI * 0.5;
    seg1.position.set(0, 0, -0.4);
    const tip = makeMesh(tendrilTipGeo, glowMat);
    tip.position.set(0, 0, -0.82);
    grp.add(seg1, tip);
    return grp;
  };

  const leftArm = makeTendril(-0.42, 0.24);
  const rightArm = makeTendril(0.42, 0.24);
  const leftLeg = makeTendril(-0.36, -0.28);
  const rightLeg = makeTendril(0.36, -0.28);
  torso.add(leftArm, rightArm, leftLeg, rightLeg);

  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * Animates articulated alien monsters (scuttling legs, slashing foreclaws, pulsing core & hit-recoil flash).
 */
export function animateAlienMonster(
  rig: ArticulatedRig,
  timeSec: number,
  speedNorm: number,
  hitFlash = 0,
  baseScale = 1.0
): void {
  const s = Math.min(1.2, Math.max(0.2, speedNorm));
  const scuttle = Math.sin(timeSec * 16) * 0.36 * s;
  if (rig.leftLeg) rig.leftLeg.rotation.x = scuttle;
  if (rig.rightLeg) rig.rightLeg.rotation.x = -scuttle;
  if (rig.leftArm) {
    rig.leftArm.rotation.x = -0.35 + Math.sin(timeSec * 9.5) * 0.42;
    rig.leftArm.rotation.z = Math.cos(timeSec * 8) * 0.18;
  }
  if (rig.rightArm) {
    rig.rightArm.rotation.x = -0.35 - Math.sin(timeSec * 9.5) * 0.42;
    rig.rightArm.rotation.z = -Math.cos(timeSec * 8) * 0.18;
  }
  if (rig.torso) {
    rig.torso.rotation.y = Math.sin(timeSec * 6.5) * 0.12;
  }
  if (rig.head) {
    rig.head.rotation.z = Math.sin(timeSec * 7.5) * 0.14;
  }
  const recoil = baseScale * (1 + Math.max(0, hitFlash) * 0.18);
  rig.root.scale.setScalar(recoil);
}

/**
 * Builds a towering, menacing Overlord Titan Boss War-Mech with horned crown,
 * twin 6-tube missile pods, molten chest reactor, heavy siege cannons & clawed feet.
 */
export function buildBossTitanRig(): ArticulatedRig {
  const root = new THREE.Group();
  const hullTex = createArmorMetalTexture('#7f1d1d', '#fb923c');

  const armorMat = new THREE.MeshStandardMaterial({
    color: hullTex ? '#ffffff' : '#991b1b',
    map: hullTex ?? undefined,
    roughness: 0.3,
    metalness: 0.72,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.44,
    metalness: 0.68,
  });
  const moltenMat = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    emissive: '#ef4444',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    toneMapped: false,
  });

  addContactShadow(root, 2.35);

  const torso = new THREE.Group();
  torso.position.set(0, 3.85, 0);
  root.add(torso);

  const mainHull = makeMesh(new THREE.BoxGeometry(2.85, 2.25, 1.95), armorMat);
  const chestCage = makeMesh(new THREE.TorusGeometry(0.55, 0.11, 8, 18), darkMetalMat);
  chestCage.position.set(0, 0.05, 1.02);
  const chestCore = makeMesh(new THREE.IcosahedronGeometry(0.45, 0), moltenMat);
  chestCore.position.set(0, 0.05, 1.0);
  torso.add(mainHull, chestCage, chestCore);

  // Horned War Crown Head
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.2);
  const helm = makeMesh(new THREE.CylinderGeometry(0.55, 0.75, 0.78, 8), darkMetalMat);
  const visor = makeMesh(new THREE.BoxGeometry(0.95, 0.22, 0.35), moltenMat);
  visor.position.set(0, 0.05, 0.46);
  head.add(helm, visor);
  for (const side of [-1, 1] as const) {
    const horn = makeMesh(new THREE.ConeGeometry(0.16, 0.95, 6), moltenMat);
    horn.position.set(side * 0.62, 0.48, 0.1);
    horn.rotation.z = side * -0.55;
    head.add(horn);
  }
  torso.add(head);

  // Giant Spiked Shoulder Missile Pods
  for (const side of [-1, 1] as const) {
    const pod = makeMesh(new THREE.BoxGeometry(1.15, 1.05, 1.65), darkMetalMat);
    pod.position.set(side * 1.95, 0.85, -0.05);
    torso.add(pod);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const tube = makeMesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 8), moltenMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(side * 1.95 + (col - 0.5) * 0.38, 0.85 + (row - 0.5) * 0.36, 0.82);
        torso.add(tube);
      }
    }
  }

  // Twin Siege Cannon Arms
  const buildSiegeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 2.15, 0.05, 0.15);
    const upper = makeMesh(new THREE.BoxGeometry(0.68, 1.35, 0.72), darkMetalMat);
    upper.position.set(0, -0.55, 0);
    const cannon = makeMesh(new THREE.BoxGeometry(0.75, 0.72, 2.4), armorMat);
    cannon.position.set(0, -1.15, 0.95);
    const muzzle = makeMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.9, 10), moltenMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, -1.15, 2.25);
    arm.add(upper, cannon, muzzle);
    return arm;
  };
  const leftArm = buildSiegeArm(-1);
  const rightArm = buildSiegeArm(1);
  torso.add(leftArm, rightArm);

  // Heavy Titan Legs
  const buildTitanLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.88, 2.25, 0);
    const pillar = makeMesh(new THREE.BoxGeometry(0.84, 2.15, 0.92), armorMat);
    pillar.position.set(0, -1.05, 0);
    const knee = makeMesh(new THREE.BoxGeometry(0.95, 0.52, 0.38), moltenMat);
    knee.position.set(0, -0.95, 0.48);
    const clawFoot = makeMesh(new THREE.BoxGeometry(1.08, 0.45, 1.48), darkMetalMat);
    clawFoot.position.set(0, -2.02, 0.22);
    leg.add(pillar, knee, clawFoot);
    return leg;
  };
  const leftLeg = buildTitanLeg(-1);
  const rightLeg = buildTitanLeg(1);
  root.add(leftLeg, rightLeg);

  return { root, head, torso, leftArm, rightArm, leftLeg, rightLeg };
}

export type DefenseTowerType = 'pulse' | 'mortar' | 'tesla' | 'railgun';

export interface DefenseTowerRig {
  root: THREE.Group;
  turretHead: THREE.Group;
  muzzleOffset: THREE.Vector3;
  upgradeRings: THREE.Mesh[];
  setLevel: (level: number) => void;
  setEvolution: (branch: string | null) => void;
}

const TOWER_PALETTES: Record<DefenseTowerType, { hull: string; accent: string }> = {
  pulse: { hull: '#0f172a', accent: '#22d3ee' },
  mortar: { hull: '#292524', accent: '#fb923c' },
  tesla: { hull: '#1e1b4b', accent: '#a855f7' },
  railgun: { hull: '#0f172a', accent: '#f43f5e' },
};

const EVOLUTION_ACCENTS: Record<string, string> = {
  gatling: '#38bdf8',
  prism: '#f0abfc',
  singularity: '#818cf8',
  napalm: '#fb7185',
  stormlord: '#c084fc',
  arc_overload: '#fde047',
  hypervelocity: '#22d3ee',
  orbital_lance: '#fbbf24',
};

/**
 * Builds an articulated 3D PBR Defense Tower turret rig for Cosmic Bastion Defense 3D.
 * Zero dynamic lights, NOOP_RAYCAST, cleanly disposable via `disposeObjectTree`.
 */
export function buildDefenseTowerRig(type: DefenseTowerType, level = 1): DefenseTowerRig {
  const pal = TOWER_PALETTES[type];
  const root = new THREE.Group();

  const hullMat = getSharedMat(`tower:${type}:hull`, () => {
    const hullTex = createArmorMetalTexture('#334155', pal.accent);
    return new THREE.MeshStandardMaterial({
      color: hullTex ? '#ffffff' : pal.hull,
      map: hullTex ?? undefined,
      roughness: 0.34,
      metalness: 0.72,
    });
  });
  const frameMat = getSharedMat('tower:frame', () =>
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  // Glow & evolution materials are mutated per-tower instance (setLevel / setEvolution)
  const glowMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    emissive: pal.accent,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.3,
    toneMapped: false,
  });
  const evoMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    emissive: pal.accent,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.35,
    toneMapped: false,
  });

  addContactShadow(root, 1.35);

  // Armored octagonal base & rotating pylon column
  const pedestal = makeMesh(
    getSharedGeo('tower:pedestal', () => new THREE.CylinderGeometry(0.95, 1.18, 0.55, 8)),
    frameMat
  );
  pedestal.position.set(0, 0.275, 0);
  const column = makeMesh(
    getSharedGeo('tower:column', () => new THREE.CylinderGeometry(0.46, 0.62, 1.15, 10)),
    hullMat
  );
  column.position.set(0, 0.95, 0);
  root.add(pedestal, column);

  const turretHead = new THREE.Group();
  turretHead.position.set(0, 1.68, 0);
  root.add(turretHead);

  let muzzleOffset = new THREE.Vector3(0, 1.82, 1.35);

  if (type === 'pulse') {
    const housing = makeMesh(
      getSharedGeo('tower:pulse:housing', () => new THREE.BoxGeometry(1.05, 0.68, 1.25)),
      hullMat
    );
    const sensor = makeMesh(
      getSharedGeo('tower:pulse:sensor', () => new THREE.SphereGeometry(0.24, 12, 10)),
      glowMat
    );
    sensor.position.set(0, 0.36, 0.12);
    const barrelGeo = getSharedGeo('tower:pulse:barrel', () => new THREE.CylinderGeometry(0.085, 0.105, 1.25, 10));
    const tipGeo = getSharedGeo('tower:pulse:tip', () => new THREE.CylinderGeometry(0.095, 0.095, 0.2, 8));
    for (const sx of [-0.26, 0.26]) {
      const barrel = makeMesh(barrelGeo, frameMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(sx, 0.02, 0.85);
      const tip = makeMesh(tipGeo, glowMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(sx, 0.02, 1.5);
      turretHead.add(barrel, tip);
    }
    turretHead.add(housing, sensor);
    muzzleOffset = new THREE.Vector3(0, 1.72, 1.55);
  } else if (type === 'mortar') {
    const drum = makeMesh(
      getSharedGeo('tower:mortar:drum', () => new THREE.CylinderGeometry(0.68, 0.78, 0.72, 12)),
      hullMat
    );
    const barrel = makeMesh(
      getSharedGeo('tower:mortar:barrel', () => new THREE.CylinderGeometry(0.28, 0.36, 1.35, 12)),
      frameMat
    );
    barrel.rotation.x = Math.PI * 0.26;
    barrel.position.set(0, 0.56, 0.35);
    const collar = makeMesh(
      getSharedGeo('tower:mortar:collar', () => new THREE.TorusGeometry(0.3, 0.06, 8, 16)),
      glowMat
    );
    collar.rotation.x = Math.PI * 0.76;
    collar.position.set(0, 1.05, 0.66);
    turretHead.add(drum, barrel, collar);
    muzzleOffset = new THREE.Vector3(0, 2.75, 0.7);
  } else if (type === 'tesla') {
    const coreBase = makeMesh(
      getSharedGeo('tower:tesla:base', () => new THREE.CylinderGeometry(0.55, 0.72, 0.45, 12)),
      frameMat
    );
    const spire = makeMesh(
      getSharedGeo('tower:tesla:spire', () => new THREE.CylinderGeometry(0.14, 0.28, 1.45, 10)),
      hullMat
    );
    spire.position.set(0, 0.78, 0);
    const orb = makeMesh(
      getSharedGeo('tower:tesla:orb', () => new THREE.IcosahedronGeometry(0.36, 1)),
      glowMat
    );
    orb.position.set(0, 1.62, 0);
    turretHead.add(coreBase, spire, orb);
    for (let i = 0; i < 3; i++) {
      const coil = makeMesh(
        getSharedGeo(`tower:tesla:coil_${i}`, () => new THREE.TorusGeometry(0.38 - i * 0.06, 0.045, 6, 18)),
        glowMat
      );
      coil.rotation.x = Math.PI / 2;
      coil.position.set(0, 0.45 + i * 0.4, 0);
      turretHead.add(coil);
    }
    muzzleOffset = new THREE.Vector3(0, 3.25, 0);
  } else {
    // Piercing Sniper Railgun
    const chassis = makeMesh(
      getSharedGeo('tower:railgun:chassis', () => new THREE.BoxGeometry(0.95, 0.62, 1.65)),
      hullMat
    );
    const railGeo = getSharedGeo('tower:railgun:rail', () => new THREE.BoxGeometry(0.18, 0.14, 2.15));
    const topRail = makeMesh(railGeo, frameMat);
    topRail.position.set(0, 0.18, 0.78);
    const botRail = makeMesh(railGeo, frameMat);
    botRail.position.set(0, -0.1, 0.78);
    const coreBeam = makeMesh(
      getSharedGeo('tower:railgun:beam', () => new THREE.BoxGeometry(0.1, 0.1, 2.05)),
      glowMat
    );
    coreBeam.position.set(0, 0.04, 0.78);
    turretHead.add(chassis, topRail, botRail, coreBeam);
    muzzleOffset = new THREE.Vector3(0, 1.72, 1.85);
  }

  // Evolution Halo & Turret Crown / Barrel Accents (shown when evolved at LV.5+)
  const evoHaloGroup = new THREE.Group();
  evoHaloGroup.visible = false;
  const evoRing = makeMesh(
    getSharedGeo('tower:evo_ring', () => new THREE.TorusGeometry(1.06, 0.055, 8, 28)),
    evoMat,
    false,
    false
  );
  evoRing.rotation.x = Math.PI / 2;
  evoRing.position.set(0, 1.48, 0);
  evoHaloGroup.add(evoRing);
  const evoNodeGeo = getSharedGeo('tower:evo_node', () => new THREE.OctahedronGeometry(0.14, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const node = makeMesh(evoNodeGeo, evoMat, false, false);
    node.position.set(Math.cos(a) * 1.06, 1.54, Math.sin(a) * 1.06);
    evoHaloGroup.add(node);
  }
  root.add(evoHaloGroup);

  const evoTurretGroup = new THREE.Group();
  evoTurretGroup.visible = false;
  const crown = makeMesh(
    getSharedGeo('tower:evo_crown', () => new THREE.TorusGeometry(0.46, 0.05, 8, 20)),
    evoMat,
    false,
    false
  );
  crown.rotation.x = Math.PI / 2;
  crown.position.set(0, type === 'tesla' ? 1.98 : 0.76, 0);
  evoTurretGroup.add(crown);
  const finGeo = getSharedGeo('tower:evo_fin', () => new THREE.BoxGeometry(0.12, 0.34, 0.95));
  const barrelAccentGeo = getSharedGeo(
    'tower:evo_barrel_accent',
    () => new THREE.CylinderGeometry(0.055, 0.055, 0.95, 8)
  );
  for (const sx of [-0.66, 0.66]) {
    const fin = makeMesh(finGeo, evoMat, false, false);
    fin.position.set(sx, 0.16, 0.25);
    fin.rotation.z = sx > 0 ? -0.28 : 0.28;
    const barrelAccent = makeMesh(barrelAccentGeo, evoMat, false, false);
    barrelAccent.rotation.x = Math.PI / 2;
    barrelAccent.position.set(sx * 0.72, 0.08, 1.02);
    evoTurretGroup.add(fin, barrelAccent);
  }
  turretHead.add(evoTurretGroup);

  // Upgrade level energy rings stacked along column
  const upgradeRings: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const ring = makeMesh(
      getSharedGeo(`tower:upgrade_ring_${i}`, () => new THREE.TorusGeometry(0.68 + i * 0.03, 0.036, 6, 20)),
      glowMat,
      false,
      false
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.56 + i * 0.16, 0);
    ring.visible = i < level;
    root.add(ring);
    upgradeRings.push(ring);
  }

  const setLevel = (nextLv: number) => {
    const lv = Math.max(1, nextLv);
    for (let i = 0; i < upgradeRings.length; i++) {
      upgradeRings[i].visible = i < Math.min(upgradeRings.length, lv);
      const boost = lv > upgradeRings.length ? 1 + Math.min(0.45, (lv - upgradeRings.length) * 0.05) : 1;
      upgradeRings[i].scale.setScalar(boost);
    }
    glowMat.emissiveIntensity = Math.min(3.8, 1.65 + (lv - 1) * 0.25);
  };
  setLevel(level);

  let currentEvolution: string | null = null;
  const setEvolution = (branch: string | null) => {
    if (branch === currentEvolution) return;
    currentEvolution = branch;
    if (!branch) {
      evoHaloGroup.visible = false;
      evoTurretGroup.visible = false;
      return;
    }
    const accent = EVOLUTION_ACCENTS[branch] ?? pal.accent;
    evoMat.color.set(accent);
    evoMat.emissive.set(accent);
    evoHaloGroup.visible = true;
    evoTurretGroup.visible = true;
  };

  return { root, turretHead, muzzleOffset, upgradeRings, setLevel, setEvolution };
}

/**
 * Builds a hovering tactical AI Ally Drone rig (`striker` cyan pulse drone or `medic` emerald repair drone).
 * Zero dynamic lights, NOOP_RAYCAST, cleanly disposable via `disposeObjectTree`.
 */
export function buildAllyDroneRig(role: 'striker' | 'medic'): ArticulatedRig {
  const isStriker = role === 'striker';
  const accentHex = isStriker ? '#22d3ee' : '#10b981';
  const hullHex = isStriker ? '#1e293b' : '#064e3b';

  const root = new THREE.Group();

  const hullMat = getSharedMat(`ally_drone:${role}:hull`, () => {
    const hullTex = createArmorMetalTexture(hullHex, accentHex);
    return new THREE.MeshStandardMaterial({
      color: hullTex ? '#ffffff' : hullHex,
      map: hullTex ?? undefined,
      roughness: 0.3,
      metalness: 0.72,
    });
  });
  const frameMat = getSharedMat('ally_drone:frame', () =>
    new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  const glowMat = getSharedMat(`ally_drone:${role}:glow`, () =>
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 2.1,
      roughness: 0.18,
      metalness: 0.3,
      toneMapped: false,
    })
  );

  const torso = new THREE.Group();
  root.add(torso);

  const coreSphere = makeMesh(
    getSharedGeo('ally_drone:core', () => new THREE.SphereGeometry(0.32, 16, 12)),
    hullMat
  );
  coreSphere.scale.set(1.12, 0.78, 1.18);
  const gyroRing = makeMesh(
    getSharedGeo('ally_drone:gyro', () => new THREE.TorusGeometry(0.42, 0.042, 8, 22)),
    glowMat,
    false,
    false
  );
  gyroRing.rotation.x = Math.PI / 2;
  const topSensor = makeMesh(
    getSharedGeo('ally_drone:sensor', () => new THREE.SphereGeometry(0.13, 10, 8)),
    glowMat,
    false,
    false
  );
  topSensor.position.set(0, 0.26, 0.04);
  const thruster = makeMesh(
    getSharedGeo('ally_drone:thruster', () => new THREE.ConeGeometry(0.11, 0.28, 8)),
    glowMat,
    false,
    false
  );
  thruster.rotation.x = -Math.PI / 2;
  thruster.position.set(0, -0.02, -0.44);
  torso.add(coreSphere, gyroRing, topSensor, thruster);

  const bladeGeo = getSharedGeo('ally_drone:blade', () => new THREE.BoxGeometry(0.42, 0.055, 0.34));
  const tipGeo = getSharedGeo('ally_drone:tip', () => new THREE.BoxGeometry(0.08, 0.14, 0.38));
  const buildWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.44, 0.04, -0.04);
    const blade = makeMesh(bladeGeo, hullMat);
    blade.position.set(side * 0.16, 0, 0);
    blade.rotation.z = side * 0.18;
    const tip = makeMesh(tipGeo, glowMat, false, false);
    tip.position.set(side * 0.36, 0.02, 0);
    wing.add(blade, tip);
    return wing;
  };
  const leftArm = buildWing(-1);
  const rightArm = buildWing(1);
  torso.add(leftArm, rightArm);

  const head = new THREE.Group();
  head.position.set(0, -0.02, 0.36);
  if (isStriker) {
    const barrelGeo = getSharedGeo('ally_drone:striker_barrel', () => new THREE.CylinderGeometry(0.048, 0.058, 0.46, 8));
    const barrelTipGeo = getSharedGeo('ally_drone:striker_tip', () => new THREE.CylinderGeometry(0.052, 0.052, 0.12, 8));
    for (const sx of [-0.12, 0.12]) {
      const barrel = makeMesh(barrelGeo, frameMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(sx, 0, 0.16);
      const tip = makeMesh(barrelTipGeo, glowMat, false, false);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(sx, 0, 0.42);
      head.add(barrel, tip);
    }
  } else {
    const emitterRing = makeMesh(
      getSharedGeo('ally_drone:medic_ring', () => new THREE.TorusGeometry(0.16, 0.036, 8, 18)),
      glowMat,
      false,
      false
    );
    emitterRing.position.set(0, 0, 0.12);
    const emitterCrystal = makeMesh(
      getSharedGeo('ally_drone:medic_crystal', () => new THREE.OctahedronGeometry(0.11, 0)),
      glowMat,
      false,
      false
    );
    emitterCrystal.position.set(0, 0, 0.18);
    head.add(emitterRing, emitterCrystal);
  }
  torso.add(head);

  return { root, torso, head, leftArm, rightArm };
}
