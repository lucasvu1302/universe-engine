---
id: ADR-UNIV-2026-11-28-001
status: accepted
date: 2026-11-28
decision-makers: [owner]
scope: ["src/**", "e2e/**"]
supersedes: []
superseded-by:
refs: [SPEC-UNIV-2026-11-28-008]
---

# Layered Architecture, Declarative Registries, File Naming Conventions, and Two-Tier i18n

## Rule

Keep `src/simulation/` pure `.ts` (no `zustand`/React); share helpers via `src/engine/` (never `@/scenes/SpaceGames/`); use declarative lab/game registries; ban `Wave*`/`wave*` filenames (`PascalCase` components/managers/`*Physics`, `camelCase` data/stores/registries); use Two-Tier i18n.

## Context

Across 63 iterative feature waves, structural drift accumulated in four areas:

1. **Bundle leakage and circular dependencies:** `SpaceGames` utilities (`gameHudThrottle`, `gameRuntimeBus`, `cosmicPrestigeEngine`), character rigs (`CharacterModels.ts`), and `ProceduralPbrTextures.ts` were imported across `src/entities/`, `src/stores/`, `src/ui/`, and `src/App.tsx`, while `src/data/*.ts` imported `THREE` and `SimulationClock`. Those cycles forced Vite/Rolldown to merge `three` (`WebGLRenderer`) into `data-*.js` despite `manualChunks` rules, and `NOOP_RAYCAST` was duplicated 60 times.
2. **Manual switchboards:** 30 Cosmic Labs and 10 Space Games were wired by hand across `App.tsx` (>1,700 lines), `ModeOrchestrator.ts`, `ObservatoryMegaHub.tsx`, `CommandPalette.tsx`, `CosmosUrlCodec.ts`, and `SpaceGameHubModal.tsx`.
3. **Layer mixing and `wave*` filenames:** `src/simulation/` mixed 22 `.tsx` scenes/HUDs/effects and runtime `zustand` imports with pure physics, 7 solvers lacked the `*Physics.ts` suffix, `Wave2/3/4Physics.ts` bundled unrelated domains, `src/entities/` held 5 `*SurfaceScene.tsx` files, `src/ui/` held 70 flat `.tsx` files (with an oversized `TargetHUD.tsx`), `useAppStore.ts` exceeded 1,700 lines, and 42 unit/E2E test files carried chronological `wave*` names.
4. **Monolithic eager i18n:** Adding localized copy for lazy-loaded labs and split HUD tabs directly to `src/i18n/locales/{en,vi}.ts` inflated the initial shell dictionary.

## Decision

1. **Neutral Engine Layer & Bundle Isolation (`INV1`):**
   - Extract shared non-game helpers into `src/engine/` (`three/sceneCleanup.ts` owning the single `NOOP_RAYCAST` and `disposeObjectTree`, `performance/hudThrottle.ts`, `runtime/runtimeChannel.ts`, `progression/cosmicPrestigeMath.ts` with sanctuary ID types), and expose `getPbrCacheStats` through `PerformanceManager` so `DevOverlay` never imports `ProceduralPbrTextures`. Keep 3D character rig builders inside `src/scenes/SpaceGames/shared/CharacterModels.ts`.
   - Remove runtime `three` and `SimulationClock` imports from `src/data/*.ts` so `vite.config.ts` `manualChunks` emits `three-*.js` independently from `data-*.js`.
   - Forbid `@/scenes/SpaceGames/` imports inside `src/{entities,stores,data,engine,simulation}` and `src/ui/{Core,SolarSystem,CosmicLabs,Scenarios,Modals}`; only `src/{scenes,ui}/SpaceGames/` and `spaceGameRegistry.ts` (lazy-loaded from `src/App.tsx`) may reference them.
2. **Declarative Lab & Game Registries:**
   - Centralize all 30 Cosmic Labs in `src/scenes/CosmicLabs/cosmicLabRegistry.ts` (`CosmicLabEntry`) and all 10 Space Games in `src/scenes/SpaceGames/spaceGameRegistry.ts` (`SpaceGameEntry`). Wrap the 7 parameterized labs with store/camera bindings so `App.tsx` (`< 950` lines), hubs, `CommandPalette`, `ModeOrchestrator`, and `CosmosUrlCodec` resolve scenes, HUDs, labels, camera presets, and prefetchers declaratively.
