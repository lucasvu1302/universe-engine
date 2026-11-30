import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR =
  '/Users/VanAnh/WorkSpace/Personal/universe-engine/.tmp/task-report/waves52-to-63';

interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function attachErrorListeners(page: Page, errors: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(err instanceof Error ? err.message : String(err));
  });
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - (window.innerWidth + 1)
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function assertNoRawTranslationKeys(page: Page): Promise<void> {
  const rawMatches = await page.evaluate(() => {
    const text = document.body.innerText || '';
    const badPrefixes = [
      'planetScience.',
      'targetHud.',
      'vip.',
      'nav.',
      'cosmic.',
      'settings.',
      'common.',
      'celestial.',
      'tars.',
    ];
    return badPrefixes.filter((prefix) => text.includes(prefix));
  });
  expect(rawMatches).toEqual([]);
}

async function waitAnimationFrames(page: Page, count = 20): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let i = 0;
        const step = () => {
          i += 1;
          if (i >= n) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count
  );
}

async function assertWebGLAndFrameAdvance(page: Page): Promise<void> {
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeVisible({ timeout: 15000 });

  const metrics = await page.evaluate(async () => {
    const c = document.querySelector('canvas');
    if (!c) {
      return { hasCanvas: false, width: 0, height: 0, fps: 0, contextLost: true };
    }
    const rect = c.getBoundingClientRect();
    const gl =
      (c.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (c.getContext('webgl') as WebGLRenderingContext | null);
    const contextLost = gl ? gl.isContextLost() : false;

    await new Promise<void>((resolve) => {
      let warmup = 0;
      const warm = () => {
        warmup += 1;
        if (warmup >= 6) {
          resolve();
          return;
        }
        requestAnimationFrame(warm);
      };
      requestAnimationFrame(warm);
    });

    const fps = await new Promise<number>((resolve) => {
      let frames = 0;
      const start = performance.now();
      const tick = (now: number) => {
        frames += 1;
        if (now - start >= 1000) {
          resolve((frames * 1000) / Math.max(1, now - start));
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    return {
      hasCanvas: true,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      fps,
      contextLost,
    };
  });

  expect(metrics.hasCanvas).toBe(true);
  expect(metrics.width).toBeGreaterThan(200);
  expect(metrics.height).toBeGreaterThan(200);
  expect(metrics.contextLost).toBe(false);
  expect(metrics.fps).toBeGreaterThanOrEqual(15);

  const shotBuf = await canvas.screenshot();
  expect(shotBuf.byteLength).toBeGreaterThan(6000);
}

async function dismissOnboardingIfVisible(page: Page): Promise<void> {
  const skipBtn = page.getByRole('button', { name: /bỏ qua|skip/i });
  if (await skipBtn.isVisible({ timeout: 1200 }).catch(() => false)) {
    await skipBtn.click();
  }
}

async function ensureCanvasReady(page: Page, isDesktop: boolean): Promise<void> {
  if (isDesktop) {
    await page.setViewportSize({ width: 1440, height: 900 });
  } else {
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await page.goto('/');
  await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('main[data-cinema-ibl="ready"]')).toBeVisible({ timeout: 30000 });
  await dismissOnboardingIfVisible(page);
  await waitAnimationFrames(page, 18);
}

async function openMegaHubAndLaunch(page: Page, testId: string): Promise<void> {
  const expBtn = page.getByTestId('experience-hub-btn');
  await expBtn.scrollIntoViewIfNeeded();
  await expBtn.click();
  const menu = page.getByTestId('experiences-dropdown-menu');
  await expect(menu).toBeVisible({ timeout: 8000 });
  const item = menu.getByTestId(testId);
  await item.scrollIntoViewIfNeeded();
  await item.click();
}

async function selectPlanetViaMenu(page: Page, pattern: RegExp): Promise<void> {
  const planetsBtn = page.getByTestId('planets-menu-btn');
  await planetsBtn.scrollIntoViewIfNeeded();
  await planetsBtn.click();
  const menu = page.getByTestId('planets-dropdown-menu');
  await expect(menu).toBeVisible({ timeout: 5000 });
  const item = menu.getByRole('button', { name: pattern }).first();
  await item.scrollIntoViewIfNeeded();
  await item.click();
  await expect(menu).toHaveCount(0);
}

async function setRangeInputValue(locator: Locator, value: string): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await locator.fill(value);
}

function boxesOverlap(a: BoxRect, b: BoxRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

async function assertWithinViewport(
  locators: Array<{ label: string; locator: Locator }>,
  width: number,
  height: number
): Promise<void> {
  for (const item of locators) {
    const visible = await item.locator.isVisible().catch(() => false);
    if (!visible) continue;
    const box = await item.locator.boundingBox();
    if (!box || box.width <= 0 || box.height <= 0) continue;
    expect(
      box.x,
      `"${item.label}" left edge ${box.x} < 0`
    ).toBeGreaterThanOrEqual(-1);
    expect(
      box.y,
      `"${item.label}" top edge ${box.y} < 0`
    ).toBeGreaterThanOrEqual(-1);
    expect(
      box.x + box.width,
      `"${item.label}" right edge ${box.x + box.width} > ${width}`
    ).toBeLessThanOrEqual(width + 1);
    expect(
      box.y + box.height,
      `"${item.label}" bottom edge ${box.y + box.height} > ${height}`
    ).toBeLessThanOrEqual(height + 1);
  }
}

async function assertNoOverlapBetweenLocators(
  hudLocators: Array<{ label: string; locator: Locator }>,
  chromeLocators: Array<{ label: string; locator: Locator }>
): Promise<void> {
  for (const hud of hudLocators) {
    const hudVisible = await hud.locator.isVisible().catch(() => false);
    if (!hudVisible) continue;
    const hudBox = await hud.locator.boundingBox();
    if (!hudBox || hudBox.width <= 0 || hudBox.height <= 0) continue;

    for (const chrome of chromeLocators) {
      const chromeVisible = await chrome.locator.isVisible().catch(() => false);
      if (!chromeVisible) continue;
      const chromeBox = await chrome.locator.boundingBox();
      if (!chromeBox || chromeBox.width <= 0 || chromeBox.height <= 0) continue;

      expect(
        boxesOverlap(hudBox, chromeBox),
        `Expected zero AABB overlap on mobile 390x844 between "${hud.label}" (${JSON.stringify(
          hudBox
        )}) and "${chrome.label}" (${JSON.stringify(chromeBox)})`
      ).toBe(false);
    }
  }
}

function getMobileChromeLocators(page: Page): Array<{ label: string; locator: Locator }> {
  return [
    { label: 'super-nav', locator: page.locator('header').first() },
    { label: 'time-controls-panel', locator: page.getByTestId('time-controls-panel') },
    { label: 'mobile-zoom-controls', locator: page.getByTestId('mobile-zoom-controls') },
  ];
}

test.describe('Waves 52..63: Spacecraft Interiors, EDL Descent, Cryo-Ocean & JWST Retrieval, Multi-Messenger, Comet 67P & Bolide, Copilot 2.0 & Almanac 2065', () => {
  test('R1/R7/R8: Spacecraft Interiors (ISS 7-Window Cupola shutter lock + JWST TMA MIRI Strehl)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    // Launch ISS Cupola via TargetHUD contextual CTA
    const spacecraftBtn = page.getByTestId('spacecraft-menu-btn');
    await spacecraftBtn.scrollIntoViewIfNeeded();
    await spacecraftBtn.click();
    await page.getByRole('button', { name: /ISS Space Station|Trạm Vũ Trụ ISS/i }).click();

    const issCta = page.getByTestId('target-launch-iss-cupola');
    await issCta.scrollIntoViewIfNeeded();
    await expect(issCta).toBeVisible({ timeout: 8000 });
    await issCta.click();

    const hud = page.getByTestId('spacecraft-hud');
    await expect(hud).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('cupola-groundtrack-readout')).toContainText('51.6°');
    await expect(page.getByTestId('cupola-groundtrack-readout')).toContainText('92.9 min');
    await expect(page.getByTestId('cupola-canadarm-readout')).toBeVisible();

    await setRangeInputValue(page.getByTestId('cupola-focal-slider'), '200');
    await expect(page.getByTestId('cupola-fov-readout')).toContainText('200 mm');

    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (!isDesktop) {
      const topBar = hud.locator('> div').nth(0);
      const bottomDock = hud.locator('> div').nth(1);
      await assertWithinViewport(
        [
          { label: 'spacecraft-hud-top', locator: topBar },
          { label: 'spacecraft-hud-dock', locator: bottomDock },
        ],
        390,
        844
      );
      await assertNoOverlapBetweenLocators(
        [
          { label: 'spacecraft-hud-top', locator: topBar },
          { label: 'spacecraft-hud-dock', locator: bottomDock },
        ],
        getMobileChromeLocators(page)
      );
      await assertNoOverlapBetweenLocators(
        [{ label: 'spacecraft-hud-top', locator: topBar }],
        [{ label: 'spacecraft-hud-dock', locator: bottomDock }]
      );
    }

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'iss_cupola_7window_earth.png'),
      });
    }

    // R1.b (neg): Close all 7 shutters -> capture button locked & badge shown
    const shutterAllBtn = page.getByTestId('cupola-shutter-toggle-all');
    await shutterAllBtn.scrollIntoViewIfNeeded();
    await shutterAllBtn.click();
    await expect(page.getByTestId('cupola-capture-locked-badge')).toBeVisible();
    await expect(page.getByTestId('cupola-capture-btn')).toBeDisabled();

    // Reopen shutters & capture nadir photo
    await shutterAllBtn.click();
    await expect(page.getByTestId('cupola-capture-btn')).toBeEnabled();
    await page.getByTestId('cupola-capture-btn').click();
    await expect(page.getByTestId('cupola-last-snapshot')).toBeVisible();

    // R1.a: Switch to JWST TMA optical bench -> MIRI 6.7 K + Strehl co-phase >=0.90 vs 500 nm <0.45
    await page.getByTestId('submode-jwst-tma').click();
    const miriBtn = page.getByTestId('jwst-instrument-miri');
    await miriBtn.scrollIntoViewIfNeeded();
    await miriBtn.click();
    await expect(page.getByTestId('jwst-kapton-thermal-readout')).toContainText('383 K');
    await expect(page.getByTestId('jwst-kapton-thermal-readout')).toContainText('6.7 K');

    await page.getByTestId('jwst-autophase-btn').click();
    const strehlAligned = parseFloat(
      (await page.getByTestId('jwst-strehl-readout').innerText()).trim()
    );
    expect(strehlAligned).toBeGreaterThanOrEqual(0.9);

    await page.getByTestId('jwst-perturb-btn').click();
    const strehlPerturbed = parseFloat(
      (await page.getByTestId('jwst-strehl-readout').innerText()).trim()
    );
    expect(strehlPerturbed).toBeLessThan(0.45);

    await waitAnimationFrames(page, 16);
    await assertWebGLAndFrameAdvance(page);

    await page.getByTestId('exit-spacecraft-btn').click();
    await expect(hud).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('R2/R7/R8: EDL Descent (Lunar Manual Crash Guard + Mars Skycrane Autopilot & TRN + 1-Click Mars Surface Handoff)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    // Launch EDL Descent from Mars TargetHUD contextual CTA
    await selectPlanetViaMenu(page, /Sao Hỏa|Mars/i);
    await page.waitForTimeout(1000);
    const marsEdlCta = page.getByTestId('target-launch-edl-descent');
    await marsEdlCta.scrollIntoViewIfNeeded();
    await expect(marsEdlCta).toBeVisible({ timeout: 8000 });
    await marsEdlCta.click();

    const edlHud = page.getByTestId('edl-hud');
    await expect(edlHud).toBeVisible({ timeout: 15000 });

    if (!isDesktop) {
      await assertWithinViewport([{ label: 'edl-hud', locator: edlHud }], 390, 844);
      await assertNoOverlapBetweenLocators(
        [{ label: 'edl-hud', locator: edlHud }],
        getMobileChromeLocators(page)
      );
    }

    // R2.b (neg): Switch to Lunar PDI, switch to Manual with low 10% throttle -> crash_failed & surface CTA hidden
    await page.getByTestId('edl-scenario-apollo_artemis_lunar').click();
    await page.getByTestId('edl-mode-manual').click();
    await setRangeInputValue(page.getByTestId('edl-throttle-slider'), '10');
    await expect(page.getByTestId('edl-outcome-badge')).toContainText(
      /Crash Failed|Va chạm thất bại/i,
      { timeout: 25000 }
    );
    await expect(page.getByTestId('edl-enter-surface-btn')).toHaveCount(0);

    // R2.a: Switch back to Mars Skycrane EDL autopilot -> wait through entry/chute/TRN/bridle -> safe touchdown
    await page.getByTestId('edl-scenario-mars_skycrane_edl').click();
    await page.getByTestId('edl-mode-autopilot').click();
    await page.getByTestId('edl-reset-btn').click();

    const enterSurfaceBtn = page.getByTestId('edl-enter-surface-btn');
    await expect(enterSurfaceBtn).toBeVisible({ timeout: 75000 });
    await expect(page.getByTestId('edl-outcome-badge')).toContainText(
      /Landed Safe|Hạ cánh an toàn/i
    );

    await waitAnimationFrames(page, 20);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'mars_skycrane_edl_trn.png'),
      });
    }

    // 1-click surface transition to Mars
    await enterSurfaceBtn.click();
    await expect(edlHud).toHaveCount(0);
    await expect(page.getByTestId('surface-takeoff-btn')).toBeVisible({
      timeout: 15000,
    });
    await waitAnimationFrames(page, 16);
    expect(errors).toEqual([]);
  });

  test('R3/R7/R8: Subsurface Cryo-Ocean (Europa Hydrobot 350°C Vent & 1-200 amu Mass Spec + JWST K2-18b DMS Retrieval)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    await openMegaHubAndLaunch(page, 'nav-subsurface-cryo-ocean');

    const hud = page.getByTestId('subsurface-cryo-ocean-hud');
    await expect(hud).toBeVisible({ timeout: 15000 });

    // Switch worlds cleanly (F1 GPU disposal check), then select Europa, dive Hydrobot to 350°C vent
    await page.getByTestId('cryo-world-enceladus').click();
    await waitAnimationFrames(page, 12);
    await assertWebGLAndFrameAdvance(page);
    await waitAnimationFrames(page, 12);
    await page.getByTestId('cryo-world-europa').click();
    await waitAnimationFrames(page, 12);
    await assertWebGLAndFrameAdvance(page);
    await page.getByTestId('cryo-dive-vent-btn').click();
    await waitAnimationFrames(page, 24);
    await expect(page.getByTestId('cryo-vent-temp')).toContainText('350');

    const bioticBtn = page.getByTestId('cryo-preset-biotic');
    await bioticBtn.scrollIntoViewIfNeeded();
    await bioticBtn.click();
    const massSpecChart = page.getByTestId('mass-spec-chart');
    await expect(massSpecChart).toBeVisible();
    await expect(massSpecChart).toContainText('Gly(75)');
    await expect(massSpecChart).toContainText('Ala(89)');

    await waitAnimationFrames(page, 20);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (!isDesktop) {
      await assertWithinViewport([{ label: 'subsurface-cryo-ocean-hud', locator: hud }], 390, 844);
      await assertNoOverlapBetweenLocators(
        [{ label: 'subsurface-cryo-ocean-hud', locator: hud }],
        getMobileChromeLocators(page)
      );
    }

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'europa_cryo_ocean_hydrobot_ms.png'),
      });
    }

    // Switch to JWST Transmission Retrieval -> K2-18b -> DMS toggle updates chi-squared & keeps WebGL stage alive (F1+F2)
    await page.getByTestId('cryo-submode-retrieval').click();
    await page.getByTestId('exo-target-k2_18b').click();
    await expect(page.getByTestId('jwst-spectrum-chart')).toBeVisible();
    await waitAnimationFrames(page, 20);
    await assertWebGLAndFrameAdvance(page);

    const chiBefore = (await page.getByTestId('retrieval-chisquared').innerText()).trim();
    const dmsBtn = page.getByTestId('mol-toggle-DMS');
    await dmsBtn.scrollIntoViewIfNeeded();
    await dmsBtn.click();
    const chiAfter = (await page.getByTestId('retrieval-chisquared').innerText()).trim();
    expect(chiAfter).not.toBe(chiBefore);
    await dmsBtn.click();

    await page.getByTestId('exit-cryo-ocean-btn').click();
    await expect(hud).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('R4/R7/R8: Multi-Messenger Astrophysics (EHT 9-Dish 64x64 CLEAN + <2 Warning + GW170817 NGC 4993 + IceCube 5,160 DOMs)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    await openMegaHubAndLaunch(page, 'nav-multi-messenger');

    const hud = page.getByTestId('multimessenger-hud');
    await expect(hud).toBeVisible({ timeout: 15000 });

    // EHT M87* 9-station 64x64 CLEAN
    await page.getByTestId('eht-target-m87').click();
    await expect(page.getByTestId('eht-baseline-count')).toContainText('36');
    await expect(page.getByTestId('eht-baseline-count')).toContainText('(9/9)');
    const cleanCanvas = page.getByTestId('eht-clean-canvas');
    await expect(cleanCanvas).toBeVisible();
    const cleanNonZero = await cleanCanvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx) return 0;
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let cnt = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] + d[i + 1] + d[i + 2] > 20) cnt += 1;
      }
      return cnt;
    });
    expect(cleanNonZero).toBeGreaterThan(200);

    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (!isDesktop) {
      await assertWithinViewport([{ label: 'multimessenger-hud', locator: hud }], 390, 844);
      await assertNoOverlapBetweenLocators(
        [{ label: 'multimessenger-hud', locator: hud }],
        getMobileChromeLocators(page)
      );
    }

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'eht_vlbi_m87_clean_polarized.png'),
      });
    }

    // R4.a: Toggle off ALMA & SPT -> baselines drop to 21 (7/9)
    await page.getByTestId('eht-station-ALMA').click();
    await page.getByTestId('eht-station-SPT').click();
    await expect(page.getByTestId('eht-baseline-count')).toContainText('21');
    await expect(page.getByTestId('eht-baseline-count')).toContainText('(7/9)');

    // R4.b (neg): Clear stations -> 0 baselines + insufficient baseline warning
    await hud.getByRole('button', { name: /Tắt hết|Clear/i }).click();
    await expect(page.getByTestId('eht-baseline-count')).toContainText('0');
    await expect(page.getByTestId('eht-insufficient-baseline-warning')).toBeVisible();
    await hud.getByRole('button', { name: /Bật hết|All 9/i }).click();

    // GW Sky Triangulation: GW170817 -> NGC 4993 + detector sky area reduction
    await page.getByTestId('mm-tab-gw').click();
    await page.getByTestId('gw-event-GW170817').click();
    await expect(page.getByTestId('gw-ngc4993-card')).toContainText('NGC 4993');
    const areaAll = parseFloat((await page.getByTestId('gw-sky-area').innerText()).trim());
    await page.getByTestId('gw-detector-VIRGO').click();
    const areaTwo = parseFloat((await page.getByTestId('gw-sky-area').innerText()).trim());
    expect(areaTwo).toBeGreaterThan(areaAll);

    // IceCube 5,160 DOMs
    await page.getByTestId('mm-tab-icecube').click();
    await expect(page.getByTestId('icecube-dom-count')).toContainText('5,160');
    await page.getByTestId('icecube-preset-TXS_0506_056').click();

    await page.getByTestId('multimessenger-exit-btn').click();
    await expect(hud).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('R5/R7/R8: Comet 67P Sunlit Jets & Philae 3-Bounce + Meteor Stream + Chelyabinsk Bolide Airburst (27..32 km)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    await openMegaHubAndLaunch(page, 'nav-comet-bolide');

    const hud = page.getByTestId('comet-bolide-hud');
    await expect(hud).toBeVisible({ timeout: 15000 });

    // 1. Comet 67P + Philae drop
    await page.getByTestId('cb-comet-preset-67p').click();
    await page.getByTestId('cb-philae-drop-btn').click();
    await waitAnimationFrames(page, 28);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (!isDesktop) {
      const topBar = hud.locator('> div').nth(0);
      const bottomDock = hud.locator('> div').nth(1);
      await assertWithinViewport(
        [
          { label: 'comet-bolide-top', locator: topBar },
          { label: 'comet-bolide-dock', locator: bottomDock },
        ],
        390,
        844
      );
      await assertNoOverlapBetweenLocators(
        [
          { label: 'comet-bolide-top', locator: topBar },
          { label: 'comet-bolide-dock', locator: bottomDock },
        ],
        getMobileChromeLocators(page)
      );
      await assertNoOverlapBetweenLocators(
        [{ label: 'comet-bolide-top', locator: topBar }],
        [{ label: 'comet-bolide-dock', locator: bottomDock }]
      );
    }

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'comet_67p_jets_bolide_airburst.png'),
      });
    }

    // 2. Meteoroid Stream (Perseids)
    await page.getByTestId('cb-tab-stream').click();
    await page.getByTestId('cb-stream-perseids').click();
    await expect(page.getByTestId('cb-stream-zhr')).toBeVisible();

    // 3. Bolide Atmospheric Entry (Chelyabinsk 27..32 km airburst)
    await page.getByTestId('cb-tab-bolide').click();
    await page.getByTestId('cb-bolide-preset-chelyabinsk').click();
    await expect(page.getByTestId('cb-bolide-lightcurve-chart')).toBeVisible();
    await expect(page.getByTestId('cb-bolide-altitude-chart')).toBeVisible();

    const airburstText = (await page.getByTestId('cb-airburst-alt').innerText()).trim();
    const airburstKm = parseFloat(airburstText);
    expect(airburstKm).toBeGreaterThanOrEqual(27);
    expect(airburstKm).toBeLessThanOrEqual(32);

    await waitAnimationFrames(page, 16);
    await assertWebGLAndFrameAdvance(page);

    await page.getByTestId('cb-exit-btn').click();
    await expect(hud).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('R6/R8: Copilot 2.0 Offline Physics + Almanac 2020-2065 + CosmicPassport Badges & >=28 Quiz + #cosmos=v1. Roundtrip', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    // 1. Copilot 2.0 via Experience Hub -> TARS
    const expBtn = page.getByTestId('experience-hub-btn');
    await expBtn.scrollIntoViewIfNeeded();
    await expBtn.click();
    const megaHub = page.getByTestId('experiences-dropdown-menu');
    await expect(megaHub).toBeVisible({ timeout: 8000 });
    const tarsItem = megaHub.getByRole('button', { name: /TARS Copilot/i });
    await tarsItem.scrollIntoViewIfNeeded();
    await tarsItem.click();

    const chatInput = page.getByTestId('tars-chat-input');
    await expect(chatInput).toBeVisible({ timeout: 8000 });
    await chatInput.fill('What is the escape velocity of Earth?');
    await page.getByTestId('tars-chat-send').click();
    const chatHistory = page.getByTestId('tars-chat-history');
    await expect(chatHistory).toBeVisible();
    await expect(chatHistory).toContainText(/11\.1|km\/s|escape/i);

    await page.keyboard.press('Escape');
    await expect(chatInput).toHaveCount(0);

    // 2. CosmicPassportModal: Badges + 2020-2065 Almanac + >=28 Quiz
    await openMegaHubAndLaunch(page, 'nav-cosmic-passport');
    const passportModal = page.getByTestId('cosmic-passport-modal');
    await expect(passportModal).toBeVisible({ timeout: 8000 });

    if (!isDesktop) {
      await assertWithinViewport(
        [{ label: 'cosmic-passport-modal', locator: passportModal.locator('> div').first() }],
        390,
        844
      );
    }

    const badgesGrid = page.getByTestId('passport-badges-grid');
    await badgesGrid.scrollIntoViewIfNeeded();
    await expect(badgesGrid).toBeVisible();
    const badgeCount = await badgesGrid.locator('[data-testid^="passport-badge-"]').count();
    expect(badgeCount).toBeGreaterThanOrEqual(7);

    // Almanac 2020-2065 tab: check Halley 2061 event
    await page.getByTestId('passport-tab-almanac').click();
    await expect(passportModal).toContainText('2020–2065');
    await expect(passportModal).toContainText(/2061/);

    // Quiz tab: check >=28 questions (1/30)
    await page.getByTestId('passport-tab-quiz').click();
    const quizCounterText = await passportModal.innerText();
    const matchTotal = quizCounterText.match(/\d+\s*\/\s*(\d+)/);
    expect(matchTotal).not.toBeNull();
    expect(Number(matchTotal?.[1] ?? 0)).toBeGreaterThanOrEqual(28);

    // Switch back to Passport tab for clean composite visual inspection screenshot
    await page.getByTestId('passport-tab-passport').click();
    await waitAnimationFrames(page, 12);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'copilot2_almanac_2065_passport.png'),
      });
    }

    await page.keyboard.press('Escape');
    await expect(passportModal).toHaveCount(0);

    // 3. #cosmos=v1. roundtrip: Enter subsurface_cryo_ocean -> Enceladus -> open AstroStoryStudio -> capture hash -> reload with hash
    await openMegaHubAndLaunch(page, 'nav-subsurface-cryo-ocean');
    const cryoHud = page.getByTestId('subsurface-cryo-ocean-hud');
    await expect(cryoHud).toBeVisible({ timeout: 15000 });
    await page.getByTestId('cryo-world-enceladus').click();
    await waitAnimationFrames(page, 12);
    await assertWebGLAndFrameAdvance(page);

    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k');
    const paletteInput = page.getByPlaceholder(/Search celestial bodies|Tìm kiếm thiên thể/i);
    await expect(paletteInput).toBeVisible({ timeout: 5000 });
    await paletteInput.fill('#cosmos');
    await page.keyboard.press('Enter');

    const studioModal = page.getByTestId('astro-story-studio-modal');
    await expect(studioModal).toBeVisible({ timeout: 8000 });
    const hashValue = await page.getByTestId('studio-hash-output').inputValue();
    expect(hashValue.startsWith('#cosmos=v1.')).toBe(true);

    await page.getByTestId('close-story-studio-btn').click();
    if (await cryoHud.isVisible().catch(() => false)) {
      await page.getByTestId('exit-cryo-ocean-btn').click();
      await expect(cryoHud).toHaveCount(0);
    }

    // Apply #cosmos=v1. hash into a fresh page load and verify restoration
    await page.goto(`/${hashValue}`);
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main[data-cinema-ibl="ready"]')).toBeVisible({ timeout: 30000 });
    await dismissOnboardingIfVisible(page);
    await expect(page.getByTestId('subsurface-cryo-ocean-hud')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('cryo-world-enceladus')).toHaveAttribute(
      'class',
      /border-cyan-400/
    );

    expect(errors).toEqual([]);
  });
});
