import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR =
  '/Users/VanAnh/WorkSpace/Personal/universe-engine/.tmp/task-report/waves40-to-51';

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
  const metrics = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) {
      return { hasCanvas: false, width: 0, height: 0, fps: 0, contextLost: true };
    }
    const rect = canvas.getBoundingClientRect();
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    const contextLost = gl ? gl.isContextLost() : false;

    await new Promise<void>((resolve) => {
      let warmup = 0;
      const warm = () => {
        warmup += 1;
        if (warmup >= 8) {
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
  await waitAnimationFrames(page, 20);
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

async function zoomOrbit(
  page: Page,
  isDesktop: boolean,
  steps = 3,
  deltaY = -160
): Promise<void> {
  const cx = isDesktop ? 540 : 195;
  const cy = isDesktop ? 450 : 320;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, deltaY);
    await page.waitForTimeout(55);
  }
  await waitAnimationFrames(page, 20);
}

async function orbitDrag(
  page: Page,
  isDesktop: boolean,
  dx: number,
  dy: number
): Promise<void> {
  const cx = isDesktop ? 540 : 195;
  const cy = isDesktop ? 450 : 320;
  await page.mouse.move(cx, cy);
  await page.mouse.down({ button: 'left' });
  await page.mouse.move(cx + dx, cy + dy, { steps: 12 });
  await page.mouse.up({ button: 'left' });
  await waitAnimationFrames(page, 20);
}

function boxesOverlap(a: BoxRect, b: BoxRect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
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
    { label: 'galaxy-zoom-laniakea-btn', locator: page.getByTestId('galaxy-zoom-laniakea-btn') },
    { label: 'mobile-zoom-controls', locator: page.getByTestId('mobile-zoom-controls') },
  ];
}

test.describe('Waves 40..51: Heliophysics, Milky Way 14-Landmark Atlas, 5 Exoplanet Systems, Sky Precession & Messier, Earth Observatories & Slingshot/WebXR', () => {
  test('Pillar 1 (R1/R2): Sun 6 channels, 22y Hale cycle, 90° 4-zone cutaway + p-mode + Parker Spiral', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);

    await selectPlanetViaMenu(page, /Mặt Trời|Sun/i);
    await page.waitForTimeout(2200);

    const targetHud = page.getByTestId('target-hud-scroll');
    const helioPanel = page.getByTestId('sun-heliophysics-panel');
    await helioPanel.scrollIntoViewIfNeeded();
    await expect(helioPanel).toBeVisible();

    // Verify all 6 SDO/HMI wavelength channels exist
    for (const ch of [
      'continuum_6173',
      'aia_171',
      'aia_193',
      'aia_304',
      'aia_131',
      'hmi_magnetogram',
    ]) {
      await expect(page.getByTestId(`solar-channel-${ch}`)).toBeVisible();
    }

    // Select HMI Magnetogram + solarCycleYear = 15 (reversed Hale polarity −B) + 90° cutaway + l6_m4 p-mode + Parker Spiral
    const hmiBtn = page.getByTestId('solar-channel-hmi_magnetogram');
    await hmiBtn.scrollIntoViewIfNeeded();
    await hmiBtn.click();

    await setRangeInputValue(page.getByTestId('solar-cycle-year-slider'), '15');
    await expect(helioPanel).toContainText('15.0 yr');
    await expect(helioPanel).toContainText(/−B|-B/);

    const cut90Btn = page.getByTestId('solar-cutaway-90-btn');
    await cut90Btn.scrollIntoViewIfNeeded();
    await cut90Btn.click();

    const pModeBtn = page.getByTestId('solar-pmode-l6_m4');
    await pModeBtn.scrollIntoViewIfNeeded();
    await pModeBtn.click();

    const parkerBtn = page.getByTestId('parker-spiral-toggle');
    await parkerBtn.scrollIntoViewIfNeeded();
    await parkerBtn.click();
    await expect(parkerBtn).toHaveAttribute('aria-pressed', 'true');

    // Verify solarWindSpeedKms adjustment (350 -> 750)
    const windSlider = page.getByTestId('solar-wind-speed-slider');
    await setRangeInputValue(windSlider, '350');
    await expect(helioPanel).toContainText('350 km/s');
    await setRangeInputValue(windSlider, '750');
    await expect(helioPanel).toContainText('750 km/s');

    // Frame Sun cutaway & Parker spiral cleanly
    await orbitDrag(page, isDesktop, 130, -25);
    await zoomOrbit(page, isDesktop, 2, 180);
    await waitAnimationFrames(page, 24);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'sun_90_hmi_cutaway_parker.png'),
      });
    }

    // Also verify R1.b negative case: solarCutawayAngleDeg = 0° restores non-cutaway mode
    const cut0Btn = page.getByTestId('solar-cutaway-0-btn');
    await cut0Btn.scrollIntoViewIfNeeded();
    await cut0Btn.click();
    await expect(targetHud).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Pillar 2 (R3/R4/R8.a): Galaxy 14 landmarks + Alpha Centauri -> Exoplanet Atlas + J1407b Doppler/Transit', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    // 1. Enter GALAXY mode via SuperNav
    const galaxyBtn = page.getByTitle(/Thiên Hà|Galaxy/i);
    await galaxyBtn.scrollIntoViewIfNeeded();
    await galaxyBtn.click();

    const galaxyHud = page.getByTestId('galaxy-atlas-hud');
    await expect(galaxyHud).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('galaxy-zoom-laniakea-btn')).toBeVisible({ timeout: 15000 });

    // Verify 14 landmarks, 4 spiral arms & 4-10 kpc habitable zone
    await expect(galaxyHud.locator('[data-testid^="galaxy-landmark-btn-"]')).toHaveCount(14);
    await expect(galaxyHud).toContainText(/4[–-]10 kpc/i);
    await expect(galaxyHud).toContainText(/4 nhánh|4 Spiral Arms/i);

    if (!isDesktop) {
      await assertNoOverlapBetweenLocators(
        [{ label: 'galaxy-atlas-hud', locator: galaxyHud }],
        getMobileChromeLocators(page)
      );
    } else {
      const laniakeaBtn = page.getByTestId('galaxy-zoom-laniakea-btn');
      const timeControls = page.getByTestId('time-controls-panel');
      await assertNoOverlapBetweenLocators(
        [{ label: 'galaxy-zoom-laniakea-btn', locator: laniakeaBtn }],
        [
          { label: 'time-controls-panel', locator: timeControls },
          { label: 'galaxy-atlas-hud', locator: galaxyHud },
        ]
      );
      const lBox = await laniakeaBtn.boundingBox();
      const tBox = await timeControls.boundingBox();
      expect(lBox).not.toBeNull();
      expect(tBox).not.toBeNull();
      if (lBox && tBox) {
        const horizGap = Math.max(tBox.x - (lBox.x + lBox.width), lBox.x - (tBox.x + tBox.width));
        const vertGap = Math.max(tBox.y - (lBox.y + lBox.height), lBox.y - (tBox.y + tBox.height));
        expect(Math.max(horizGap, vertGap)).toBeGreaterThanOrEqual(8);
      }
    }

    // Select Alpha Centauri landmark & verify 4.37 ly
    const alphaBtn = page.getByTestId('galaxy-landmark-btn-alpha_centauri');
    await alphaBtn.scrollIntoViewIfNeeded();
    await alphaBtn.click();

    await expect(page.getByTestId('galaxy-atlas-dossier')).toBeVisible();
    await expect(page.getByTestId('galaxy-atlas-distance')).toContainText('4.37 ly');

    // Wait for Galaxy fade-in (galaxyBlend >= 0.8) and render frames
    await page.waitForTimeout(1600);
    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'galaxy_14_landmarks.png'),
      });
    }

    // 2. Click enter button -> verify Exoplanet Atlas opens on Alpha Centauri
    const enterBtn = page.getByTestId('galaxy-atlas-enter-btn');
    await enterBtn.scrollIntoViewIfNeeded();
    await enterBtn.click();

    const exoHud = page.getByTestId('exoplanet-systems-hud');
    await expect(exoHud).toBeVisible({ timeout: 15000 });
    await expect(exoHud).toContainText(/Alpha Centauri/i);
    await expect(exoHud).toContainText(/4\.37/);

    if (!isDesktop) {
      await assertNoOverlapBetweenLocators(
        [
          { label: 'exoplanet-systems-hud-top', locator: exoHud.locator('> div').nth(0) },
          { label: 'exoplanet-systems-hud-dock', locator: exoHud.locator('> div').nth(1) },
        ],
        getMobileChromeLocators(page)
      );
    }

    // 3. Switch to J1407b system -> verify 37 rings, 0.4 AU moon gap, Doppler (Hα, Na D) & Transit light curve
    const j1407Btn = page.getByTestId('exoplanet-system-j1407_system');
    await j1407Btn.scrollIntoViewIfNeeded();
    await j1407Btn.click();

    await expect(exoHud).toContainText(/J1407/);
    await expect(exoHud).toContainText(/37/);
    await expect(exoHud).toContainText(/0[.,]4 AU/i);
    await expect(exoHud).toContainText(/Hα/);
    await expect(exoHud).toContainText(/Na D/);

    const dopplerChart = page.getByTestId('exoplanet-doppler-chart');
    const transitChart = page.getByTestId('exoplanet-transit-chart');
    await expect(dopplerChart).toBeVisible();
    await expect(transitChart).toBeVisible();
    const dopplerPoints = await dopplerChart.locator('polyline').getAttribute('points');
    const transitPoints = await transitChart.locator('polyline').getAttribute('points');
    expect((dopplerPoints ?? '').length).toBeGreaterThan(20);
    expect((transitPoints ?? '').length).toBeGreaterThan(20);

    await page.waitForTimeout(700);
    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'exoplanet_j1407b_spectrograph.png'),
      });
    }

    await page.getByTestId('exoplanet-atlas-exit-btn').click();
    await expect(exoHud).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Pillar 3 (R5/R6/R8.a): Sky Equatorial Grid + 25,772y Precession to Vega + Messier M31 + Earth ALMA Observatory & Orbits', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    // 1. Select Earth & configure Sky Controls (Equatorial Grid + Precession Trail + scrub 2000 -> 14000)
    await selectPlanetViaMenu(page, /Trái Đất|Earth/i);
    await page.waitForTimeout(2200);

    const skyPanel = page.getByTestId('sky-controls-panel');
    await skyPanel.scrollIntoViewIfNeeded();
    await expect(skyPanel).toBeVisible();

    const eqBtn = page.getByTestId('sky-coord-grid-equatorial');
    await eqBtn.scrollIntoViewIfNeeded();
    await eqBtn.click();

    const trailBtn = page.getByTestId('precession-trail-toggle');
    await trailBtn.scrollIntoViewIfNeeded();
    await trailBtn.click();
    await expect(trailBtn).toHaveAttribute('aria-pressed', 'true');

    await setRangeInputValue(page.getByTestId('precession-year-slider'), '14000');
    await expect(skyPanel).toContainText(/14000/);
    await expect(skyPanel).toContainText(/VEGA/i);

    // 2. Open EarthTelescopeModal & select Messier M31
    const telescopeBtn = page.getByTestId('planet-telescope-btn');
    await telescopeBtn.scrollIntoViewIfNeeded();
    await telescopeBtn.click();

    const telescopeModal = page.getByTestId('earth-telescope-modal');
    await expect(telescopeModal).toBeVisible({ timeout: 8000 });

    const m31Btn = telescopeModal.getByTestId('telescope-target-M31');
    await m31Btn.scrollIntoViewIfNeeded();
    await m31Btn.click();

    await expect(telescopeModal).toContainText(/M31/);
    await expect(telescopeModal).toContainText(/Andromeda|Tiên Nữ/i);
    await expect(telescopeModal).toContainText(/#31/);

    const opticalCanvas = telescopeModal.getByTestId('telescope-optical-canvas');
    await expect(opticalCanvas).toBeVisible();
    await waitAnimationFrames(page, 16);

    const m31Metrics = await opticalCanvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx || c.width <= 0 || c.height <= 0) {
        return { ok: false, nonZero: 0, w: c.width, h: c.height };
      }
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let nonZero = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i] + data[i + 1] + data[i + 2] > 45) nonZero += 1;
      }
      return { ok: true, nonZero, w: c.width, h: c.height };
    });
    expect(m31Metrics.ok).toBe(true);
    expect(m31Metrics.w).toBeGreaterThanOrEqual(220);
    expect(m31Metrics.h).toBeGreaterThanOrEqual(220);
    expect(m31Metrics.nonZero).toBeGreaterThan(80);

    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'sky_precession_messier_m31.png'),
      });
    }

    await telescopeModal.getByRole('button', { name: /Đóng|Close/i }).click();
    await expect(telescopeModal).toHaveCount(0);

    // Restore J2000 epoch (2000) before launching Earth Observatory so Polaris (+89.26°) is at current-epoch pole
    await setRangeInputValue(page.getByTestId('precession-year-slider'), '2000');
    await expect(skyPanel).toContainText(/POLARIS/i);

    // 3. Enable Earth Orbital Pass on Earth, then launch Earth Observatory Lab -> Atacama ALMA
    const orbitalPassToggle = page.getByTestId('show-earth-orbital-pass-toggle');
    await orbitalPassToggle.scrollIntoViewIfNeeded();
    await orbitalPassToggle.click();
    await expect(orbitalPassToggle).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('earth-orbit-shell-iss')).toBeVisible();

    const obsLaunchBtn = page.getByTestId('earth-observatory-launch-btn');
    await obsLaunchBtn.scrollIntoViewIfNeeded();
    await obsLaunchBtn.click();

    const obsHud = page.getByTestId('earth-observatory-hud');
    await expect(obsHud).toBeVisible({ timeout: 15000 });

    const almaBtn = page.getByTestId('observatory-site-atacama_alma');
    await almaBtn.scrollIntoViewIfNeeded();
    await almaBtn.click();

    await expect(obsHud).toContainText(/23\.02° S/);

    const nightZenithBtn = page.getByTestId('observatory-night-zenith-btn');
    await nightZenithBtn.scrollIntoViewIfNeeded();
    await nightZenithBtn.click();

    const visibleTargets = page.getByTestId('observatory-visible-targets');
    await expect(visibleTargets).toContainText(/Crux|Nam Thập Tự/i);
    await expect(visibleTargets).toContainText(/Galactic Center|Tâm Ngân Hà/i);

    const polarisStatus = page.getByTestId('observatory-polaris-status');
    const polarisText = await polarisStatus.innerText();
    expect(polarisText).toMatch(/-\d+\.\d+°/);
    expect(polarisText).toMatch(/Below horizon|Dưới chân trời/i);

    if (!isDesktop) {
      await assertNoOverlapBetweenLocators(
        [
          { label: 'earth-observatory-hud-top', locator: obsHud.locator('> div').nth(0) },
          { label: 'earth-observatory-hud-dock', locator: obsHud.locator('> div').nth(1) },
        ],
        getMobileChromeLocators(page)
      );
    }

    // Filter orbital shells & restore all
    await page.getByTestId('orbit-shell-filter-iss').click();
    await expect(obsHud).toContainText(/ΔΩ\/dt/);
    await page.getByTestId('orbit-shell-filter-all').click();

    await page.waitForTimeout(700);
    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'earth_alma_observatory_orbits.png'),
      });
    }

    await page.getByTestId('earth-observatory-exit-btn').click();
    await expect(obsHud).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Pillar 4 (R7/R8.a): Mission Planner Slingshot Voyager 2, Altitude Δv & Collision Guard + WebXR Tabletop Preview', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);

    // 1. Open Mission Planner -> Slingshot Tab -> Voyager 2
    const spacecraftBtn = page.getByTestId('spacecraft-menu-btn');
    await spacecraftBtn.scrollIntoViewIfNeeded();
    await spacecraftBtn.click();
    await page.getByTestId('nav-hohmann-planner').click();

    const missionHud = page.getByTestId('mission-planner-hud');
    await expect(missionHud).toBeVisible({ timeout: 10000 });

    const slingshotTabBtn = page.getByTestId('planner-tab-slingshot');
    await slingshotTabBtn.scrollIntoViewIfNeeded();
    await slingshotTabBtn.click();
    await expect(page.getByTestId('slingshot-panel')).toBeVisible();

    if (!isDesktop) {
      await assertNoOverlapBetweenLocators(
        [{ label: 'mission-planner-hud', locator: missionHud }],
        getMobileChromeLocators(page)
      );
    }

    const voyager2Btn = page.getByTestId('slingshot-preset-voyager_2');
    await voyager2Btn.scrollIntoViewIfNeeded();
    await voyager2Btn.click();

    const altSlider = page.getByTestId('slingshot-altitude-slider');

    // Verify altitude 10 -> 4 increases Δv gain & turning angle
    await setRangeInputValue(altSlider, '10');
    const turnAt10 = parseFloat((await page.getByTestId('slingshot-turn-angle').innerText()) || '0');
    const dvAt10 = parseFloat(
      ((await page.getByTestId('slingshot-dv-gain').innerText()) || '0').replace(/[^0-9.-]/g, '')
    );

    await setRangeInputValue(altSlider, '4');
    const turnAt4 = parseFloat((await page.getByTestId('slingshot-turn-angle').innerText()) || '0');
    const dvAt4 = parseFloat(
      ((await page.getByTestId('slingshot-dv-gain').innerText()) || '0').replace(/[^0-9.-]/g, '')
    );

    expect(turnAt4).toBeGreaterThan(turnAt10);
    expect(dvAt4).toBeGreaterThan(dvAt10);

    // Verify < 1.05 Rp triggers collision warning & blocks launch
    await setRangeInputValue(altSlider, '0.95');
    await expect(page.getByTestId('slingshot-collision-warning')).toBeVisible();
    const blockedBtn = page.getByTestId('slingshot-launch-blocked');
    await expect(blockedBtn).toBeVisible();
    await expect(blockedBtn).toBeDisabled();

    // Reset back to safe 4 Rp and assert WebGL FPS >= 15 with Voyager 2 Slingshot overlay active
    await setRangeInputValue(altSlider, '4');
    await expect(page.getByTestId('slingshot-launch-ready')).toBeVisible();
    await expect(page.getByTestId('slingshot-collision-warning')).toHaveCount(0);
    await waitAnimationFrames(page, 20);
    await assertWebGLAndFrameAdvance(page);

    // 2. Enable WebXR Desktop Tabletop Preview via WebXR HUD
    const expBtn = page.getByTestId('experience-hub-btn');
    await expBtn.scrollIntoViewIfNeeded();
    await expBtn.click();
    const megaHub = page.getByTestId('experiences-dropdown-menu');
    await expect(megaHub).toBeVisible({ timeout: 8000 });
    const webXrNav = page.getByTestId('nav-webxr-spatial');
    await webXrNav.scrollIntoViewIfNeeded();
    await webXrNav.click();

    const webXrHud = page.getByTestId('webxr-spatial-hud');
    await expect(webXrHud).toBeVisible({ timeout: 8000 });
    const tabletopToggle = page.getByTestId('webxr-tabletop-preview-toggle');
    await tabletopToggle.scrollIntoViewIfNeeded();
    await tabletopToggle.click();
    await expect(tabletopToggle).toHaveAttribute('aria-pressed', 'true');

    // Close WebXR modal so the live 3D Tabletop Rig + Voyager 2 Slingshot overlay + MissionPlannerHUD are visible
    await page.keyboard.press('Escape');
    await expect(webXrHud).toHaveCount(0);
    await expect(missionHud).toBeVisible();

    // Allow backdrop-blur modal teardown & tabletop rig switch compositor frame to settle
    await page.waitForTimeout(450);
    await waitAnimationFrames(page, 24);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);
    await assertNoRawTranslationKeys(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'slingshot_voyager2_tabletop.png'),
      });
    }

    // Cleanly disable tabletop preview & exit mission planner
    await page.getByTestId('exit-mission-planner-btn').click();
    await expect(missionHud).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
