---
id: ADR-UNIV-2026-12-01-001
status: accepted
date: 2026-12-01
decision-makers: [owner]
scope: ["LICENSE", "README.md", "CONTRIBUTING.md", ".github/pull_request_template.md", "package.json", "index.html", "public/**", "docs/images/**", "src/engine/assets/**", "src/ui/Modals/SettingsModal.tsx"]
supersedes: [ADR-UNIV-2026-11-30-001]
superseded-by:
refs: ["owner option card 2026-12-01: 'Tải, giữ cỡ cũ (Recommended)'", "owner option card 2026-12-01: 'PNG có alpha (Recommended)'", "owner option card 2026-12-01: 'README + dòng trong Settings (Recommended)'", "owner option card 2026-12-01: 'Duyệt, giữ dòng CC BY (Recommended)'", SPEC-UNIV-2026-12-01-002, ADR-UNIV-2026-11-30-001]
---

# The code is under the MIT License, the name and the icon stay out of it, and the planet maps are Solar System Scope's under CC BY 4.0

## Rule

Keep LICENSE GitHub's MIT text with only 2026 and Lucasvu Labs filled in; the name and the app icon stay outside it. Planet maps are Solar System Scope's, CC BY 4.0, credited in README › Credits and Settings. A third-party asset needs its source, a redistributable licence and a Credits row.

## Context

ADR-UNIV-2026-11-30-001 put the repository under the MIT License on 2026-11-30, kept the 3D Universe Engine name and the app icon out of it, and kept out the 15 files in `public/textures/planets/`: they were added on 2026-09-03 (commit `53e3748`) without a recorded source, and three of them matched the sizes of a copyrighted map set. That record said a later change would replace the maps, credit them as their licence asks, and supersede it.

On 2026-12-01 the maps were replaced with Solar System Scope's [Solar Textures](https://www.solarsystemscope.com/textures/) pack. Its page offers the maps under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), which lets anyone use, adapt and share them, commercially too, and says they are based on NASA elevation and imagery data. Fourteen files were downloaded that day; their SHA-256 sums are in SPEC-UNIV-2026-12-01-002.

CC BY 4.0 asks whoever shares the maps to credit the creator, link the licence, say whether the maps were changed and link to the source where that is reasonable. A CC BY map cannot be relicensed under MIT. The live site and the Docker image serve the built app without the README, and the app had no link to the repository.

In option cards that day the owner chose to keep the maps at the sizes the app already used, to load Saturn's ring as a PNG with its alpha channel, to credit the maps in README › Credits and in Settings, and to keep a line in README › License that says the maps are under CC BY 4.0.

## Decision

- `LICENSE` stays GitHub's MIT template with the year 2026 and the holder Lucasvu Labs, and `package.json` says `"license": "MIT"`. The licence covers the code, tests, scripts, documentation and decision records, except what the next points name.
- The 3D Universe Engine name and the app icon, the SVG drawn in `index.html` and `public/manifest.webmanifest`, stay © 2026 Lucasvu Labs, all rights reserved. A fork or a copy that is distributed or hosted needs a name and an icon of its own.
- The 14 files in `public/textures/planets/` are Solar System Scope's maps under CC BY 4.0, not the MIT License. README › Credits names the pack, the creator, the licence and the download date, and gives each file's source map and change: resized, converted from TIFF, alpha taken from brightness, or renamed only. Settings shows a one-line credit in English and Vietnamese with links to the textures page and the licence. README › License says the maps, and the screenshots in `docs/images/` that show them, are under CC BY 4.0 and points to Credits.
- The maps keep the sizes the app used before: 1024×512, except `earth_day`, `earth_specular` and `saturn` at 2048×1024 and `earth_night` at 4096×2048 (made from the 8K map, since the pack has no 4K one). Every map is 2:1 with a power-of-two width, so `mars` and `saturn` moved from 1000×500 and 1800×900.
- `earth_clouds.png` is greyscale with an alpha channel equal to its brightness, so the cloud shaders' red channel, `alphaMap`'s green channel and plain `map` transparency all read the same density. `earth_specular.jpg` is greyscale with water white. `saturn_ring.png` keeps its alpha channel and `LOCAL_MAPS.saturn_rings` loads it; `saturn_ring.jpg` and the 14-byte placeholder are gone.
- Every file in `public/textures/planets/` is loaded by `LOCAL_MAPS` and has a row in README › Credits.
- A third-party image, sound or model joins the repository only with its source, a licence that allows redistribution and a row in README › Credits. CONTRIBUTING.md and the pull request template ask for all three.
- Dependencies keep their own licences; README › License says so and names GSAP's Standard "No Charge" License.

## Rejected alternatives

- Removing the planet-map line from README › License, as the task first said: readers would take the maps to be MIT, which a CC BY map cannot be.
- Crediting the maps only in the README: the live site and the Docker image carry the maps without it, so the people who see them would get no credit.
- Shipping the 2K or 8K maps as published: sharper close-ups, but the folder would about double and each map now at 1024×512 would take four times the GPU memory. The owner kept the old sizes.
- Flattening the ring PNG onto black to keep the name `saturn_ring.jpg` and change no code: the gaps between the rings would turn into dark bands across Saturn in Compare and in the density tank.
- Assembling NASA and USGS maps body by body: public domain, but in mixed projections, sizes and colour treatments, while Solar System Scope covers all 14 maps as one set, which the task preferred.
- Keeping the old maps: their source and terms are still unknown.

## Consequences

- Anyone may reuse the code under MIT and the planet maps under CC BY 4.0, as long as the credit and the change notes travel with the maps.
- A new map, or a new size or format for one, changes README › Credits and `planetTextureProvenance.test.ts` in the same change.
- The service worker answers texture requests from its cache and refreshes them in the background, so a returning visitor sees the new maps from the second visit.
- Git history keeps the old maps.

## Confirmation

`src/tests/architecture/planetTextureProvenance.test.ts` fails when a planet map has no Credits row, is not loaded by `LOCAL_MAPS`, has the wrong size or ratio, is a PNG without alpha, or differs from the SHA-256 recorded when it was converted and checked. `src/tests/ui/settingsCredits.test.tsx` checks the Settings credit in both languages and that its links open in a new tab. Review: `LICENSE` still differs from `gh api licenses/mit --jq .body` only in its copyright line.

## Revisit when

Solar System Scope changes the pack's licence, a map from another source joins, the owner wants higher-resolution maps, or the owner wants a patent grant, copyleft or a trademark policy.
