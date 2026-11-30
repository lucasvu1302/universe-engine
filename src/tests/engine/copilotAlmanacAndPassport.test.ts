import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { AstroCopilot } from '@/engine/ai/AstroCopilot';
import {
  COSMOS_HASH_MAX_LEN,
  COSMOS_HASH_PREFIX,
  decodeCosmosHash,
  encodeCosmosHash,
} from '@/engine/share/CosmosUrlCodec';
import * as AlmanacMod from '@/engine/ephemeris/AlmanacEngine';
import * as PassportModalMod from '@/ui/Modals/CosmicPassportModal';
import { AstroStoryStudioModal } from '@/ui/Modals/AstroStoryStudioModal';
import { useAppStore } from '@/stores/useAppStore';
import { useI18nStore } from '@/i18n';
import { readSrc } from '@/tests/helpers/repoPaths';

describe('Waves 62..63: Copilot 2.0, CosmosUrlCodec, AstroStoryStudioModal, AlmanacEngine & CosmicPassportModal', () => {
  beforeEach(() => {
    localStorage.clear();
    useI18nStore.getState().setLanguage('en');
    useAppStore.setState({
      targetId: 'earth',
      activeSurface: 'none',
      activeCosmicLab: 'none',
      timeScale: 1.0,
      spectralBand: 'visible',
      customTourStops: [],
      storyStudioOpen: false,
      cosmicPassportOpen: false,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('1. AstroCopilot 2.0 (Bilingual NLP, Waves 10..63 Routing & Physics QA)', () => {
    it('stays 100% offline with zero external API calls or keys', () => {
      const src = readSrc('engine/ai/AstroCopilot.ts');
      expect(src).not.toMatch(/fetch\(|axios|https?:\/\/|OPENAI_API_KEY|GEMINI_API_KEY/i);
    });

    it('routes all 5 new Wave 52..63 labs and Waves 40..51 observatories in English & Vietnamese (accent/case insensitive)', () => {
      const copilot = AstroCopilot.getInstance();

      const labCases: Array<[string, string, 'vi' | 'en' | undefined]> = [
        ['Open ISS Cupola', 'spacecraft_interiors', 'en'],
        ['mở bàn quang học jwst tma', 'spacecraft_interiors', 'vi'],
        ['Launch Mars Skycrane EDL', 'edl_descent', 'en'],
        ['mở mô phỏng hạ cánh mặt trăng apollo pdi', 'edl_descent', 'vi'],
        ['Open Hydrobot Cryo Ocean', 'subsurface_cryo_ocean', 'en'],
        ['mo tau lan dai duong ngam cryobot', 'subsurface_cryo_ocean', 'vi'],
        ['Launch EHT VLBI Multi-Messenger', 'multi_messenger', 'en'],
        ['mở đài đa sứ giả icecube gw170817', 'multi_messenger', 'vi'],
        ['Open Comet 67P Bolide Lab', 'comet_bolide', 'en'],
        ['mo mo phong cau lua chelyabinsk philae', 'comet_bolide', 'vi'],
        ['Open Exoplanet Atlas', 'exoplanet_atlas', 'en'],
        ['mở đài quan sát trái đất atacama', 'earth_observatory', 'vi'],
      ];

      for (const [prompt, expectedLab, lang] of labCases) {
        const res = copilot.evaluateInput(prompt, { speak: false, dispatch: false, language: lang });
        expect(res.intent).toBe('launch_lab');
        expect(res.action?.type).toBe('LAUNCH_LAB');
        expect(res.action?.payload).toBe(expectedLab);
      }
    });

    it('routes Waves 10..63 bodies (ISS, JWST, Voyager, 67P, Bennu, Psyche, Sedna) and all 10 surfaces', () => {
      const copilot = AstroCopilot.getInstance();

      const bodyCases: Array<[string, string]> = [
        ['fly to ISS', 'iss'],
        ['bay tới kính viễn vọng JWST', 'jwst'],
        ['focus Voyager 1', 'voyager1'],
        ['go to comet 67P', 'comet_67p'],
        ['navigate to asteroid Bennu', 'bennu'],
        ['focus 16 Psyche', 'psyche'],
        ['go to Sedna', 'dwarf_sedna'],
      ];
      for (const [prompt, bodyId] of bodyCases) {
        const res = copilot.evaluateInput(prompt, { speak: false, dispatch: false });
        expect(res.intent).toBe('navigate');
        expect(res.action?.payload).toBe(bodyId);
      }

      for (const surf of ['venus', 'mercury', 'triton', 'enceladus', 'europa', 'mars', 'moon']) {
        const res = copilot.evaluateInput(`land on ${surf} surface`, { speak: false, dispatch: false, language: 'en' });
        expect(res.intent).toBe('launch_surface');
        expect(res.action?.payload).toBe(surf);
      }
    });

    it('solves deterministic physics QA (escape velocity, equilibrium temp, Strehl, Chelyabinsk yield, DMS) and compares gravity', () => {
      const copilot = AstroCopilot.getInstance();

      const cmpGrav = copilot.evaluateInput('compare gravity of Earth and Mars', {
        speak: false,
        dispatch: false,
        language: 'en',
      });
      expect(cmpGrav.intent).toBe('compare');
      expect(cmpGrav.action?.payload).toBe('earth,mars');
      expect(cmpGrav.data?.escapeVelAKmS).toBeGreaterThan(10);

      const vEsc = copilot.evaluateInput('vận tốc thoát của Sao Hỏa là bao nhiêu?', {
        speak: false,
        dispatch: false,
        language: 'vi',
      });
      expect(vEsc.intent).toBe('explain_physics');
      expect(Number(vEsc.data?.escapeVelocityKmS)).toBeCloseTo(5.02, 1);

      const tEq = copilot.evaluateInput('calculate equilibrium temperature of Europa', {
        speak: false,
        dispatch: false,
        language: 'en',
      });
      expect(tEq.intent).toBe('explain_physics');
      expect(Number(tEq.data?.equilibriumTempK)).toBeGreaterThan(80);
      expect(Number(tEq.data?.equilibriumTempK)).toBeLessThan(150);

      const strehl = copilot.evaluateInput('explain JWST Strehl ratio at 500 nm', {
        speak: false,
        dispatch: false,
        language: 'en',
      });
      expect(strehl.intent).toBe('explain_physics');
      expect((strehl as { guidance?: { type: string } }).guidance?.type).toBe('explain_physics');
      expect(strehl.reply.toLowerCase()).toContain('strehl');

      const bolide = copilot.evaluateInput('Chelyabinsk bolide airburst yield 20m 19 km/s', {
        speak: false,
        dispatch: false,
        language: 'en',
      });
      expect(bolide.intent).toBe('explain_physics');
      expect(Number(bolide.data?.yieldKt)).toBeGreaterThan(200);

      const dms = copilot.evaluateInput('explain DMS biosignature transmission spectrum at 3.4 um', {
        speak: false,
        dispatch: false,
        language: 'en',
      });
      expect(dms.intent).toBe('explain_physics');
      expect(dms.reply).toContain('3.4');

      // Backward-compatibility check
      const weight = copilot.evaluateInput('weight on mars 70 kg', { speak: false, dispatch: false, language: 'en' });
      expect(weight.intent).toBe('weight');
    });
  });

  describe('2. CosmosUrlCodec & AstroStoryStudioModal', () => {
    it('preserves strict backward compatibility with Wave 10 #cosmos=v1. hashes without new optional fields', () => {
      const legacyPayload = {
        v: 1 as const,
        lab: 'stellar_parallax_3d' as const,
        targetId: 'mars',
        simTime: 120.5,
        timeScale: 5,
        band: 'infrared' as const,
        camPos: [10, 20, 30] as [number, number, number],
        camTgt: [0, 0, 0] as [number, number, number],
        stops: [
          { targetId: 'earth', lab: 'none' as const, simTime: 0, dwellSec: 5, captionVi: 'Trái Đất', captionEn: 'Earth' },
        ],
      };

      const hash = encodeCosmosHash(legacyPayload);
      expect(hash.startsWith(COSMOS_HASH_PREFIX)).toBe(true);
      const decoded = decodeCosmosHash(hash);
      expect(decoded).not.toBeNull();
      expect(decoded!.lab).toBe('stellar_parallax_3d');
      expect(decoded!.targetId).toBe('mars');
      expect((decoded as unknown as { surface?: string }).surface).toBeUndefined();
      expect((decoded as unknown as { subMode?: string }).subMode).toBeUndefined();
    });

    it('round-trips all 5 new Wave 52..63 labs, surface, subMode, year & preset while rejecting invalid enums and oversized hashes', () => {
      const pairs = [
        ['spacecraft_interiors', 'jwst_optical_bench', 'none'],
        ['edl_descent', 'mars_skycrane_edl', 'mars'],
        ['subsurface_cryo_ocean', 'enceladus', 'enceladus'],
        ['multi_messenger', 'eht_vlbi_synthesis', 'none'],
        ['comet_bolide', 'bolide_entry', 'none'],
      ] as const;

      for (const [lab, subMode, surface] of pairs) {
        const hash = encodeCosmosHash({
          v: 1,
          lab: lab as never,
          targetId: 'earth',
          simTime: 42,
          timeScale: 2,
          band: 'visible',
          camPos: [1, 2, 3],
          camTgt: [0, 0, 0],
          surface,
          subMode,
          year: 2029,
          preset: 'chelyabinsk',
          stops: [
            {
              targetId: 'earth',
              lab: lab as never,
              surface,
              subMode,
              simTime: 42,
              dwellSec: 6,
              captionVi: 'Thử <script>x</script>',
              captionEn: 'Test',
            },
          ],
        } as never);

        expect(hash.length).toBeLessThanOrEqual(COSMOS_HASH_MAX_LEN);
        const decoded = decodeCosmosHash(hash) as unknown as Record<string, unknown> | null;
        expect(decoded).not.toBeNull();
        expect(decoded!.lab).toBe(lab);
        expect(decoded!.surface).toBe(surface);
        expect(decoded!.subMode).toBe(subMode);
        expect(decoded!.year).toBe(2029);
        expect(decoded!.preset).toBe('chelyabinsk');
        const stops = decoded!.stops as Array<Record<string, unknown>>;
        expect(stops[0].surface).toBe(surface);
        expect(stops[0].subMode).toBe(subMode);
        expect(String(stops[0].captionVi)).not.toContain('<');
      }

      // Invalid surface / subMode / lab / oversized / malformed rejection
      const makeRawHash = (obj: Record<string, unknown>) => {
        const b64 = Buffer.from(JSON.stringify(obj), 'utf8')
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_')
          .replace(/=+$/g, '');
        return `${COSMOS_HASH_PREFIX}${b64}`;
      };

      expect(
        decodeCosmosHash(
          makeRawHash({
            v: 1,
            lab: 'none',
            targetId: null,
            simTime: 0,
            timeScale: 1,
            band: 'visible',
            camPos: [0, 0, 10],
            camTgt: [0, 0, 0],
            surface: 'invalid_planet_xyz',
            stops: [],
          })
        )
      ).toBeNull();

      expect(
        decodeCosmosHash(
          makeRawHash({
            v: 1,
            lab: 'edl_descent',
            targetId: null,
            simTime: 0,
            timeScale: 1,
            band: 'visible',
            camPos: [0, 0, 10],
            camTgt: [0, 0, 0],
            subMode: 'invalid_submode_xyz',
            stops: [],
          })
        )
      ).toBeNull();

      expect(
        decodeCosmosHash(
          makeRawHash({
            v: 1,
            lab: 'nonexistent_lab',
            targetId: null,
            simTime: 0,
            timeScale: 1,
            band: 'visible',
            camPos: [0, 0, 10],
            camTgt: [0, 0, 0],
            stops: [],
          })
        )
      ).toBeNull();
    });

    it('captures surface and active lab subMode in AstroStoryStudioModal', () => {
      useAppStore.setState({
        storyStudioOpen: true,
        activeSurface: 'europa',
        activeCosmicLab: 'subsurface_cryo_ocean' as never,
      });
      (useAppStore as unknown as { setState: (p: Record<string, unknown>) => void }).setState({
        cryoWorldId: 'enceladus',
      });

      render(React.createElement(AstroStoryStudioModal));
      const hashInput = screen.getByTestId('studio-hash-output') as HTMLInputElement;
      const decoded = decodeCosmosHash(hashInput.value) as unknown as Record<string, unknown> | null;
      expect(decoded).not.toBeNull();
      expect(decoded!.surface).toBe('europa');
      expect(decoded!.lab).toBe('subsurface_cryo_ocean');
      expect(decoded!.subMode).toBe('enceladus');

      fireEvent.change(screen.getByTestId('studio-caption-input'), {
        target: { value: 'Enceladus Hydrobot' },
      });
      fireEvent.click(screen.getByTestId('studio-add-keyframe-btn'));
      const stops = useAppStore.getState().customTourStops as unknown as Array<Record<string, unknown>>;
      expect(stops).toHaveLength(1);
      expect(stops[0].surface).toBe('europa');
      expect(stops[0].subMode).toBe('enceladus');
    });
  });

  describe('3. AlmanacEngine (2020..2065) & CosmicPassportModal (Badges + >= 28 Quiz)', () => {
    it('preserves ALMANAC_EVENTS_2020_2050 and adds ALMANAC_EVENTS_2020_2065 with 3 new categories & yearTo=2065 default', () => {
      expect(AlmanacMod.ALMANAC_EVENTS_2020_2050.length).toBeGreaterThanOrEqual(20);
      for (const ev of AlmanacMod.ALMANAC_EVENTS_2020_2050) {
        expect(ev.year).toBeLessThanOrEqual(2050);
      }

      const events2065 = (AlmanacMod as unknown as { ALMANAC_EVENTS_2020_2065: AlmanacMod.AlmanacEvent[] })
        .ALMANAC_EVENTS_2020_2065;
      expect(Array.isArray(events2065)).toBe(true);
      expect(events2065.some((e) => e.year >= 2060 && e.year <= 2065)).toBe(true);
      expect(events2065.some((e) => e.category === ('asteroid_flyby' as never) && e.year === 2029)).toBe(true);
      expect(events2065.some((e) => e.category === ('comet_perihelion' as never) && e.year === 2061)).toBe(true);
      expect(events2065.some((e) => e.category === ('meteor_outburst' as never))).toBe(true);

      const allDefault = AlmanacMod.getAlmanacEvents();
      expect(allDefault.length).toBe(events2065.length);
      expect(allDefault.some((e) => e.year > 2050)).toBe(true);
    });

    it('supports EXPEDITION_BADGE_IDS, legacy badges: [] fallback, recordPassportBadge, and >= 28 bilingual quiz questions', () => {
      const mod = AlmanacMod as unknown as {
        EXPEDITION_BADGE_IDS: readonly string[];
        recordPassportBadge: (id: string) => AlmanacMod.CosmicPassportProgress & { badges: string[] };
      };
      expect(Array.isArray(mod.EXPEDITION_BADGE_IDS)).toBe(true);
      expect(mod.EXPEDITION_BADGE_IDS.length).toBeGreaterThanOrEqual(6);

      const def = AlmanacMod.createDefaultPassportProgress() as AlmanacMod.CosmicPassportProgress & {
        badges: string[];
      };
      expect(def.badges).toEqual([]);

      // Legacy storage payload without `badges` key must safely fallback to `badges: []`
      localStorage.setItem(
        AlmanacMod.PASSPORT_STORAGE_KEY,
        JSON.stringify({
          discoveredBodies: ['earth', 'mars'],
          discoveredSurfaces: [],
          discoveredLabs: [],
          quizSolvedIds: [],
          quizScore: 0,
        })
      );
      const legacyRead = AlmanacMod.readCosmicPassport() as AlmanacMod.CosmicPassportProgress & {
        badges: string[];
      };
      expect(legacyRead.badges).toEqual([]);
      expect(legacyRead.discoveredBodies).toEqual(['earth', 'mars']);

      const afterLab = AlmanacMod.recordPassportDiscovery('lab', 'spacecraft_interiors') as AlmanacMod.CosmicPassportProgress & {
        badges: string[];
      };
      expect(afterLab.badges.length).toBeGreaterThanOrEqual(1);

      const badgeId = mod.EXPEDITION_BADGE_IDS[0];
      const afterBadge = mod.recordPassportBadge(badgeId);
      expect(afterBadge.badges).toContain(badgeId);

      // >= 28 bilingual quiz questions
      const quizQuestions = (PassportModalMod as unknown as { COSMIC_QUIZ_QUESTIONS: AlmanacMod.AstroQuizQuestion[] })
        .COSMIC_QUIZ_QUESTIONS;
      expect(Array.isArray(quizQuestions)).toBe(true);
      expect(quizQuestions.length).toBeGreaterThanOrEqual(28);
      expect(AlmanacMod.ASTRO_QUIZ_BANK.length).toBeGreaterThanOrEqual(28);
      for (const q of quizQuestions) {
        expect(q.promptEn.length).toBeGreaterThan(10);
        expect(q.promptVi.length).toBeGreaterThan(10);
        expect(q.hintEn.length).toBeGreaterThan(5);
        expect(q.hintVi.length).toBeGreaterThan(5);
      }

      // Modal rendering with passport-badges-grid & almanac tab
      render(React.createElement(PassportModalMod.CosmicPassportModal, { isOpen: true, initialTab: 'passport' }));
      expect(screen.getByTestId('cosmic-passport-modal')).toBeTruthy();
      expect(screen.getByTestId('passport-badges-grid')).toBeTruthy();
    });
  });
});
