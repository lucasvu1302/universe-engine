import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = '/Users/VanAnh/.gemini/antigravity/brain/1c4219cf-8208-4f31-aad6-a8761fe7e75a/screenshots';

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
    () => document.documentElement.scrollWidth - window.innerWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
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

test.describe('Waves 11-26: Performance, Outer Worlds, Probes, Surfaces, Labs, Games & Passport E2E', () => {
  test('boot telemetry (DevOverlay), Uranus/Jupiter/Neptune rings & moons, TrojanKuiperLayer & DeepSpaceFleetHUD', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const consoleErrors: string[] = [];
    attachErrorListeners(page, consoleErrors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);

    // 1. Shift+D DevOverlay telemetry & PBR cache stats
    await page.keyboard.press('Shift+D');
    const devOverlay = page.getByTestId('dev-overlay');
    await expect(devOverlay).toBeVisible({ timeout: 8000 });
    await expect(page.getByTestId('dev-draw-calls')).not.toHaveText('0', { timeout: 10000 });
    await expect(page.getByTestId('dev-triangles')).not.toHaveText('0');
    await expect(page.getByTestId('dev-active-tier')).toBeVisible();
    await expect(page.getByTestId('dev-p95-frame-time')).toBeVisible();
    await expect(page.getByTestId('dev-tex-cache')).toBeVisible();

    // 2. Navigate to Uranus, Jupiter, Neptune + new moons (Miranda, Amalthea, Proteus) + Asteroid Vesta
    const planetsBtn = page.getByTestId('planets-menu-btn');
    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    const planetsMenu = page.getByTestId('planets-dropdown-menu');
    await expect(planetsMenu).toBeVisible();
    await planetsMenu.getByRole('button', { name: /Sao Thiên Vương|Uranus/i }).first().click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Uranus|Thiên Vương/i);

    const mirandaChip = page.getByTestId('moon-chip-miranda');
    if (!(await mirandaChip.isVisible().catch(() => false))) {
      await page.getByTestId('dossier-toggle').click();
    }
    await mirandaChip.scrollIntoViewIfNeeded();
    await mirandaChip.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Miranda/i);
    await page.waitForTimeout(700);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w11-solar-uranus-dev.png') });
    }
    // Close DevOverlay cleanly
    await page.keyboard.press('Shift+D');
    await expect(devOverlay).toHaveCount(0);

    // Jupiter -> Amalthea
    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    await page.getByTestId('planets-dropdown-menu').getByRole('button', { name: /Sao Mộc|Jupiter/i }).first().click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Jupiter|Sao Mộc/i);
    const amaltheaChip = page.getByTestId('moon-chip-amalthea');
    if (!(await amaltheaChip.isVisible().catch(() => false))) {
      await page.getByTestId('dossier-toggle').click();
    }
    await amaltheaChip.scrollIntoViewIfNeeded();
    await amaltheaChip.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Amalthea/i);

    // Neptune -> Proteus
    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    await page.getByTestId('planets-dropdown-menu').getByRole('button', { name: /Sao Hải Vương|Neptune/i }).first().click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Neptune|Hải Vương/i);
    const proteusChip = page.getByTestId('moon-chip-proteus');
    if (!(await proteusChip.isVisible().catch(() => false))) {
      await page.getByTestId('dossier-toggle').click();
    }
    await proteusChip.scrollIntoViewIfNeeded();
    await proteusChip.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Proteus/i);

    // TrojanKuiperLayer / Asteroid belt selectable asteroid (Vesta) + Comet 67P + Dwarf Sedna
    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    const vestaBtn = page.getByTestId('nav-asteroid-vesta');
    await vestaBtn.scrollIntoViewIfNeeded();
    await vestaBtn.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Vesta/i);

    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    const comet67pBtn = page.getByTestId('nav-comet-comet_67p');
    await comet67pBtn.scrollIntoViewIfNeeded();
    await comet67pBtn.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/67P/i);

    await planetsBtn.scrollIntoViewIfNeeded();
    await planetsBtn.click();
    const sednaBtn = page.getByTestId('nav-dwarf-dwarf_sedna');
    await sednaBtn.scrollIntoViewIfNeeded();
    await sednaBtn.click();
    await expect(page.getByTestId('target-hud-scroll')).toContainText(/Sedna/i);

    // 3. HistoricProbesLayer & DeepSpaceFleetHUD (7 probes, trails toggle, POV lock)
    const spacecraftBtn = page.getByTestId('spacecraft-menu-btn');
    await spacecraftBtn.scrollIntoViewIfNeeded();
    await spacecraftBtn.click();
    await page.getByTestId('nav-deep-space-fleet-btn').scrollIntoViewIfNeeded();
    await page.getByTestId('nav-deep-space-fleet-btn').click();

    const fleetHud = page.getByTestId('deep-space-fleet-hud');
    await expect(fleetHud).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('fleet-card-parker_solar_probe')).toBeVisible();
    await expect(page.getByTestId('fleet-card-new_horizons')).toBeVisible();

    await page.getByTestId('fleet-toggle-trails').click();
    await page.getByTestId('fleet-toggle-trails').click();
    await page.getByTestId('fleet-pov-cassini_huygens').scrollIntoViewIfNeeded();
    await page.getByTestId('fleet-pov-cassini_huygens').click();
    await page.waitForTimeout(900);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w12-deep-space-fleet.png') });
    }

    await assertNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(fleetHud).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('Extended Surface Landing (Pluto & Io + Rover/Rotorcraft controls) and NextGenAstrophysicsHUD (20 Labs + ESI)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const consoleErrors: string[] = [];
    attachErrorListeners(page, consoleErrors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);

    const megaHubBtn = page.getByTestId('experience-hub-btn');

    // 1. Land on Pluto (Sputnik Planitia) + test Rover / Rotorcraft + Laser Scan + Touch D-pad
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    await expect(page.getByTestId('experiences-dropdown-menu')).toBeVisible();
    await page.getByTestId('nav-land-pluto').scrollIntoViewIfNeeded();
    await page.getByTestId('nav-land-pluto').click();

    const plutoHud = page.getByTestId('extended-surface-hud-pluto');
    await expect(plutoHud).toBeVisible({ timeout: 15000 });
    await expect(plutoHud).toContainText('-229 °C');

    // Drive rover forward via keyboard + touch D-pad, switch to rotorcraft and back, run rock-laser scan
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyW');

    const fwdBtn = plutoHud.getByRole('button', { name: 'Forward' });
    await fwdBtn.dispatchEvent('pointerdown', { pointerId: 1 });
    await page.waitForTimeout(150);
    await fwdBtn.dispatchEvent('pointerup', { pointerId: 1 });

    await page.getByTestId('surface-mode-rotorcraft').click();
    await expect(plutoHud.getByRole('button', { name: 'LIFT+' })).toBeVisible();
    await page.getByTestId('surface-mode-rover').click();

    await page.getByTestId('surface-laser-scan-btn').click();
    await expect(plutoHud).toContainText(/N₂ 72%|LIBS/i);
    await page.waitForTimeout(500);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w13-surface-pluto-rover.png') });
    }
    await assertNoHorizontalOverflow(page);

    await page.getByTestId('surface-takeoff-btn').click();
    await expect(plutoHud).toHaveCount(0, { timeout: 10000 });

    // 2. Land on Io (Volcanic Calderas) + laser scan + Escape takeoff
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    await page.getByTestId('nav-land-io').scrollIntoViewIfNeeded();
    await page.getByTestId('nav-land-io').click();

    const ioHud = page.getByTestId('extended-surface-hud-io');
    await expect(ioHud).toBeVisible({ timeout: 15000 });
    await page.getByTestId('surface-laser-scan-btn').click();
    await expect(ioHud).toContainText(/S₈|LIBS/i);
    await assertNoHorizontalOverflow(page);

    await page.keyboard.press('Escape');
    await expect(ioHud).toHaveCount(0, { timeout: 10000 });

    // 3. NextGenAstrophysicsHUD (categories, modes, 2D science canvas, F68 ESI calculator)
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    await page.getByTestId('nav-next-gen-astrophysics').scrollIntoViewIfNeeded();
    await page.getByTestId('nav-next-gen-astrophysics').click();

    const nextGenHud = page.getByTestId('next-gen-astrophysics-hud');
    await expect(nextGenHud).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('nextgen-science-canvas')).toBeVisible();

    await page.getByTestId('nextgen-cat-extreme_propulsion').click();
    await page.getByTestId('nextgen-mode-alcubierre_warp').click();
    await page.getByTestId('nextgen-cat-neighborhood_deep').click();
    await page.getByTestId('nextgen-mode-exotic_exoplanets_12').click();
    await expect(page.getByTestId('nextgen-exoplanet-select')).toBeVisible();

    await page.getByTestId('nextgen-esi-toggle').click();
    await expect(page.getByTestId('nextgen-esi-score')).toBeVisible();
    await page.waitForTimeout(500);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w14-nextgen-astrophysics.png') });
    }
    await assertNoHorizontalOverflow(page);

    await page.getByTestId('exit-cosmic-lab-btn').click();
    await expect(nextGenHud).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('Space Game Hub (10 games, Achievements, 3D Armory) + Starship Fleet, Orbital Racing & Mars Colony 3D', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const consoleErrors: string[] = [];
    attachErrorListeners(page, consoleErrors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);

    const openGameHub = async () => {
      const navBtn = page.getByTestId('space-games-nav-btn');
      await navBtn.scrollIntoViewIfNeeded();
      await navBtn.click();
      await expect(page.getByTestId('space-game-hub-modal')).toBeVisible({ timeout: 10000 });
    };

    // 1. Verify Hub 10-game expansion, 50-Achievements panel & 3D Armory modal
    await openGameHub();
    await expect(page.getByTestId('hub-rescue-sector-pill')).toBeVisible();
    await page.getByTestId('hub-achievements-btn').click();
    await expect(page.getByTestId('hub-achievements-panel')).toBeVisible();
    await page.getByTestId('hub-achievements-btn').click();
    await expect(page.getByTestId('hub-achievements-panel')).toHaveCount(0);

    await page.getByTestId('hub-armory-btn').click();
    await expect(page.getByTestId('hub-armory-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hub-armory-modal')).toHaveCount(0);
    await expect(page.getByTestId('space-game-hub-modal')).toBeVisible();

    // 2. Game 8: Starship Fleet Tactics 3D
    const fleetLaunch = page.getByTestId('launch-game-starship_fleet');
    await fleetLaunch.scrollIntoViewIfNeeded();
    await fleetLaunch.click();
    const fleetHud = page.getByTestId('starship-fleet-hud');
    await expect(fleetHud).toBeVisible({ timeout: 15000 });
    if (isDesktop) {
      await page.getByTestId('desktop-action-shield').click();
      await page.getByTestId('desktop-action-squadron').click();
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w15-starship-fleet.png') });
    }
    await assertNoHorizontalOverflow(page);
    await page.getByTestId('game-exit-btn').click();
    await expect(fleetHud).toHaveCount(0);

    // 3. Game 9: Anti-Gravity Orbital Racing 3D (Mars Valles -> Saturn Rings)
    await openGameHub();
    const racingLaunch = page.getByTestId('launch-game-orbital_racing');
    await racingLaunch.scrollIntoViewIfNeeded();
    await racingLaunch.click();
    const racingHud = page.getByTestId('orbital-racing-hud');
    await expect(racingHud).toBeVisible({ timeout: 15000 });
    await page.getByTestId('racing-track-saturn_rings').click();
    await page.waitForTimeout(600);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w16-orbital-racing-saturn.png') });
    }
    await assertNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(racingHud).toHaveCount(0);

    // 4. Game 10: Mars Colony Builder 3D (build Bio-Dome)
    await openGameHub();
    const colonyLaunch = page.getByTestId('launch-game-mars_colony');
    await colonyLaunch.scrollIntoViewIfNeeded();
    await colonyLaunch.click();
    const colonyHud = page.getByTestId('mars-colony-hud');
    await expect(colonyHud).toBeVisible({ timeout: 15000 });
    await expect(colonyHud).toContainText(/Alloy:\s*150|Hợp kim:\s*150/i);
    await page.getByTestId('colony-build-bio_dome').click();
    await expect(colonyHud).not.toContainText(/Alloy:\s*150|Hợp kim:\s*150/i);
    await page.waitForTimeout(600);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w17-mars-colony.png') });
    }
    await assertNoHorizontalOverflow(page);
    await page.keyboard.press('Escape');
    await expect(colonyHud).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
  });

  test('CosmicPassportModal (Passport, 2020-2050 Almanac jump, 3D Quiz banner) & Red Night-Vision theme', async ({
    page,
  }, testInfo) => {
    test.setTimeout(90000);
    const consoleErrors: string[] = [];
    attachErrorListeners(page, consoleErrors);

    const isDesktop = testInfo.project.name === 'chromium';
    if (isDesktop) {
      fs.mkdirSync(SHOTS_DIR, { recursive: true });
    }

    await ensureCanvasReady(page, isDesktop);

    const megaHubBtn = page.getByTestId('experience-hub-btn');
    await megaHubBtn.scrollIntoViewIfNeeded();
    await megaHubBtn.click();
    await page.getByTestId('nav-cosmic-passport').scrollIntoViewIfNeeded();
    await page.getByTestId('nav-cosmic-passport').click();

    const modal = page.getByTestId('cosmic-passport-modal');
    await expect(modal).toBeVisible({ timeout: 10000 });

    // Toggle Red Night-Vision theme and verify html.night-vision-red class
    await page.getByTestId('night-vision-toggle').click();
    await expect(page.locator('html')).toHaveClass(/night-vision-red/);

    // Switch to 2020-2050 Almanac tab and jump clock to Great Conjunction 2020
    await page.getByTestId('passport-tab-almanac').click();
    const jumpBtn = page.getByTestId('almanac-jump-great_conjunction_2020');
    await jumpBtn.scrollIntoViewIfNeeded();
    await jumpBtn.click();
    await page.waitForTimeout(450);
    if (isDesktop) {
      await page.screenshot({ path: path.join(SHOTS_DIR, 'w18-cosmic-passport-nightvision.png') });
    }

    // Switch to 3D Astro Quiz tab and minimize into floating canvas quiz banner
    await page.getByTestId('passport-tab-quiz').click();
    await page.getByTestId('quiz-start-canvas-btn').click();
    await expect(page.getByTestId('astro-quiz-floating-banner')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Restore normal theme before closing via floating banner expand -> toggle -> Escape
    await page.getByTestId('astro-quiz-floating-banner').getByRole('button', { name: /Mở rộng|Expand/i }).click();
    await expect(modal).toBeVisible();
    await page.getByTestId('night-vision-toggle').click();
    await expect(page.locator('html')).not.toHaveClass(/night-vision-red/);

    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await assertNoHorizontalOverflow(page);
    expect(consoleErrors).toEqual([]);
  });
});
