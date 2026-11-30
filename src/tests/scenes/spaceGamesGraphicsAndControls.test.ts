import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, fireEvent } from '@testing-library/react';
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';

import * as CharacterModels from '@/scenes/SpaceGames/shared/CharacterModels';
import {
  createAstroSurvivorState,
  stepAstroSurvivor,
} from '@/scenes/SpaceGames/engines/astroSurvivorEngine';
import {
  createMechArenaState,
  stepMechArena,
} from '@/scenes/SpaceGames/engines/mechArenaEngine';
import {
  createExoMinerState,
  stepExoMiner,
} from '@/scenes/SpaceGames/engines/exoMinerEngine';
import {
  createZeroGRescueState,
  stepZeroGRescue,
} from '@/scenes/SpaceGames/engines/zeroGRescueEngine';
import {
  createStarlightSanctuaryState,
  stepStarlightSanctuary,
  triggerSanctuaryStationAction,
} from '@/scenes/SpaceGames/engines/starlightSanctuaryEngine';
import { SRC_ROOT, readSrc } from '@/tests/helpers/repoPaths';

function srcExists(relPath: string): boolean {
  return fs.existsSync(path.join(SRC_ROOT, relPath));
}

describe('Wave 6: Realistic Characters & Monsters, Combat VFX, PBR & Laptop Action Controls (SPEC-UNIV-2026-11-27-004)', () => {
  describe('R1: Laptop DesktopActionBar & fixed control bindings across all 6 games', () => {
    it('R1.a renders DesktopActionBar hold & tap actions, triggers pointer press/release and auto-releases when disabled', async () => {
      const modRel = 'ui/SpaceGames/DesktopActionBar.tsx';
      expect(srcExists(modRel)).toBe(true);
      const modId = '@/ui/SpaceGames/DesktopActionBar';
      const mod = (await import(/* @vite-ignore */ modId)) as {
        DesktopActionBar: React.FC<{
          disabled?: boolean;
          moveHint?: string;
          actions: Array<{
            id: string;
            label: string;
            hotkey: string;
            color?: 'cyan' | 'amber' | 'rose' | 'emerald' | 'violet';
            mode?: 'hold' | 'tap';
            readyRatio?: number;
            badge?: string;
            highlight?: boolean;
            active?: boolean;
            onPressChange?: (pressed: boolean) => void;
            onTap?: () => void;
          }>;
        }>;
      };

      const onHold = vi.fn();
      const onTap = vi.fn();
      const { getByTestId, rerender, unmount } = render(
        React.createElement(mod.DesktopActionBar, {
          moveHint: 'WASD / Arrows',
          disabled: false,
          actions: [
            {
              id: 'plasma',
              label: 'Plasma',
              hotkey: 'J',
              color: 'cyan',
              mode: 'hold',
              onPressChange: onHold,
            },
            {
              id: 'meditate',
              label: 'Meditate',
              hotkey: 'T',
              color: 'emerald',
              mode: 'tap',
              onTap,
            },
          ],
        })
      );

      const holdBtn = getByTestId('desktop-action-plasma');
      const tapBtn = getByTestId('desktop-action-meditate');
      expect(holdBtn.textContent).toContain('J');
      expect(tapBtn.textContent).toContain('T');

      fireEvent.pointerDown(holdBtn, { pointerId: 1 });
      expect(onHold).toHaveBeenLastCalledWith(true);

      // Flipping disabled=true while held must auto-release held actions safely
      rerender(
        React.createElement(mod.DesktopActionBar, {
          moveHint: 'WASD / Arrows',
          disabled: true,
          actions: [
            {
              id: 'plasma',
              label: 'Plasma',
              hotkey: 'J',
              color: 'cyan',
              mode: 'hold',
              onPressChange: onHold,
            },
            {
              id: 'meditate',
              label: 'Meditate',
              hotkey: 'T',
              color: 'emerald',
              mode: 'tap',
              onTap,
            },
          ],
        })
      );
      expect(onHold).toHaveBeenLastCalledWith(false);

      rerender(
        React.createElement(mod.DesktopActionBar, {
          moveHint: 'WASD / Arrows',
          disabled: false,
          actions: [
            {
              id: 'plasma',
              label: 'Plasma',
              hotkey: 'J',
              color: 'cyan',
              mode: 'hold',
              onPressChange: onHold,
            },
            {
              id: 'meditate',
              label: 'Meditate',
              hotkey: 'T',
              color: 'emerald',
              mode: 'tap',
              onTap,
            },
          ],
        })
      );
      fireEvent.pointerDown(holdBtn, { pointerId: 2 });
      fireEvent.pointerUp(holdBtn, { pointerId: 2 });
      expect(onHold).toHaveBeenLastCalledWith(false);

      fireEvent.click(tapBtn);
      expect(onTap).toHaveBeenCalledTimes(1);
      unmount();
    });

    it('R1.b (neg) mounts DesktopActionBar in all 6 game HUDs, fixes Sanctuary mobile onMove, and disables right-click menu in MechArena', () => {
      const hudFiles = [
        'ui/SpaceGames/AstroSurvivorHUD.tsx',
        'ui/SpaceGames/MechArenaHUD.tsx',
        'ui/SpaceGames/ExoMinerHUD.tsx',
        'ui/SpaceGames/JetpackOdysseyHUD.tsx',
        'ui/SpaceGames/ZeroGRescueHUD.tsx',
        'ui/SpaceGames/StarlightSanctuaryHUD.tsx',
      ];
      for (const file of hudFiles) {
        const src = readSrc(file);
        expect(src, `${file} must render DesktopActionBar for laptop controls`).toContain('DesktopActionBar');
      }

      const sanctuaryHud = readSrc('ui/SpaceGames/StarlightSanctuaryHUD.tsx');
      expect(sanctuaryHud).toContain('starlightSanctuaryChannel.touchMove.x');
      expect(sanctuaryHud).not.toMatch(/onMove=\{\(v\)\s*=>\s*window\.dispatchEvent/);

      const mechScene = readSrc('scenes/SpaceGames/MechArenaScene.tsx');
      expect(mechScene).toContain('contextmenu');

      const st = createStarlightSanctuaryState();
      const startZ = st.playerZ;
      stepStarlightSanctuary(st, { moveX: 0, moveY: -1, interactPressed: false }, 0.05, 0);
      expect(st.playerZ).toBeLessThan(startZ);

      const sanctuaryScene = readSrc('scenes/SpaceGames/StarlightSanctuaryScene.tsx');
      expect(sanctuaryScene).toMatch(/isKeyPressed\('w'\)[\s\S]{0,60}moveY\s*-=\s*1/);
      expect(sanctuaryScene).toMatch(/isKeyPressed\('s'\)[\s\S]{0,60}moveY\s*\+=\s*1/);

      const bowOutcome = triggerSanctuaryStationAction(st, 'bow_salute');
      expect(bowOutcome.ok).toBe(true);
      expect(st.playerPose).toBe('bow');
    });
  });

  describe('R2: Procedural PBR Textures, Upgraded Realistic Rigs & Articulated 3D Monsters', () => {
    it('R2.a creates offline PBR CanvasTextures safely without throwing in jsdom', async () => {
      const modRel = 'scenes/SpaceGames/shared/ProceduralPbrTextures.ts';
      expect(srcExists(modRel)).toBe(true);
      const modId = '@/scenes/SpaceGames/shared/ProceduralPbrTextures';
      const mod = (await import(/* @vite-ignore */ modId)) as {
        createArmorMetalTexture: (base: string, accent: string) => THREE.CanvasTexture | null;
        createFabricWeaveTexture: (base: string, trim: string) => THREE.CanvasTexture | null;
        createTempleStoneCourtyardTexture: () => THREE.CanvasTexture | null;
        createAlienChitinTexture: (base: string, vein: string) => THREE.CanvasTexture | null;
        createWaterRippleTexture: () => THREE.CanvasTexture | null;
        createHazardMetalFloorTexture: (base: string, stripe: string) => THREE.CanvasTexture | null;
      };

      const results = [
        mod.createArmorMetalTexture('#2563eb', '#38bdf8'),
        mod.createFabricWeaveTexture('#475569', '#f59e0b'),
        mod.createTempleStoneCourtyardTexture(),
        mod.createAlienChitinTexture('#4c1d95', '#f43f5e'),
        mod.createWaterRippleTexture(),
        mod.createHazardMetalFloorTexture('#1e293b', '#38bdf8'),
      ];
      for (const tex of results) {
        if (tex !== null) {
          expect(tex.userData.localOwned).toBe(true);
          tex.dispose();
        }
      }
    });

    it('R2.b builds multi-part alien monster rigs and upgraded character rigs with >8 meshes, 0 dynamic lights & clean disposal', () => {
      const mod = CharacterModels as unknown as Record<string, unknown>;
      expect(typeof mod.buildAlienSwarmRig).toBe('function');
      expect(typeof mod.buildSpaceBugRig).toBe('function');
      expect(typeof mod.buildZeroGParasiteRig).toBe('function');
      expect(typeof mod.animateAlienMonster).toBe('function');

      const buildSwarm = mod.buildAlienSwarmRig as (v?: 'stalker' | 'ravager') => CharacterModels.ArticulatedRig;
      const buildBug = mod.buildSpaceBugRig as () => CharacterModels.ArticulatedRig;
      const buildParasite = mod.buildZeroGParasiteRig as () => CharacterModels.ArticulatedRig;
      const animateMonster = mod.animateAlienMonster as (
        rig: CharacterModels.ArticulatedRig,
        t: number,
        speed: number,
        hitFlash?: number,
        baseScale?: number
      ) => void;

      const rigs = [
        CharacterModels.buildRealisticHumanRig({ outfit: 'astral_robe', hair: 'long_flowing', hasIncense: true }),
        CharacterModels.buildAstronautRig('#38bdf8'),
        CharacterModels.buildSpaceMechRig('cobalt'),
        CharacterModels.buildBossTitanRig(),
        buildSwarm('stalker'),
        buildSwarm('ravager'),
        buildBug(),
        buildParasite(),
      ];

      for (const rig of rigs) {
        let meshCount = 0;
        let hasDynamicLight = false;
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount++;
            expect(obj.raycast).toBe(CharacterModels.NOOP_RAYCAST);
          }
          if (obj instanceof THREE.PointLight || obj instanceof THREE.SpotLight) {
            hasDynamicLight = true;
          }
        });
        expect(meshCount).toBeGreaterThanOrEqual(8);
        expect(hasDynamicLight).toBe(false);
      }

      const swarmer = rigs[4];
      animateMonster(swarmer, 2.5, 0.9, 0.8, 1.1);
      expect(Number.isFinite(swarmer.root.scale.x)).toBe(true);
      expect(swarmer.root.scale.x).toBeGreaterThan(1.1);

      for (const rig of rigs) {
        CharacterModels.disposeObjectTree(rig.root);
      }
    });
  });

  describe('R3: Pooled CombatVfxSystem & engine hit/kill telemetry', () => {
    it('R3.a spawns and decays CombatVfx particles cleanly with 0 lights, frustumCulled=false & NOOP_RAYCAST', async () => {
      const modRel = 'scenes/SpaceGames/shared/CombatVfx.ts';
      expect(srcExists(modRel)).toBe(true);
      const modId = '@/scenes/SpaceGames/shared/CombatVfx';
      const mod = (await import(/* @vite-ignore */ modId)) as {
        CombatVfxSystem: new () => {
          group: THREE.Group;
          shakeIntensity: number;
          spawnMuzzleFlash: (x: number, y: number, z: number, colorHex?: string, scale?: number) => void;
          spawnHitImpact: (x: number, y: number, z: number, colorHex?: string, heavy?: boolean) => void;
          spawnExplosion: (x: number, y: number, z: number, primaryHex?: string, isBoss?: boolean) => void;
          spawnShockwave: (x: number, y: number, z: number, colorHex?: string, maxRadius?: number, duration?: number) => void;
          spawnContinuousSpark: (x: number, y: number, z: number, colorHex?: string) => void;
          update: (dt: number) => void;
          getActiveCounts: () => { sparks: number; flashes: number; rings: number; slashes: number };
          getShakeOffset: (time: number, out: THREE.Vector3) => THREE.Vector3;
          clear: () => void;
          dispose: () => void;
        };
      };

      const vfx = new mod.CombatVfxSystem();
      let instancedCount = 0;
      let hasDynamicLight = false;
      vfx.group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          instancedCount++;
          expect(obj.frustumCulled).toBe(false);
          expect(obj.raycast).toBe(CharacterModels.NOOP_RAYCAST);
        }
        if (obj instanceof THREE.PointLight || obj instanceof THREE.SpotLight) {
          hasDynamicLight = true;
        }
      });
      expect(instancedCount).toBeGreaterThanOrEqual(4);
      expect(hasDynamicLight).toBe(false);

      vfx.spawnMuzzleFlash(0, 1, 0, '#38bdf8', 1.2);
      vfx.spawnHitImpact(2, 1, -2, '#fbbf24', true);
      vfx.spawnExplosion(4, 1, -4, '#fb923c', true);
      vfx.spawnShockwave(0, 0.1, 0, '#22d3ee', 6, 0.45);
      vfx.spawnContinuousSpark(1, 1, 1, '#34d399');

      const active = vfx.getActiveCounts();
      expect(active.sparks).toBeGreaterThan(10);
      expect(active.flashes).toBeGreaterThanOrEqual(2);
      expect(active.rings).toBeGreaterThanOrEqual(2);
      expect(active.slashes).toBeGreaterThanOrEqual(1);
      expect(vfx.shakeIntensity).toBeGreaterThan(0);

      const shakeVec = new THREE.Vector3();
      vfx.getShakeOffset(1.0, shakeVec);
      expect(Number.isFinite(shakeVec.x)).toBe(true);

      // Advance simulation past all particle lifetimes
      for (let i = 0; i < 60; i++) {
        vfx.update(0.05);
      }
      const decayed = vfx.getActiveCounts();
      expect(decayed.sparks).toBe(0);
      expect(decayed.flashes).toBe(0);
      expect(decayed.rings).toBe(0);
      expect(decayed.slashes).toBe(0);

      vfx.dispose();
    });

    it('R3.b populates hitPoints, killPoints & hitFlash from combat steps cleanly', () => {
      // AstroSurvivor hit & kill
      const sState = createAstroSurvivorState('mars');
      sState.enemies = [
        {
          id: 99,
          x: 0,
          z: -2.0,
          hp: 10,
          maxHp: 30,
          speed: 0,
          radius: 0.9,
          isBoss: false,
          attackTimer: 0,
        },
      ];
      sState.fireCooldown = 0;
      const ev1 = stepAstroSurvivor(sState, 0.04, { moveX: 0, moveZ: 0, dash: false, burst: true }) as unknown as {
        hitPoints?: Array<{ x: number; z: number }>;
        killPoints?: Array<{ x: number; z: number; isBoss: boolean }>;
      };
      expect(Array.isArray(ev1.hitPoints)).toBe(true);
      expect(Array.isArray(ev1.killPoints)).toBe(true);

      // MechArena hit & hitFlash
      const mState = createMechArenaState({ armor: 1, weapon: 1, booster: 1 });
      mState.enemies[0].x = 0;
      mState.enemies[0].z = 5.5;
      mState.plasmaCooldown = 0;
      stepMechArena(mState, 0.02, {
        moveX: 0,
        moveZ: 0,
        firePlasma: true,
        fireRailgun: true,
        boost: false,
        overdrive: false,
      });
      const hitEnemy = mState.enemies.find((e) => (e as { hitFlash?: number }).hitFlash && (e as { hitFlash?: number }).hitFlash! > 0);
      expect(hitEnemy).toBeTruthy();

      // ZeroGRescue killPoints
      const zState = createZeroGRescueState();
      zState.parasites = [{ id: 1, x: 0, y: -2, z: 10, hp: 5, maxHp: 36, targetCoreIndex: 0 }];
      zState.fireCooldown = 0;
      const zEv1 = stepZeroGRescue(zState, 0.04, {
        moveX: 0,
        moveY: 0,
        moveZ: 0,
        fire: true,
        grapple: false,
        repair: false,
      }) as unknown as { hitPoints?: unknown[]; killPoints?: unknown[] };
      expect(Array.isArray(zEv1.hitPoints)).toBe(true);
      expect(Array.isArray(zEv1.killPoints)).toBe(true);

      // ExoMiner events
      const eState = createExoMinerState({ o2: 1, laser: 1, jetpack: 1, turrets: 1 });
      eState.bugs = [{ id: 50, x: 5.5, z: -3.5, hp: 5, maxHp: 32, speed: 0 }];
      eState.turretFireTimer = 0;
      const eEv = stepExoMiner(eState, 0.03, { moveX: 0, moveZ: 0, mine: false, boost: false }) as unknown as {
        turretHitPoints?: unknown[];
        bugKillPoints?: unknown[];
      };
      expect(Array.isArray(eEv.turretHitPoints)).toBe(true);
      expect(Array.isArray(eEv.bugKillPoints)).toBe(true);
    });
  });

  describe('R4: GPU architecture safety across all 6 scenes including StarlightSanctuaryScene', () => {
    it('R4.a (neg) keeps 0 point/spot lights, NOOP_RAYCAST & frustumCulled={false} in all 6 scenes', () => {
      const allSixScenes = [
        'scenes/SpaceGames/AstroSurvivorScene.tsx',
        'scenes/SpaceGames/JetpackOdysseyScene.tsx',
        'scenes/SpaceGames/MechArenaScene.tsx',
        'scenes/SpaceGames/ExoMinerScene.tsx',
        'scenes/SpaceGames/ZeroGRescueScene.tsx',
        'scenes/SpaceGames/StarlightSanctuaryScene.tsx',
      ];
      for (const file of allSixScenes) {
        const src = readSrc(file);
        expect(src, `${file} must not create pointLight`).not.toContain('<pointLight');
        expect(src, `${file} must not create spotLight`).not.toContain('<spotLight');
        expect(src, `${file} must use NOOP_RAYCAST`).toContain('NOOP_RAYCAST');
        const instancedBlocks = src.match(/<instancedMesh[\s\S]*?\/>/g) ?? [];
        for (const block of instancedBlocks) {
          expect(block, `${file} InstancedMesh must disable frustum culling`).toContain('frustumCulled={false}');
        }
      }
    });
  });
});
