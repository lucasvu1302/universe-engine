---
id: ADR-UNIV-2026-11-30-001
status: superseded
date: 2026-11-30
decision-makers: [owner]
scope: ["LICENSE", "README.md", "package.json", "index.html", "public/**", "src/engine/assets/**"]
supersedes: []
superseded-by: ADR-UNIV-2026-12-01-001
refs: ["owner request 2026-11-30: 'chuẩn bị open source và license dự án này check nookbar làm giống theo nhé'", "owner option card 2026-11-30: 'Loại khỏi MIT, thay sau (Recommended)'", "owner option card 2026-11-30: 'Dọn tài liệu, giữ tên app (Recommended)'", "owner option card 2026-11-30: 'Áp dụng giống nookbar (Recommended)'", SPEC-UNIV-2026-11-30-002]
---

# The code is under the MIT License, and the name, the icon and the planet maps stay out of it

## Rule

Keep LICENSE GitHub's MIT text with only 2026 and Lucasvu Labs filled in. The 3D Universe Engine name, the app icon and public/textures/planets stay outside it, as README › License says. Add a third-party image, sound or model only with its source and a redistributable licence.

## Context

The repository is public on GitHub but had no licence file, so its code was all rights reserved: nobody could legally reuse, change or redistribute it, and contributions came without terms. The README's last line said "MIT License" with nothing behind it. On 2026-11-30 the owner asked to prepare the repository for open source the way the nookbar repository was prepared that day (nookbar's licence record: MIT, held by Lucasvu Labs, with the name and the artwork kept out).

Two things here differ from nookbar:

- The 15 files in `public/textures/planets/` were added on 2026-09-03 (commit `53e3748`) without a recorded source. A comment in `AssetManager.ts` called them "NASA / Three.js public domain" maps, which nothing confirms. Three of them match the exact sizes of a copyrighted free map set by Planet Pixel Emporium (`saturn.jpg` 1800×900, `saturn_ring.jpg` 915×64, `mars.jpg` 1000×500), whose terms could not be checked and appear to restrict passing the maps along unchanged. `saturn_ring.png` is a 14-byte placeholder that no code loads. A licence for the repository cannot grant rights to images the project may not own.
- The production dependencies use MIT, ISC, BSD-3-Clause, Apache-2.0 or Zlib, except `gsap`, which uses GSAP's Standard "No Charge" License. The repository depends on these packages and vendors none of them.

The owner chose, in option cards that day, to keep the planet maps out of the licence and replace them in a later change.

## Decision

- `LICENSE` is GitHub's MIT template (`gh api licenses/mit --jq .body`) with the year 2026 and the holder Lucasvu Labs, byte for byte the same file as nookbar's. Nothing else in it changes, so GitHub recognises it as MIT. `package.json` says `"license": "MIT"`.
- The licence covers the code, tests, scripts, documentation and decision records in the repository, except what the next points name.
- It does not cover the 3D Universe Engine name or the app icon, the SVG drawn in `index.html` and `public/manifest.webmanifest`: both stay © 2026 Lucasvu Labs, all rights reserved. A fork or a copy that is distributed or hosted needs a name and an icon of its own.
- It does not cover the planet maps in `public/textures/planets/`. README › License says so, and the comment in `AssetManager.ts` no longer calls them public domain. A later change replaces them with maps whose licence allows redistribution, credits them as that licence asks, and supersedes this record.
- A third-party image, sound or model joins the repository only with its source and a licence that allows redistribution, named in its pull request. CONTRIBUTING.md and the pull request template ask for both.
- Dependencies keep their own licences; README › License says so and names GSAP's.
- The README shows a licence badge that links to `LICENSE`, and CHANGELOG's `[Unreleased]` names the licence.

## Rejected alternatives

- Apache-2.0 or GPL-3.0: the owner asked to follow nookbar, which chose MIT for its short text and its reach.
- Writing the exceptions into `LICENSE`: GitHub would no longer recognise the file as MIT.
- Leaving the planet maps under the repository's licence by default: it claims rights the project may not hold, since a copyrighted or CC BY map cannot be relicensed as MIT.
- Deleting the planet maps now: the scenes that load them would lose their surfaces until replacements land; the owner chose to replace them later.
- The owner's own name as the holder: personal data in every copy, while nookbar already names Lucasvu Labs.
- No licence: a public repository whose code nobody may reuse, with contributions that come without terms.

## Consequences

- Anyone may use, change and redistribute the code, closed-source too, as long as the copyright and permission notice stays with it. A copy that is distributed or hosted needs a name and an icon of its own, and may not reuse the planet maps on the MIT License's terms.
- Under GitHub's Terms of Service, a contribution to a repository with a licence notice comes in under that licence.
- Relicensing later needs the consent of everyone whose contribution has landed by then.
- Until they are replaced, the live site and the Docker image still serve the planet maps, and git history keeps them after the replacement.

## Confirmation

Review: `LICENSE` differs from `gh api licenses/mit --jq .body` only in its copyright line. Once pushed, the repository's About sidebar shows the MIT License. README › License names what the licence leaves out, and CONTRIBUTING.md and the pull request template ask for a new asset's source and licence.

## Revisit when

The planet maps are replaced (the new record lists their sources, licences and credits), a file under another licence joins the repository, or the owner wants a patent grant, copyleft or a trademark policy.
