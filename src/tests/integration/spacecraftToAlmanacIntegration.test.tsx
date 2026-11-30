import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT, readSrc } from '@/tests/helpers/repoPaths';

const vector3Tracker = vi.hoisted(() => ({ count: 0 }));

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class TrackedVector3 extends actual.Vector3 {
    constructor(x?: number, y?: number, z?: number) {
      super(x, y, z);
      vector3Tracker.count++;
    }
  }
  return {
    ...actual,
    Vector3: TrackedVector3,
  };
});

vi.mock('@react-three/fiber', () => ({
  useFrame: vi.fn(),
  useThree: vi.fn(() => ({
    camera: new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000),
    scene: new THREE.Scene(),
    gl: { domElement: document.createElement('canvas') },
  })),
  Canvas: ({ children }: { children?: React.ReactNode }) => React.createElement('div', null, children),
}));

import * as THREE from 'three';
import { useAppStore } from '@/stores/useAppStore';
import { usePlanetSandboxStore } from '@/stores/usePlanetSandboxStore';
import { ModeOrchestrator } from '@/engine/navigation/ModeOrchestrator';
import { CameraManager } from '@/engine/camera/CameraManager';
import { AudioManager } from '@/engine/audio/AudioManager';
import { SimulationClock } from '@/engine/simulation/SimulationClock';
import { decodeCosmosHash, encodeCosmosHash } from '@/engine/share/CosmosUrlCodec';
import { readCosmicPassport } from '@/engine/ephemeris/AlmanacEngine';
import { AstroCopilot } from '@/engine/ai/AstroCopilot';
import { TargetHUD } from '@/ui/SolarSystem/TargetHUD';
import { ObservatoryMegaHub } from '@/ui/Core/ObservatoryMegaHub';
import { CommandPalette } from '@/ui/Core/CommandPalette';
import { TourController } from '@/ui/Core/TourController';
import { SubsurfaceCryoOceanHUD } from '@/ui/CosmicLabs/SubsurfaceCryoOceanHUD';
import { AstroStoryStudioModal } from '@/ui/Modals/AstroStoryStudioModal';
import { applyCosmosHash } from '@/App';
import { useI18nStore } from '@/i18n';
import { en } from '@/i18n/locales/en';
import { vi as viLocale } from '@/i18n/locales/vi';