3. **Strict Layering, Domain Folders & File Naming (`INV2`, `INV3`):**
   - Keep `src/simulation/` pure `.ts` with `0` `.tsx` files and `0` runtime `zustand` imports; relocate simulation data to `src/data/`, scenario scenes/HUDs to `src/scenes/Scenarios/` and `src/ui/Scenarios/`, and 3D effects to `src/entities/Effects/`. Rename the 7 non-conforming solvers to `PascalCase` `*Physics.ts` and split `Wave2/3/4Physics.ts` into 13 domain physics modules.
   - Move `*SurfaceScene.tsx` files to `src/scenes/Surfaces/`, group the 30 lab scenes under `src/scenes/CosmicLabs/{SolarAndPlanetary,RelativisticAndCompact,CosmologyAndAstrophysics,SpacecraftAndExploration}/`, extract `useSpaceGamesStore.ts`, `usePassportStore.ts`, and 5 `src/stores/labs/` stores with bidirectional sync to `useAppStore.ts` (`< 1,700` lines, preserving selectors, `setState`, and `localStorage` schemas), organize `src/ui/` into `{Core,SolarSystem,CosmicLabs,Scenarios,Modals,SpaceGames}/` (`0` root `.tsx` files, `TargetHUD.tsx < 950` lines via `TargetHud/`), and organize tests under `src/tests/{architecture,engine,simulation,scenes,ui,integration}/` using `src/tests/helpers/repoPaths.ts`.
   - Enforce `INV2` (`PascalCase` for `.tsx`, `*Manager.ts`, `*Director.ts`, `*Controller.ts`, `*Physics.ts`, single-class engines/synths/pools; `camelCase` for `src/data/`, `use*Store.ts`, `*Registry.ts`, `engines/*Engine.ts`, small helpers) and `INV3` (`0` files matching `/^waves?\d/i` in `src/` and `e2e/`, preserving domain physics names like `ShockwaveRing`, and zero internal `Wave N` copy in user-facing HUDs).
4. **Two-Tier i18n (`INV4`):**
   - Preserve existing global shell keys in `src/i18n/locales/{en,vi}.ts` for backward compatibility, and place new or extracted lab/tab/feature dictionaries in colocated `{ en, vi }` modules (e.g., `src/ui/SolarSystem/TargetHud/targetHudLocale.ts`) so lazy UI chunks carry their own copy.

## Rejected alternatives

- **Keeping `Wave*` filenames or leaving test/E2E paths wave-numbered:** Preserves chronological noise across 45+ source and test files, making domain ownership opaque and coupling tests to hardcoded paths.
- **Moving `CharacterModels.ts` 3D rigs into `src/engine/`:** Leaks Three.js character geometry builders back into the initial Solar System startup bundle, defeating `INV1` bundle isolation.
- **Duplicating manual 12-file lab/game switchboards:** Forces lockstep edits across `App.tsx`, URL codecs, palettes, and hubs for every new feature and keeps `App.tsx` above 1,700 lines.
- **Dumping lazy lab and tab UI copy into eager `src/i18n/locales/{en,vi}.ts`:** Bloats the startup bundle with translations for lazy-loaded labs and secondary HUD tabs instead of code-splitting them with their components.

## Consequences

- `three-*.js` builds as an isolated chunk separate from `data-*.js`, and `SpaceGames` rigs/assets stay out of the initial Solar System load path.
- Adding a new Cosmic Lab, Space Game, or HUD tab requires a declarative registry or domain-folder entry with colocated `{ en, vi }` copy and pure `.ts` physics, without editing `App.tsx` switchboards.
- Existing `useAppStore` selectors, `useAppStore.setState`, `#cosmos=v1.` URLs, `localStorage` keys, and `src/i18n/locales/` keys remain backward-compatible via thin bidirectional store adapters.

## Confirmation

Enforced by `src/tests/architecture/codebaseConventions.test.ts`, `src/tests/architecture/performanceArchitecture.test.ts`, `src/tests/engine/i18n.test.ts`, `pnpm typecheck && pnpm lint && pnpm test && pnpm build`, and `agk run decision-log check && agk check .`.

## Revisit when

A future engine milestone introduces dynamic runtime plugin loading, moves simulation kernels to Web Workers / WASM, or replaces Vite `manualChunks` and static registries with generated manifest discovery.
