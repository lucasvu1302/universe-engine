import { test, expect, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = '/Users/VanAnh/WorkSpace/Personal/universe-engine/.tmp/task-report';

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

async function pauseAndResetClock(page: Page): Promise<void> {
  const panel = page.getByTestId('time-controls-panel');
  const pauseBtn = panel.locator('button').first();
  const label = (await pauseBtn.getAttribute('aria-label')) ?? '';
  if (/Tạm dừng|Pause/i.test(label)) {
    await pauseBtn.click();
  }
  const resetBtn = panel.getByRole('button', { name: /Đặt lại|Reset/i });
  if (await resetBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await resetBtn.click();
  }
}

async function resumeClockIfPaused(page: Page): Promise<void> {
  const panel = page.getByTestId('time-controls-panel');
  const pauseBtn = panel.locator('button').first();
  const label = (await pauseBtn.getAttribute('aria-label')) ?? '';
  if (/Tiếp tục|Resume/i.test(label)) {
    await pauseBtn.click();
  }
}

async function zoomOrbitCloser(
  page: Page,
  isDesktop: boolean,
  steps = 6,
  deltaY = -260
): Promise<void> {
  const cx = isDesktop ? 560 : 195;
  const cy = isDesktop ? 450 : 320;
  await page.mouse.move(cx, cy);
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, deltaY);
    await page.waitForTimeout(55);
  }
  await waitAnimationFrames(page, 28);
}

async function orbitDrag(
  page: Page,
  isDesktop: boolean,
  dx: number,
  dy: number
): Promise<void> {
  const cx = isDesktop ? 560 : 195;
  const cy = isDesktop ? 450 : 320;
  await page.mouse.move(cx, cy);
  await page.mouse.down({ button: 'left' });
  await page.mouse.move(cx + dx, cy + dy, { steps: 14 });
  await page.mouse.up({ button: 'left' });
  await waitAnimationFrames(page, 24);
}