describe('Waves 52..63 Full System Integration (T7)', () => {
  beforeEach(() => {
    localStorage.clear();
    useI18nStore.getState().setLanguage('en');
    usePlanetSandboxStore.getState().resetAllSandboxes();
    ModeOrchestrator.getInstance().exitAllModes();
    if (typeof window !== 'undefined') {
      window.location.hash = '';
    }
    useAppStore.setState({
      targetId: 'earth',
      hoveredId: null,
      cameraMode: 'ORBIT',
      soundEnabled: false,
      isCommandPaletteOpen: false,
      activeCosmicLab: 'none',
      activeSurface: 'none',
      activeTour: false,
      customTourActive: false,
      customTourStops: [],
      tourIndex: 0,
      recentExperiences: [],
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('1. Store Extensions, Enum Validation, Passport Badges & Zero Three.js Runtime Import', () => {
    it('keeps useAppStore free of Three.js runtime imports and exposes Waves 52..63 sub-mode state & setters', () => {
      const storeSrc = readSrc('stores/useAppStore.ts');
      expect(storeSrc).not.toMatch(/import\s+(?:\*|\{[^}]*\}|\w+)\s+from\s+['"]three['"]/);

      for (const lab of [
        'spacecraft_interiors',
        'edl_descent',
        'subsurface_cryo_ocean',
        'multi_messenger',
        'comet_bolide',
      ]) {
        expect(storeSrc).toContain(`'${lab}'`);
      }

      const st = useAppStore.getState() as unknown as Record<string, unknown>;
      expect(st.spacecraftSubMode).toBe('iss_cupola');
      expect(st.edlMissionId).toBe('apollo_artemis_lunar');
      expect(st.cryoBioSubMode).toBe('cryo_ocean_dive');
      expect(st.cryoWorldId).toBe('europa');
      expect(st.multiMessengerSubMode).toBe('eht_vlbi');
      expect(st.cometBolideSubMode).toBe('comet_nucleus');

      (st.setSpacecraftSubMode as (v: string) => void)('jwst_optical_bench');
      expect((useAppStore.getState() as unknown as { spacecraftSubMode: string }).spacecraftSubMode).toBe('jwst_tma');
      expect((useAppStore.getState() as unknown as { spacecraftInteriorMode: string }).spacecraftInteriorMode).toBe(
        'jwst_tma'
      );

      (st.setEdlMissionId as (v: string) => void)('mars_skycrane_edl');
      expect((useAppStore.getState() as unknown as { edlMissionId: string }).edlMissionId).toBe('mars_skycrane_edl');

      (st.setCryoBioSubMode as (v: string) => void)('jwst_transmission_retrieval');
      expect((useAppStore.getState() as unknown as { cryoBioSubMode: string }).cryoBioSubMode).toBe(
        'jwst_transmission_retrieval'
      );

      (st.setCryoWorldId as (v: string) => void)('enceladus');
      expect((useAppStore.getState() as unknown as { cryoWorldId: string }).cryoWorldId).toBe('enceladus');

      (st.setMultiMessengerSubMode as (v: string) => void)('icecube_neutrino');
      expect((useAppStore.getState() as unknown as { multiMessengerSubMode: string }).multiMessengerSubMode).toBe(
        'icecube_neutrino'
      );

      (st.setCometBolideSubMode as (v: string) => void)('bolide_entry');
      expect((useAppStore.getState() as unknown as { cometBolideSubMode: string }).cometBolideSubMode).toBe(
        'bolide_entry'
      );

      // Invalid enums must be ignored safely
      (st.setSpacecraftSubMode as (v: string) => void)('invalid_spacecraft');
      (st.setEdlMissionId as (v: string) => void)('invalid_edl');
      (st.setCryoBioSubMode as (v: string) => void)('invalid_cryo_sub');
      (st.setCryoWorldId as (v: string) => void)('invalid_world');
      (st.setMultiMessengerSubMode as (v: string) => void)('invalid_mm');
      (st.setCometBolideSubMode as (v: string) => void)('invalid_cb');

      const afterInvalid = useAppStore.getState() as unknown as Record<string, unknown>;
      expect(afterInvalid.spacecraftSubMode).toBe('jwst_tma');
      expect(afterInvalid.edlMissionId).toBe('mars_skycrane_edl');
      expect(afterInvalid.cryoBioSubMode).toBe('jwst_transmission_retrieval');
      expect(afterInvalid.cryoWorldId).toBe('enceladus');
      expect(afterInvalid.multiMessengerSubMode).toBe('icecube_neutrino');
      expect(afterInvalid.cometBolideSubMode).toBe('bolide_entry');
    });

    it('records CosmicPassportProgress badges through useAppStore and ModeOrchestrator without dropping existing progress', () => {
      const st = useAppStore.getState() as unknown as {
        passportBadges: string[];
        recordPassportBadge: (id: string) => void;
      };
      expect(Array.isArray(st.passportBadges)).toBe(true);
      expect(typeof st.recordPassportBadge).toBe('function');

      st.recordPassportBadge('spacecraft_architect');
      expect((useAppStore.getState() as unknown as { passportBadges: string[] }).passportBadges).toContain(
        'spacecraft_architect'
      );
      expect(readCosmicPassport().badges).toContain('spacecraft_architect');

      // Entering labs via ModeOrchestrator automatically unlocks corresponding badges
      ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean' as never);
      expect(readCosmicPassport().discoveredLabs).toContain('subsurface_cryo_ocean');
      expect(readCosmicPassport().badges).toContain('cryo_biologist');
    });
  });

  describe('2. ModeOrchestrator, CameraManager & AudioManager Integration', () => {
    it('routes all 5 new labs, frames CameraManager in [5, 95], handles EDL -> enterSurface cleanly, and keeps updateOrbit zero-alloc', () => {
      const cam = CameraManager.getInstance();
      const persp = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
      cam.setCamera(persp);

      const newLabs = [
        'spacecraft_interiors',
        'edl_descent',
        'subsurface_cryo_ocean',
        'multi_messenger',
        'comet_bolide',
      ] as const;

      for (const lab of newLabs) {
        ModeOrchestrator.getInstance().enterCosmicLab(lab as never);
        expect(useAppStore.getState().activeCosmicLab).toBe(lab);
        expect(useAppStore.getState().recentExperiences).toContain(lab);
        expect(cam.spherical.radius).toBeGreaterThanOrEqual(5);
        expect(cam.spherical.radius).toBeLessThanOrEqual(95);
      }

      // EDL post-touchdown CTA transitions cleanly via enterSurface('mars' | 'moon' | 'titan')
      ModeOrchestrator.getInstance().enterCosmicLab('edl_descent' as never);
      expect(useAppStore.getState().activeCosmicLab).toBe('edl_descent');
      ModeOrchestrator.getInstance().enterSurface('mars');
      expect(useAppStore.getState().activeCosmicLab).toBe('none');
      expect(useAppStore.getState().activeSurface).toBe('mars');

      // Zero Vector3 allocations in updateOrbit
      ModeOrchestrator.getInstance().exitAllModes();
      cam.state = 'ORBIT';
      cam.activeFocusId = 'earth';
      cam.activeScenario = 'none';
      const cloneSpy = vi.spyOn(THREE.Vector3.prototype, 'clone');
      vector3Tracker.count = 0;
      for (let i = 0; i < 60; i++) {
        cam.updateOrbit(0.016);
      }
      expect(cloneSpy).toHaveBeenCalledTimes(0);
      expect(vector3Tracker.count).toBe(0);
    });

    it('synthesizes offline Web Audio procedural soundscapes for all 5 labs safely when muted or active', () => {
      const audio = AudioManager.getInstance() as unknown as {
        playLabSoundscape: (lab: string) => void;
      };
      expect(typeof audio.playLabSoundscape).toBe('function');

      useAppStore.setState({ soundEnabled: false });
      for (const lab of [
        'spacecraft_interiors',
        'edl_descent',
        'subsurface_cryo_ocean',
        'multi_messenger',
        'comet_bolide',
      ]) {
        expect(() => audio.playLabSoundscape(lab)).not.toThrow();
      }
    });
  });

  describe('3. Registry Lazy Chunks, #cosmos=v1. Hash Restore & TourController', () => {
    it('lazy-loads all 5 new Scenes + HUDs in cosmicLabRegistry and mounts them cleanly in App.tsx', () => {
      const regSrc = readSrc('scenes/CosmicLabs/cosmicLabRegistry.ts');
      const appSrc = readSrc('App.tsx');
      for (const symbol of [
        'SpacecraftInteriorScene',
        'SpacecraftInteriorHUD',
        'EdlDescentScene',
        'EdlDescentHUD',
        'SubsurfaceCryoOceanScene',
        'SubsurfaceCryoOceanHUD',
        'MultiMessengerScene',
        'MultiMessengerHUD',
        'CometBolideScene',
        'CometBolideHUD',
      ]) {
        expect(regSrc, `cosmicLabRegistry.ts must reference ${symbol}`).toContain(symbol);
      }
      expect(regSrc).toContain('onEnterSurface');
      expect(regSrc).toContain('React.lazy');
      expect(appSrc).toContain('getCosmicLabEntry');
      expect(appSrc).toContain('React.lazy');
    });

    it('restores surface > lab + subMode > SolarSystem precedence and custom camPos/camTgt via applyCosmosHash', () => {
      const cam = CameraManager.getInstance();
      const persp = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 80000);
      cam.setCamera(persp);

      // 1. Lab + subMode + custom camera pose
      const labHash = encodeCosmosHash({
        v: 1,
        lab: 'subsurface_cryo_ocean' as never,
        subMode: 'enceladus',
        targetId: 'enceladus',
        simTime: 25.5,
        timeScale: 10,
        band: 'infrared',
        camPos: [4, 7, 15],
        camTgt: [0, -1, 0],
        stops: [],
      } as never);

      expect(typeof applyCosmosHash).toBe('function');
      applyCosmosHash(labHash);

      expect(useAppStore.getState().activeCosmicLab).toBe('subsurface_cryo_ocean');
      expect((useAppStore.getState() as unknown as { cryoWorldId: string }).cryoWorldId).toBe('enceladus');
      expect(SimulationClock.getInstance().simulationTime).toBeCloseTo(25.5, 2);
      expect(useAppStore.getState().timeScale).toBe(10);
      expect(useAppStore.getState().spectralBand).toBe('infrared');
      expect(persp.position.x).toBeCloseTo(4, 3);
      expect(persp.position.y).toBeCloseTo(7, 3);
      expect(persp.position.z).toBeCloseTo(15, 3);
      expect(cam.target.y).toBeCloseTo(-1, 3);

      // 2. Surface takes precedence over lab when both are present
      const surfaceHash = encodeCosmosHash({
        v: 1,
        lab: 'edl_descent' as never,
        surface: 'mars',
        subMode: 'mars_skycrane_edl',
        targetId: 'mars',
        simTime: 5,
        timeScale: 1,
        band: 'visible',
        camPos: [110, 35, 95],
        camTgt: [0, 0, 0],
        stops: [],
      } as never);
      applyCosmosHash(surfaceHash);
      expect(useAppStore.getState().activeSurface).toBe('mars');
      expect(useAppStore.getState().activeCosmicLab).toBe('none');

      // 3. Legacy Wave 10 hash without surface/subMode and default Wave 10 camPos keeps SolarSystem focus intact
      const legacyHash = encodeCosmosHash({
        v: 1,
        lab: 'none',
        targetId: 'jupiter',
        simTime: 12,
        timeScale: 1,
        band: 'visible',
        camPos: [110, 35, 95],
        camTgt: [0, 0, 0],
        stops: [],
      });
      applyCosmosHash(legacyHash);
      expect(useAppStore.getState().activeSurface).toBe('none');
      expect(useAppStore.getState().activeCosmicLab).toBe('none');
      expect(useAppStore.getState().targetId).toBe('jupiter');
    });

    it('restores optional surface and subMode in TourController when playing custom tours', () => {
      useAppStore.setState({
        customTourStops: [
          {
            targetId: null,
            lab: 'spacecraft_interiors' as never,
            subMode: 'jwst_optical_bench',
            simTime: 10,
            dwellSec: 6,
            captionVi: 'JWST TMA',
            captionEn: 'JWST TMA',
          },
          {
            targetId: 'titan',
            lab: 'none',
            surface: 'titan',
            simTime: 20,
            dwellSec: 6,
            captionVi: 'Titan Surface',
            captionEn: 'Titan Surface',
          },
        ],
        customTourActive: true,
        activeTour: true,
        tourIndex: 0,
      });

      const { rerender } = render(React.createElement(TourController));
      expect(useAppStore.getState().activeCosmicLab).toBe('spacecraft_interiors');
      expect((useAppStore.getState() as unknown as { spacecraftSubMode: string }).spacecraftSubMode).toBe('jwst_tma');

      useAppStore.setState({ tourIndex: 1 });
      rerender(React.createElement(TourController));
      expect(useAppStore.getState().activeSurface).toBe('titan');
      expect(useAppStore.getState().activeCosmicLab).toBe('none');
    });
  });

  describe('4. ObservatoryMegaHub, CommandPalette, TargetHUD & Copilot 2.0 Wiring', () => {
    it('registers cards and delegates chunk prefetching to cosmicLabRegistry in ObservatoryMegaHub', () => {
      const hubSrc = readSrc('ui/Core/ObservatoryMegaHub.tsx');
      const regSrc = readSrc('scenes/CosmicLabs/cosmicLabRegistry.ts');
      expect(hubSrc).toContain('prefetchCosmicLabChunks');
      for (const chunk of [
        'SpacecraftInteriorScene',
        'SpacecraftInteriorHUD',
        'EdlDescentScene',
        'EdlDescentHUD',
        'SubsurfaceCryoOceanScene',
        'SubsurfaceCryoOceanHUD',
        'MultiMessengerScene',
        'MultiMessengerHUD',
        'CometBolideScene',
        'CometBolideHUD',
      ]) {
        expect(regSrc, `cosmicLabRegistry.ts must prefetch ${chunk}`).toContain(chunk);
      }

      const onClose = vi.fn();
      render(
        React.createElement(ObservatoryMegaHub, {
          onClose,
          onLandClick: vi.fn(),
          onCompareClick: vi.fn(),
        })
      );

      for (const [testId, lab] of [
        ['nav-spacecraft-interiors', 'spacecraft_interiors'],
        ['nav-edl-descent', 'edl_descent'],
        ['nav-subsurface-cryo-ocean', 'subsurface_cryo_ocean'],
        ['nav-multi-messenger', 'multi_messenger'],
        ['nav-comet-bolide', 'comet_bolide'],
      ] as const) {
        const card = screen.getByTestId(testId);
        expect(card).toBeTruthy();
        fireEvent.click(card);
        expect(useAppStore.getState().activeCosmicLab).toBe(lab);
      }
      expect(onClose).toHaveBeenCalledTimes(5);
    });

    it('registers quick-launch commands for all 5 new labs & sub-modes in CommandPalette', () => {
      useAppStore.setState({ isCommandPaletteOpen: true });
      render(React.createElement(CommandPalette));

      const expectedIds = [
        'cmd-option-spacecraft_interiors',
        'cmd-option-edl_descent',
        'cmd-option-subsurface_cryo_ocean',
        'cmd-option-multi_messenger',
        'cmd-option-comet_bolide',
        'cmd-option-spacecraft_jwst_tma',
        'cmd-option-edl_mars_skycrane',
        'cmd-option-cryo_jwst_retrieval',
        'cmd-option-mm_gw_triangulation',
        'cmd-option-cb_bolide_chelyabinsk',
      ];
      for (const id of expectedIds) {
        expect(document.getElementById(id), `${id} must exist in CommandPalette`).not.toBeNull();
      }

      fireEvent.click(document.getElementById('cmd-option-edl_mars_skycrane')!);
      expect(useAppStore.getState().activeCosmicLab).toBe('edl_descent');
      expect((useAppStore.getState() as unknown as { edlMissionId: string }).edlMissionId).toBe('mars_skycrane_edl');
    });

    it('renders contextual launch CTA buttons in TargetHUD for matching targets', () => {
      // ISS -> Spacecraft Interior (iss_cupola)
      useAppStore.setState({ targetId: 'iss', hoveredId: null });
      const { rerender } = render(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-iss-cupola'));
      expect(useAppStore.getState().activeCosmicLab).toBe('spacecraft_interiors');
      expect((useAppStore.getState() as unknown as { spacecraftSubMode: string }).spacecraftSubMode).toBe('iss_cupola');

      // JWST -> Spacecraft Interior (jwst_tma)
      ModeOrchestrator.getInstance().exitAllModes();
      useAppStore.setState({ targetId: 'jwst', hoveredId: null });
      rerender(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-jwst-tma'));
      expect(useAppStore.getState().activeCosmicLab).toBe('spacecraft_interiors');
      expect((useAppStore.getState() as unknown as { spacecraftSubMode: string }).spacecraftSubMode).toBe('jwst_tma');

      // Mars -> EDL Descent (mars_skycrane_edl)
      ModeOrchestrator.getInstance().exitAllModes();
      useAppStore.setState({ targetId: 'mars', hoveredId: null });
      rerender(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-edl-descent'));
      expect(useAppStore.getState().activeCosmicLab).toBe('edl_descent');
      expect((useAppStore.getState() as unknown as { edlMissionId: string }).edlMissionId).toBe('mars_skycrane_edl');

      // Europa -> Cryo Ocean (europa)
      ModeOrchestrator.getInstance().exitAllModes();
      useAppStore.setState({ targetId: 'europa', hoveredId: null });
      rerender(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-cryo-ocean'));
      expect(useAppStore.getState().activeCosmicLab).toBe('subsurface_cryo_ocean');
      expect((useAppStore.getState() as unknown as { cryoWorldId: string }).cryoWorldId).toBe('europa');

      // Black Hole -> Multi-Messenger
      ModeOrchestrator.getInstance().exitAllModes();
      useAppStore.setState({ targetId: 'blackhole', hoveredId: null });
      rerender(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-multi-messenger'));
      expect(useAppStore.getState().activeCosmicLab).toBe('multi_messenger');

      // Comet 67P -> Comet & Bolide
      ModeOrchestrator.getInstance().exitAllModes();
      useAppStore.setState({ targetId: 'comet_67p', hoveredId: null });
      rerender(React.createElement(TargetHUD));
      fireEvent.click(screen.getByTestId('target-launch-comet-bolide'));
      expect(useAppStore.getState().activeCosmicLab).toBe('comet_bolide');
    });

    it('dispatches Copilot 2.0 lab commands cleanly into ModeOrchestrator', () => {
      const copilot = AstroCopilot.getInstance();
      copilot.setCommandListener((cmd) => {
        if (cmd.type === 'LAUNCH_LAB' && cmd.payload) {
          ModeOrchestrator.getInstance().enterCosmicLab(cmd.payload as never);
        }
      });

      const res = copilot.evaluateInput('Launch EHT VLBI Multi-Messenger', {
        speak: false,
        dispatch: true,
        language: 'en',
      });
      expect(res.intent).toBe('launch_lab');
      expect(useAppStore.getState().activeCosmicLab).toBe('multi_messenger');
    });
  });

  describe('5. i18n Parity & CHANGELOG.md [Unreleased]', () => {
    it('keeps vi/en cosmic keys balanced with zero Vietnamese diacritics in en.ts cosmic block', () => {
      const enSrc = readSrc('i18n/locales/en.ts');
      const cosmicMatch = enSrc.match(/cosmic:\s*\{([\s\S]*?)\n\s*\},\s*\n\s*games:/);
      expect(cosmicMatch).not.toBeNull();
      const viDiacritics = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
      expect(cosmicMatch![1]).not.toMatch(viDiacritics);

      const enCosmic = en.cosmic as unknown as Record<string, string>;
      const viCosmic = viLocale.cosmic as unknown as Record<string, string>;
      expect(Object.keys(enCosmic).sort()).toEqual(Object.keys(viCosmic).sort());

      for (const key of [
        'spacecraftInteriorsTitle',
        'spacecraftInteriorsSub',
        'edlDescentTitle',
        'edlDescentSub',
        'subsurfaceCryoOceanTitle',
        'subsurfaceCryoOceanSub',
        'multiMessengerTitle',
        'multiMessengerSub',
        'cometBolideTitle',
        'cometBolideSub',
      ]) {
        expect(enCosmic[key]).toBeTruthy();
        expect(viCosmic[key]).toBeTruthy();
      }
    });

    it('documents Waves 52..63 additions under [Unreleased] in CHANGELOG.md', () => {
      const changelog = fs.readFileSync(path.join(REPO_ROOT, 'CHANGELOG.md'), 'utf8');
      expect(changelog).toContain('## [Unreleased]');
      expect(changelog).toContain('Waves 52–63');
      expect(changelog).toContain('spacecraft_interiors');
      expect(changelog).toContain('edl_descent');
      expect(changelog).toContain('subsurface_cryo_ocean');
      expect(changelog).toContain('multi_messenger');
      expect(changelog).toContain('comet_bolide');
    });
  });

  describe('6. Post-Review F1-F3 Regression Guards', () => {
    it('syncs SubsurfaceCryoOceanHUD sub-mode switch back into useAppStore and CameraManager (F2)', () => {
      const subViewSpy = vi.spyOn(CameraManager.getInstance(), 'setCosmicLabSubView');
      ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
      expect((useAppStore.getState() as unknown as { cryoBioSubMode: string }).cryoBioSubMode).toBe('cryo_ocean_dive');

      render(React.createElement(SubsurfaceCryoOceanHUD));
      fireEvent.click(screen.getByTestId('cryo-submode-retrieval'));

      expect((useAppStore.getState() as unknown as { cryoBioSubMode: string }).cryoBioSubMode).toBe(
        'jwst_transmission_retrieval'
      );
      expect(subViewSpy).toHaveBeenCalledWith('subsurface_cryo_ocean', 'jwst_transmission_retrieval');
    });

    it('serializes jwst_transmission_retrieval vs cryoWorldId accurately in AstroStoryStudioModal (F3)', () => {
      ModeOrchestrator.getInstance().enterCosmicLab('subsurface_cryo_ocean');
      useAppStore.setState({
        storyStudioOpen: true,
        cryoWorldId: 'enceladus',
        cryoBioSubMode: 'jwst_transmission_retrieval',
      } as never);

      const { rerender } = render(React.createElement(AstroStoryStudioModal));
      const hashInput = screen.getByTestId('studio-hash-output') as HTMLInputElement;
      const retrievalPayload = decodeCosmosHash(hashInput.value);
      expect(retrievalPayload?.subMode).toBe('jwst_transmission_retrieval');

      useAppStore.setState({ cryoBioSubMode: 'cryo_ocean_dive' } as never);
      rerender(React.createElement(AstroStoryStudioModal));
      const divePayload = decodeCosmosHash((screen.getByTestId('studio-hash-output') as HTMLInputElement).value);
      expect(divePayload?.subMode).toBe('enceladus');
    });

    it('keeps disposeObjectTree on unmount-only effect in SubsurfaceCryoOceanScene (F1)', () => {
      const sceneSrc = readSrc('scenes/CosmicLabs/SolarAndPlanetary/SubsurfaceCryoOceanScene.tsx');
      expect(sceneSrc).toMatch(/useEffect\(\(\)\s*=>\s*\{[\s\S]*?disposeObjectTree\(rootNode\)[\s\S]*?\},\s*\[\s*\]\s*\)/);
    });
  });
});
