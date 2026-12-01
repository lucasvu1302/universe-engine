# Contributing to 3D Universe Engine

Thanks for helping make 3D Universe Engine better. Bug reports, ideas and pull requests are all welcome.

## Report a bug or ask for a feature

- Open an issue with the [bug report or feature request form](https://github.com/lucasvu1302/universe-engine/issues/new/choose). Search the open issues first.
- Found a security problem? Report it privately, as [SECURITY.md](SECURITY.md) explains, never in a public issue.

## Make a change

1. For anything bigger than a small fix, open an issue first so we can agree on the approach.
2. Fork the repository and branch from `main`.
3. Install with `pnpm install` (Node.js 26 or later, pnpm 12.23 or later), then run `pnpm dev`, which serves the app at http://localhost:3000.
4. Run `pnpm typecheck`, `pnpm lint`, `pnpm test` and `pnpm build`. CI runs the first three on your pull request. For a change to the interface or a scene, also run `pnpm test:e2e`; the first time, install its browser with `pnpm exec playwright install chromium`.
5. Open the pull request against `main` and fill in its checklist.

## House rules

- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org): `feat:`, `fix:`, `docs:`, `ci:`, `chore:` …
- **Offline-first, with no keys.** The app runs on the browser's own APIs (WebGL, Web Audio, Web Speech, WebXR), with no backend, no account, no API key and no paid service. Bundle what it needs instead of calling another site.
- **Interface text** comes in English and Vietnamese in the same change: shared strings in `src/i18n/locales/en.ts` and `vi.ts`, and a feature's own strings in an `{ en, vi }` dictionary next to its code.
- **Images, sounds and models** that you did not make need a source and a licence that allows sharing them. Name both in the pull request and add a row to [README › Credits](README.md#credits).
- **Changes users can see** get a line under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md).
- **No new dependency** before we agree on it in an issue.
- Read [the decisions](DECISIONS.md) before changing how the code is laid out. In short: `src/simulation/` stays plain TypeScript without React or stores, shared helpers live in `src/engine/`, and file names follow [ADR-UNIV-2026-11-28-001](decisions/ADR-UNIV-2026-11-28-001-layered-architecture-file-naming-and-two-tier-i18n.md).

## License

By contributing, you agree that your contributions are available under the [MIT License](LICENSE), like the rest of 3D Universe Engine's code.

Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
