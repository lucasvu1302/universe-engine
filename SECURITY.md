# Security

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately through GitHub instead: on this repository, open Security › Report a vulnerability, or go straight to [the private report form](https://github.com/lucasvu1302/universe-engine/security/advisories/new). The report stays between you and the maintainer until a fix is out.

Say where you found it (the live site, a local build or the Docker image), which browser and version you used, what an attacker could do, and how to reproduce it.

## Supported versions

3D Universe Engine has no numbered releases yet. Fixes go to the `main` branch, which is what [universe.lucasvu.io.vn](https://universe.lucasvu.io.vn) and the `ghcr.io/lucasvu1302/universe-engine:latest` image serve.

## What 3D Universe Engine does in your browser

- It has no account, no analytics and no API key, and it loads its own files from the site that serves it.
- It makes one request to another site: at start-up, the `detect-gpu` library downloads its graphics benchmark list from `unpkg.com` to choose a quality level. That request shows unpkg your IP address and the kind of graphics chip you have. Without a network connection the library cannot rate your chip, and the app starts at its lowest quality level.
- It keeps your settings and progress only in your browser's local storage, under `universe_engine_lang`, `universe_recent_experiences`, `universe_vip_bookmarks`, `universe_night_vision_red`, `universe_cosmic_passport_v1` and `universe_space_games_v1`. Clearing the site's data removes them.
- It uses the microphone only after you start voice commands. Voice commands and spoken replies use your browser's own speech recognition and speech synthesis, and some browsers, such as Chrome, process speech with their maker's online service.
- A production build registers a service worker (`/sw.js`) that caches the app's own files, so it also opens offline.
- A video or picture you capture stays on your device, and a share link goes to your clipboard only when you copy it.
- The Docker image serves the built files from an unprivileged nginx that sends `X-Content-Type-Options`, `X-Frame-Options` and `Referrer-Policy` headers.