test.describe('Wave 39: 9.5/10 Visual Fidelity, Cutaway 3D, Exosphere Tail, Optical Eyepiece, Geodesic Pick & Density Tank', () => {
  test('R1..R4 & R6: Mercury gossamer tail + J2000 sync, Venus peeled 1024x512, Earth 3D cutaway + seismic, Saturn/Jupiter telescope, Mars 2-click geodesic', async ({
    page,
  }, testInfo) => {
    test.setTimeout(180000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);

    const targetHud = page.getByTestId('target-hud-scroll');

    // 1. Mercury: 1024x512 closeup craters + soft gossamer sodium tail + J2000 1994-07-16 sync
    await selectPlanetViaMenu(page, /Sao Thủy|Mercury/i);
    await expect(targetHud).toContainText(/Mercury|Sao Thủy/i);
    await page.waitForTimeout(2400);
    await pauseAndResetClock(page);

    const whatIfToggle = page.getByTestId('planet-whatif-toggle');
    await ensureAccordionOpen(whatIfToggle);
    const epochBtn = page.getByTestId('planet-j2000-epoch-btn');
    await epochBtn.scrollIntoViewIfNeeded();
    await epochBtn.click();

    const epochBar = page.getByTestId('calendar-epoch-bar');
    await expect(epochBar).toBeVisible({ timeout: 8000 });
    const sl9Preset = page.getByTestId('epoch-preset-sl9_impact_1994');
    await sl9Preset.scrollIntoViewIfNeeded();
    await sl9Preset.click();

    await expect(page.getByTestId('epoch-jd-readout')).toContainText('1994-07-16');
    await expect(page.getByTestId('epoch-date-input')).toHaveValue('1994-07-16');
    const dateBadge = page.getByTestId('time-controls-date-badge');
    await expect(dateBadge).toHaveText('1994-07-16');
    if (isDesktop) {
      await expect(dateBadge).toBeVisible();
    }

    // Re-frame Mercury after J2000 epoch jump, orbit ~115° so Sun is behind-left of camera (deep space backdrop + sunlit craters + gossamer tail streaming right)
    await selectPlanetViaMenu(page, /Sao Thủy|Mercury/i);
    await page.waitForTimeout(2400);
    await zoomOrbitCloser(page, isDesktop, 2, -190);
    await orbitDrag(page, isDesktop, 220, 10);
    await orbitDrag(page, isDesktop, 220, 5);
    await waitAnimationFrames(page, 24);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-mercury-gossamer-tail-j2000.png'),
      });
    }

    await epochBar
      .getByRole('button', { name: /Đóng thanh lịch J2000|Close J2000 calendar bar/i })
      .click();
    await expect(epochBar).toHaveCount(0);
    await ensureAccordionClosed(whatIfToggle);
    await resumeClockIfPaused(page);

    // 2. Venus: 1024x512 closeup radar relief (cloudPeel = 1.0), ZERO false-positive ion cone
    await selectPlanetViaMenu(page, /Sao Kim|Venus/i);
    await expect(targetHud).toContainText(/Venus|Sao Kim/i);
    await page.waitForTimeout(2400);
    await pauseAndResetClock(page);

    const scienceToggle = page.getByTestId('planet-science-toggle');
    await ensureAccordionOpen(scienceToggle);
    const cloudSlider = page.getByTestId('planet-cloud-peel-slider');
    await cloudSlider.scrollIntoViewIfNeeded();
    await cloudSlider.fill('1');
    await expect(targetHud).toContainText('100%');

    await zoomOrbitCloser(page, isDesktop, 2, -165);
    await waitAnimationFrames(page, 24);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-venus-1024-peeled-no-cone.png'),
      });
    }

    await cloudSlider.fill('0');
    await ensureAccordionClosed(scienceToggle);
    await resumeClockIfPaused(page);

    // 3. Earth: 90° 3D InPlaceCutawayMesh + SeismicWaveCutawayOverlay
    await selectPlanetViaMenu(page, /Trái Đất|Earth/i);
    await expect(targetHud).toContainText(/Earth|Trái Đất/i);
    await page.waitForTimeout(2400);
    await pauseAndResetClock(page);

    await ensureAccordionOpen(scienceToggle);
    const cutawayBtn = page.getByTestId('planet-cutaway-btn');
    await cutawayBtn.scrollIntoViewIfNeeded();
    await cutawayBtn.click();
    await expect(cutawayBtn).toContainText('(90°)');

    const seismicBtn = page.getByTestId('planet-seismic-toggle');
    await seismicBtn.scrollIntoViewIfNeeded();
    await seismicBtn.click();
    await expect(seismicBtn).toHaveAttribute('aria-pressed', 'true');

    await zoomOrbitCloser(page, isDesktop, 2, -110);
    await orbitDrag(page, isDesktop, 240, -6);
    await orbitDrag(page, isDesktop, 240, -6);
    await orbitDrag(page, isDesktop, 240, -6);
    await waitAnimationFrames(page, 24);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-earth-3d-cutaway-core-seismic.png'),
      });
    }

    // 4. Earth Telescope Eyepiece Modal: Saturn & Jupiter live 2D optical canvas
    const telescopeBtn = page.getByTestId('planet-telescope-btn');
    await telescopeBtn.scrollIntoViewIfNeeded();
    await telescopeBtn.click();
    const telescopeModal = page.getByTestId('earth-telescope-modal');
    await expect(telescopeModal).toBeVisible({ timeout: 8000 });

    await telescopeModal.getByTestId('eyepiece-preset-hubble_jwst').click();
    await telescopeModal.getByRole('button', { name: /Sao Mộc|Jupiter/i }).click();
    await waitAnimationFrames(page, 12);
    const opticalCanvas = telescopeModal.getByTestId('telescope-optical-canvas');
    await expect(opticalCanvas).toBeVisible();
    const jupiterPixels = await opticalCanvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx || c.width <= 0 || c.height <= 0) return { ok: false, nonZero: 0, w: c.width, h: c.height };
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let nonZero = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i] + data[i + 1] + data[i + 2] > 40) nonZero += 1;
      }
      return { ok: true, nonZero, w: c.width, h: c.height };
    });
    expect(jupiterPixels.ok).toBe(true);
    expect(jupiterPixels.w).toBeGreaterThan(100);
    expect(jupiterPixels.h).toBeGreaterThan(100);
    expect(jupiterPixels.nonZero).toBeGreaterThan(50);

    await telescopeModal.getByRole('button', { name: /Sao Thổ|Saturn/i }).click();
    await waitAnimationFrames(page, 16);
    const saturnPixels = await opticalCanvas.evaluate((el) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx || c.width <= 0 || c.height <= 0) return { ok: false, nonZero: 0, w: c.width, h: c.height };
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let nonZero = 0;
      for (let i = 0; i < data.length; i += 16) {
        if (data[i] + data[i + 1] + data[i + 2] > 40) nonZero += 1;
      }
      return { ok: true, nonZero, w: c.width, h: c.height };
    });
    expect(saturnPixels.ok).toBe(true);
    expect(saturnPixels.nonZero).toBeGreaterThan(50);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-telescope-saturn-jupiter-optical.png'),
      });
    }

    await telescopeModal.getByRole('button', { name: /Đóng|Close/i }).click();
    await expect(telescopeModal).toHaveCount(0);

    // Reset Earth cutaway & seismic before Mars
    await seismicBtn.click();
    await cutawayBtn.click();
    await cutawayBtn.click();
    await expect(cutawayBtn).toContainText('(0°)');
    await ensureAccordionClosed(scienceToggle);
    await resumeClockIfPaused(page);

    // 5. Mars: Interactive 2-click SurfaceGeodesicRuler + GeodesicElevationProfileCard SVG
    await selectPlanetViaMenu(page, /Sao Hỏa|Mars/i);
    await expect(targetHud).toContainText(/Mars|Sao Hỏa/i);
    await page.waitForTimeout(2400);
    await pauseAndResetClock(page);

    await zoomOrbitCloser(page, isDesktop, 3, -160);

    const atlasToggle = page.getByTestId('planet-atlas-toggle');
    await ensureAccordionOpen(atlasToggle);
    const rulerBtn = page.getByTestId('planet-ruler-toggle');
    await rulerBtn.scrollIntoViewIfNeeded();
    await rulerBtn.click();
    await expect(rulerBtn).toHaveAttribute('aria-pressed', 'true');

    const profileCard = page.getByTestId('geodesic-elevation-profile-card');
    await expect(profileCard).toBeVisible();
    await profileCard.scrollIntoViewIfNeeded();
    const initialCardText = (await profileCard.innerText()).trim();

    const pickBtn = page.getByTestId('planet-ruler-pick-btn');
    await pickBtn.scrollIntoViewIfNeeded();
    await pickBtn.click();
    await expect(pickBtn).toHaveAttribute('aria-pressed', 'true');

    const globeCenterX = isDesktop ? 720 : 195;
    const globeCenterY = isDesktop ? 450 : 320;
    const offsetA = isDesktop ? -75 : -32;
    const offsetB = isDesktop ? 80 : 36;

    await page.mouse.click(globeCenterX + offsetA, globeCenterY - (isDesktop ? 45 : 18));
    await waitAnimationFrames(page, 6);
    await page.mouse.click(globeCenterX + offsetB, globeCenterY + (isDesktop ? 50 : 22));
    await waitAnimationFrames(page, 22);

    const updatedCardText = (await profileCard.innerText()).trim();
    expect(updatedCardText).not.toBe(initialCardText);
    await expect(profileCard.locator('svg')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-geodesic-2click-elevation-profile.png'),
      });
    }

    await page.getByTestId('planet-ruler-reset-btn').click();
    await expect(pickBtn).toHaveAttribute('aria-pressed', 'false');

    expect(errors).toEqual([]);
  });

  test('R5: Compare 3.0 Density Tank floats Saturn with textured rings alongside sunken textured Earth', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    attachErrorListeners(page, errors);

    const isDesktop = testInfo.project.name === 'chromium';
    fs.mkdirSync(SHOTS_DIR, { recursive: true });

    await ensureCanvasReady(page, isDesktop);
    await assertNoHorizontalOverflow(page);

    const megaHubBtn = page.getByTestId('experience-hub-btn');
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    const megaHub = page.getByTestId('experiences-dropdown-menu');
    await expect(megaHub).toBeVisible({ timeout: 8000 });
    const compareCard = megaHub.getByRole('button', { name: /So Sánh Kích Thước|Scale Comparison/i });
    await compareCard.scrollIntoViewIfNeeded();
    await compareCard.click();

    await expect(page.getByText(/COMPARE 3\.0|CÔNG CỤ SO SÁNH 3\.0/i)).toBeVisible({ timeout: 10000 });

    const selectA = page.locator('select').nth(0);
    const selectB = page.locator('select').nth(1);
    await selectA.selectOption('earth');
    await selectB.selectOption('saturn');

    await page.getByRole('button', { name: /Density Tank|Bể Tỷ Trọng/i }).click();
    await expect(page.getByText(/g\/cm³/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Sinks|Chìm xuống đáy/i)).toBeVisible();
    await expect(page.getByText(/Floats|Nổi trên nước/i)).toBeVisible();

    // Wait for lazy DensityTankView Suspense chunk, AssetManager textures & 20+ frames
    await page.waitForTimeout(800);
    await waitAnimationFrames(page, 25);
    await assertWebGLAndFrameAdvance(page);
    await assertNoHorizontalOverflow(page);

    if (isDesktop) {
      await page.screenshot({
        path: path.join(SHOTS_DIR, 'w39-compare3-density-tank-rings.png'),
      });
    }

    expect(errors).toEqual([]);
  });
});
