import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR =
  '/Users/VanAnh/.gemini/antigravity/brain/6c32c642-0f2e-404e-a032-3ed4610bdac3/screenshots';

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

    // Warm up 2 frames before measuring 1.0s RAF cadence
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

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

async function ensureAccordionOpen(toggle: Locator): Promise<void> {
  await toggle.scrollIntoViewIfNeeded();
  const expanded = await toggle.getAttribute('aria-expanded');
  if (expanded !== 'true') {
    await toggle.click();
  }
}

async function ensureAccordionClosed(toggle: Locator): Promise<void> {
  await toggle.scrollIntoViewIfNeeded();
  const expanded = await toggle.getAttribute('aria-expanded');
  if (expanded === 'true') {
    await toggle.click();
  }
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

test.describe('Waves 27-38: Planetary Ephemeris, Science Optics, Atlas/Surface 2.0, What-If, Compare 3.0 & Grand Tour', () => {
  test('Solar System boot, WebGL >=15 FPS, J2000 Calendar Epoch Bar, Solar Evolution & Planet Science Controls', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);

    // 1. Default Solar System + J2000 Calendar Epoch Bar (1900..2100 & historic preset)
    await selectPlanetViaMenu(page, /Sao Kim|Venus/i);
    const targetHud = page.getByTestId('target-hud-scroll');
    await expect(targetHud).toContainText(/Venus|Sao Kim/i);

    const whatIfToggle = page.getByTestId('planet-whatif-toggle');
    await ensureAccordionOpen(whatIfToggle);

    const epochBtn = page.getByTestId('planet-j2000-epoch-btn');
    await epochBtn.scrollIntoViewIfNeeded();
    await epochBtn.click();
    const epochBar = page.getByTestId('calendar-epoch-bar');
    await expect(epochBar).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('j2000-epoch-toggle')).toBeVisible();

    const yearSlider = page.getByTestId('epoch-year-slider');
    await yearSlider.fill('2050');
    await expect(page.getByTestId('epoch-jd-readout')).toContainText('2050-');

    const grandTour1977 = page.getByTestId('epoch-preset-grand_tour_1977');
    await grandTour1977.scrollIntoViewIfNeeded();
    await grandTour1977.click();
    await expect(page.getByTestId('epoch-jd-readout')).toContainText('1977-08-20');
    await expect(page.getByTestId('epoch-date-input')).toHaveValue('1977-08-20');

    const sl9Preset = page.getByTestId('epoch-preset-sl9_impact_1994');
    await sl9Preset.scrollIntoViewIfNeeded();
    await sl9Preset.click();
    await expect(page.getByTestId('epoch-jd-readout')).toContainText('1994-07-16');
    await expect(page.getByTestId('epoch-date-input')).toHaveValue('1994-07-16');
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w27-j2000-epoch-bar.png') });
    }

    await epochBar
      .getByRole('button', { name: /Đóng thanh lịch J2000|Close J2000 calendar bar/i })
      .click();
    await expect(epochBar).toHaveCount(0);

    // Verify dwarf_pluto J2000 focus & finite light-delay telemetry (F1)
    const planetsMenuBtn = page.getByTestId('planets-menu-btn');
    await planetsMenuBtn.scrollIntoViewIfNeeded();
    await planetsMenuBtn.click();
    const plutoNavBtn = page.getByTestId('nav-dwarf-dwarf_pluto');
    await plutoNavBtn.scrollIntoViewIfNeeded();
    await plutoNavBtn.click();
    await expect(targetHud).toContainText(/Pluto|Diêm Vương/i);
    await expect(page.getByTestId('light-delay-readout')).not.toContainText(/NaN|Infinity/i);
    await selectPlanetViaMenu(page, /Sao Kim|Venus/i);
    await ensureAccordionOpen(whatIfToggle);

    // 2. Solar Evolution 4.6B-year timeline bar
    const evoBtn = page.getByTestId('planet-evolution-btn');
    await evoBtn.scrollIntoViewIfNeeded();
    await evoBtn.click();
    const evoBar = page.getByTestId('solar-evolution-bar');
    await expect(evoBar).toBeVisible({ timeout: 8000 });
    await page.getByTestId('solar-era-protoplanetary').click();
    await page.getByTestId('solar-era-red_giant').click();
    await expect(evoBar).toContainText(/L☉/);
    await assertNoHorizontalOverflow(page);
    await page.getByTestId('solar-era-present').click();
    await evoBar
      .getByRole('button', { name: /Đóng dòng thời gian tiến hóa|Close solar evolution timeline/i })
      .click();
    await expect(evoBar).toHaveCount(0);
    await ensureAccordionClosed(whatIfToggle);

    // 3. Venus: Cloud Peeler slider + 0..600 km Atmosphere Profile at 54 km + Aerostat Probe landing
    const scienceToggle = page.getByTestId('planet-science-toggle');
    await ensureAccordionOpen(scienceToggle);

    const cloudSlider = page.getByTestId('planet-cloud-peel-slider');
    await cloudSlider.scrollIntoViewIfNeeded();
    await cloudSlider.fill('0.84');
    await expect(targetHud).toContainText('84%');

    const atmoToggle = page.getByTestId('planet-atmosphere-card');
    await atmoToggle.scrollIntoViewIfNeeded();
    await atmoToggle.click();
    const atmoCard = page.getByTestId('atmosphere-profile-card');
    await expect(atmoCard).toBeVisible({ timeout: 8000 });

    const venus54Btn = atmoCard.getByRole('button', { name: /54 km/i });
    await venus54Btn.scrollIntoViewIfNeeded();
    await venus54Btn.click();
    await expect(atmoCard).toContainText('54.0 km');
    await expect(atmoCard).toContainText(/bar/i);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w28-venus-cloudpeel-atmo54km.png') });
    }
    await atmoToggle.scrollIntoViewIfNeeded();
    await atmoToggle.click();

    // Launch Venus Cloud-Deck Aerostat Probe -> EventSurfaceHUD -> verify F2 DOM mode -> exit
    const aerostatBtn = page.getByTestId('planet-aerostat-probe-btn');
    await aerostatBtn.scrollIntoViewIfNeeded();
    await aerostatBtn.click();
    const eventHud = page.getByTestId('event-surface-hud');
    await expect(eventHud).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main')).toHaveAttribute('data-event-surface-mode', 'aerostat:venus', {
      timeout: 15000,
    });
    await expect(page.locator('main')).toHaveAttribute('data-event-surface-body', 'venus');
    await assertNoHorizontalOverflow(page);
    await page.getByTestId('event-surface-exit-btn').click();
    await expect(eventHud).toHaveCount(0, { timeout: 10000 });
    await expect(page.locator('main')).not.toHaveAttribute('data-event-surface-mode', /.+/);

    // 4. Jupiter: Spacecraft Camera Filter (methane_889nm / thermal_5um) + Spectrum card
    await selectPlanetViaMenu(page, /Sao Mộc|Jupiter/i);
    await expect(targetHud).toContainText(/Jupiter|Sao Mộc/i);
    await ensureAccordionOpen(scienceToggle);

    const filterSelect = page.getByTestId('planet-camera-filter-select');
    await filterSelect.scrollIntoViewIfNeeded();
    await filterSelect.selectOption('methane_889nm');
    await expect(filterSelect).toHaveValue('methane_889nm');
    await filterSelect.selectOption('thermal_5um');
    await expect(filterSelect).toHaveValue('thermal_5um');
    await filterSelect.selectOption('true_rgb');

    const spectrumToggle = page.getByTestId('planet-spectrum-toggle');
    await spectrumToggle.scrollIntoViewIfNeeded();
    await spectrumToggle.click();
    const spectrumCard = page.getByTestId('planet-spectrum-card');
    await expect(spectrumCard).toBeVisible({ timeout: 8000 });
    await page.getByTestId('spectrum-earth-overlay-toggle').click();
    await page.getByTestId('spectrum-earth-overlay-toggle').click();
    await assertNoHorizontalOverflow(page);
    await spectrumToggle.scrollIntoViewIfNeeded();
    await spectrumToggle.click();

    // 5. Mars: Thematic Map + 90° Cutaway + Seismic waves + Planetary Atlas + Geodesic Ruler + Named Landing Site
    await selectPlanetViaMenu(page, /Sao Hỏa|Mars/i);
    await expect(targetHud).toContainText(/Mars|Sao Hỏa/i);
    await ensureAccordionOpen(scienceToggle);

    const thematicSelect = page.getByTestId('planet-thematic-map-select');
    await thematicSelect.scrollIntoViewIfNeeded();
    await thematicSelect.selectOption('hypsometric');
    await expect(thematicSelect).toHaveValue('hypsometric');
    await thematicSelect.selectOption('bouguer_gravity');
    await expect(thematicSelect).toHaveValue('bouguer_gravity');
    await thematicSelect.selectOption('natural');

    const cutawayBtn = page.getByTestId('planet-cutaway-btn');
    await cutawayBtn.scrollIntoViewIfNeeded();
    await cutawayBtn.click();
    await expect(cutawayBtn).toContainText('(90°)');

    const seismicBtn = page.getByTestId('planet-seismic-toggle');
    await seismicBtn.scrollIntoViewIfNeeded();
    await seismicBtn.click();
    await expect(seismicBtn).toHaveAttribute('aria-pressed', 'true');

    if (isDesktop) {
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w34-mars-cutaway-seismic.png') });
    }

    // Reset seismic + cutaway (90 -> 180 -> 0) cleanly
    await seismicBtn.click();
    await cutawayBtn.click();
    await cutawayBtn.click();
    await expect(cutawayBtn).toContainText('(0°)');
    await ensureAccordionClosed(scienceToggle);

    // Saturn phase angle lock check
    await selectPlanetViaMenu(page, /Sao Thổ|Saturn/i);
    await expect(targetHud).toContainText(/Saturn|Sao Thổ/i);
    await ensureAccordionOpen(scienceToggle);
    const phase90 = page.getByTestId('planet-phase-lock-90');
    await phase90.scrollIntoViewIfNeeded();
    await phase90.click();
    await ensureAccordionClosed(scienceToggle);

    // Return to Mars for Atlas + Geodesic Ruler + Named Landing Site
    await selectPlanetViaMenu(page, /Sao Hỏa|Mars/i);
    const atlasToggle = page.getByTestId('planet-atlas-toggle');
    await ensureAccordionOpen(atlasToggle);

    const graticuleBtn = page.getByTestId('planet-graticule-toggle');
    await graticuleBtn.scrollIntoViewIfNeeded();
    await graticuleBtn.click();
    await expect(graticuleBtn).toHaveAttribute('aria-pressed', 'true');

    const rulerBtn = page.getByTestId('planet-ruler-toggle');
    await rulerBtn.scrollIntoViewIfNeeded();
    await rulerBtn.click();
    await expect(rulerBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(targetHud).toContainText(/Arc:/i);

    const landmarkChip = targetHud.getByRole('button', { name: /Viking 1|Pathfinder|Spirit/i }).first();
    await landmarkChip.scrollIntoViewIfNeeded();
    await landmarkChip.click();

    const landingSelect = page.getByTestId('planet-landing-site-select');
    await landingSelect.scrollIntoViewIfNeeded();
    await landingSelect.selectOption('jezero');
    const landingGo = page.getByTestId('planet-landing-site-go-btn');
    await landingGo.click();
    await expect(eventHud).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main')).toHaveAttribute('data-event-surface-mode', 'landing:jezero', {
      timeout: 15000,
    });
    await expect(page.locator('main')).toHaveAttribute('data-event-surface-body', 'mars');
    await expect(page.locator('main')).toHaveAttribute('data-event-surface-label', /Jezero/i);
    await assertNoHorizontalOverflow(page);
    await page.getByTestId('event-surface-exit-btn').click();
    await expect(eventHud).toHaveCount(0, { timeout: 10000 });

    // 6. Earth: Telescope Eyepiece modal + What-If Panel + Reset + Grand Tour
    await selectPlanetViaMenu(page, /Trái Đất|Earth/i);
    await expect(targetHud).toContainText(/Earth|Trái Đất/i);
    await ensureAccordionOpen(scienceToggle);

    const telescopeBtn = page.getByTestId('planet-telescope-btn');
    await telescopeBtn.scrollIntoViewIfNeeded();
    await telescopeBtn.click();
    const telescopeModal = page.getByTestId('earth-telescope-modal');
    await expect(telescopeModal).toBeVisible({ timeout: 8000 });
    await telescopeModal.getByRole('button', { name: /Sao Thổ|Saturn/i }).click();
    await telescopeModal.getByTestId('eyepiece-preset-hubble_jwst').click();
    await assertNoHorizontalOverflow(page);
    await telescopeModal.getByRole('button', { name: /Đóng|Close/i }).click();
    await expect(telescopeModal).toHaveCount(0);
    await ensureAccordionClosed(scienceToggle);

    await ensureAccordionOpen(whatIfToggle);
    const whatIfPanelBtn = page.getByTestId('planet-whatif-panel-btn');
    await whatIfPanelBtn.scrollIntoViewIfNeeded();
    await whatIfPanelBtn.click();
    const whatIfPanel = page.getByTestId('planet-what-if-panel');
    await expect(whatIfPanel).toBeVisible({ timeout: 8000 });

    const armImpactBtn = whatIfPanel.getByTestId('whatif-arm-click-impact');
    await armImpactBtn.scrollIntoViewIfNeeded();
    await armImpactBtn.click();
    await expect(armImpactBtn).toHaveClass(/bg-amber-500/);
    await armImpactBtn.click();

    const impactLaunch = whatIfPanel.getByRole('button', { name: /Kích Va Chạm|Launch Impactor/i });
    await impactLaunch.scrollIntoViewIfNeeded();
    await impactLaunch.click();
    await expect(whatIfPanel).toContainText(/km ·/i);

    const resetBtn = whatIfPanel.getByRole('button', { name: /Đặt lại|Reset/i });
    await resetBtn.scrollIntoViewIfNeeded();
    await resetBtn.click();
    await whatIfPanelBtn.scrollIntoViewIfNeeded();
    await whatIfPanelBtn.click();
    await expect(whatIfPanel).toHaveCount(0);

    // Grand Tour trigger
    const grandTourBtn = page.getByTestId('planet-grand-tour-btn');
    await grandTourBtn.scrollIntoViewIfNeeded();
    await grandTourBtn.click();
    const tourBanner = page.getByTestId('grand-tour-banner');
    await expect(tourBanner).toBeVisible({ timeout: 8000 });
    await tourBanner.getByRole('button', { name: /Tiếp|Next/i }).click();
    await assertNoHorizontalOverflow(page);
    if (isDesktop) {
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w38-grand-tour-banner.png') });
    }
    await tourBanner.getByRole('button', { name: /Dừng|Stop/i }).click();
    await expect(tourBanner).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('Compare 3.0 (35+ Lineup, 100m Gravity Drop, Density Tank, Split Core, Survival Matrix) & vi/en Localization', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);

    // Open Compare 3.0 via Observatory Mega-Hub
    const megaHubBtn = page.getByTestId('experience-hub-btn');
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    const megaHub = page.getByTestId('experiences-dropdown-menu');
    await expect(megaHub).toBeVisible({ timeout: 8000 });
    const compareCard = megaHub.getByRole('button', { name: /So Sánh Kích Thước|Scale Comparison/i });
    await compareCard.scrollIntoViewIfNeeded();
    await compareCard.click();

    await expect(page.getByText(/COMPARE 3\.0|CÔNG CỤ SO SÁNH 3\.0/i)).toBeVisible({ timeout: 10000 });
    // Verify 35+ bodies count in header and select options
    const bodyOptionsCount = await page.locator('select').first().locator('option').count();
    expect(bodyOptionsCount).toBeGreaterThanOrEqual(35);

    // Switch through Compare 3.0 sub-modes & group presets
    await page.getByRole('button', { name: /35\+ Lineup|Xếp Hàng 35\+/i }).click();
    await expect(page.getByRole('button', { name: /8 Planets|8 Hành Tinh/i })).toBeVisible();
    await page.getByRole('button', { name: /8 Planets|8 Hành Tinh/i }).click();
    await page.getByRole('button', { name: /Ocean Worlds|Thế Giới Đại Dương/i }).click();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: /100m Drop|Thả Rơi 100m/i }).click();
    await expect(page.getByText(/100m:/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Density Tank|Bể Tỷ Trọng/i }).click();
    await expect(page.getByText(/g\/cm³/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Split Core|Cắt Lõi Đôi/i }).click();
    await page.getByRole('button', { name: /Survival Lab|Cơ Sinh Học/i }).click();
    const survivalMatrix = page.getByTestId('planetary-survival-matrix');
    await expect(survivalMatrix).toBeVisible();
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w38-compare3-survival-desktop.png') });
    } else {
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w38-compare3-survival-mobile.png') });
    }

    // Verify vi/en switching cleans labels without raw keys or overflow
    const langBtn = page.getByRole('button', {
      name: /Switch to English|Chuyển sang Tiếng Việt/i,
    });
    await langBtn.click();
    await expect(page.getByText(/COMPARE 3\.0|CÔNG CỤ SO SÁNH 3\.0/i)).toBeVisible();
    await assertNoRawTranslationKeys(page);
    await assertNoHorizontalOverflow(page);

    await langBtn.click();
    await assertNoRawTranslationKeys(page);
    await assertNoHorizontalOverflow(page);

    // Close Compare 3.0 cleanly
    await page.getByRole('button', { name: /Đóng|Close/i }).first().click();
    await expect(page.getByTestId('planetary-survival-matrix')).toHaveCount(0);

    // Also verify TargetHUD vi/en labels cleanly on Mobile & Desktop
    await ensureAccordionOpen(page.getByTestId('planet-science-toggle'));
    await assertNoRawTranslationKeys(page);
    await assertNoHorizontalOverflow(page);

    expect(errors).toEqual([]);
  });
});
