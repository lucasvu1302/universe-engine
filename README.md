<h1 align="center">🌌 3D Universe Engine</h1>

<p align="center"><b>A real-time, interactive 3D universe that runs in your browser.</b><br>
Fly from the Sun to the edge of the observable universe, land on other worlds, run physics labs and play space games. No account, no API key, and it keeps working offline.</p>

<p align="center">
  <a href="https://universe.lucasvu.io.vn"><img src="https://img.shields.io/badge/live-universe.lucasvu.io.vn-0ea5e9" alt="Live site"></a>
  <a href="https://github.com/lucasvu1302/universe-engine/actions/workflows/docker-publish.yml"><img src="https://github.com/lucasvu1302/universe-engine/actions/workflows/docker-publish.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-555555" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://universe.lucasvu.io.vn"><b>Open it in your browser</b></a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#contributing">Contributing</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/images/solar-system.jpg" width="820" alt="The solar system around the Sun, with planet orbits, Earth's info panel and the orbital radar">
</p>

<p align="center">
  <img src="docs/images/earth.jpg" width="270" alt="Earth up close, with its cloud cover and a cyclone">
  <img src="docs/images/moon-landing.jpg" width="270" alt="The Apollo 11 lander on the Moon, with Earth above the horizon">
  <img src="docs/images/launch-orbit.jpg" width="270" alt="A Dragon capsule in low Earth orbit, 280 km above Earth">
</p>

> **100% Native • Zero API Keys • Zero Cost • Offline-First**

[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-r187-black.svg)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF.svg)](https://vitejs.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue.svg)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-38B2AC.svg)](https://tailwindcss.com/)

---

## ✨ 10 Master Systems (All Completed)

### 🎬 1. IMAX 2.39:1 Anamorphic Director Engine
- **Letterbox 2.39:1**: Cinematic aspect ratio with Panavision anamorphic blue streak lens flare.
- **Autonomous Choreography**: *Orbital Sunrise Drift*, *Saturn Ice Ring Skiing Flyby*, and *Jupiter Slingshot to Gargantua*.
- **Camera Shake**: Aerodynamic and gravitational turbulence near singularities.

### 🪐 2. Seamless Atmospheric Entry & Surface Landing
- **Supersonic Re-entry**: Ionizing plasma sheath flame wrapping around the camera view.
- **Mars Jezero Crater**: 3D procedural terrain, blowing volumetric dust storm particles, and blue Martian sunset.
- **Moon Sea of Tranquility**: Apollo 11 Lunar Module, American flag, astronaut footprints, and Earthrise in the airless sky.

### 🌀 3. 4D Spherical Wormhole & Miller's Ocean World
- **4D Wormhole Portal**: Spherical gravitational throat distortion orbiting Saturn.
- **Miller's Ocean World**: Endless alien ocean under the shadow of Gargantua with **1,200-meter towering megawaves**.
- **Time Dilation HUD**: *"1 Hour Here = 7 Years on Earth"* with 1.25-second acoustic ticking.

### ⚡ 4. High-Energy Relativistic Pulsar / Neutron Star
- 20 km ultra-dense spinning neutron core (600 RPM).
- Two sweeping relativistic radio emission beams and magnetosphere plasma ring.

### 💥 5. Universe Sandbox & Cataclysms
- **Meteor Impact**: Atmospheric fireball entry, supersonic shockwave blast, and cooling magma crater.
- **Tidal Disruption**: Asteroid spaghettified into a spiral stream swallowed by Gargantua, firing a gamma-ray burst.
- **Supernova Burst**: Core-collapse star explosion with expanding multi-colored remnant nebula.

### 🤖 6. AI TARS Autonomous Copilot (100% Native Web Speech API)
- Voice recognition and speech synthesis running 100% on browser native APIs (zero API keys).
- Interactive Hologram HUD with voice waveform, Honesty (95%), and Humor (75%) sliders.
- Responds to natural voice commands: *"Go to Mars"*, *"Cinema Mode"*, *"Play Music"*, *"Warp to Black Hole"*.

### 🛰️ 7. Historic Spacecraft & Offline Ephemeris
- **ISS (International Space Station)**: Low Earth Orbit with clickable 360° Cupola Observation Deck.
- **James Webb Space Telescope (JWST)**: 18 golden hexagonal mirrors and 5-layer sunshield at Sun-Earth L2.
- **Voyager 1 & 2**: Interstellar probes at 163 AU and 136 AU with Golden Record and telemetry ping.

### 🎵 8. Kepler's "Music of the Spheres" (Web Audio Synth)
- Native Web Audio API polyphonic ambient organ synthesizer.
- Chords modulated by the 8 planetary orbital speeds and time acceleration (10× to 1,000×).

### 🕳️ 9. Supermassive Relativistic Black Hole ("Gargantua")
- Pure black Event Horizon core, photon sphere ring ($1.5 R_s$), Doppler-beamed accretion disk, and dynamic billboarded Einstein lensing halo.

### 👓 10. Native W3C WebXR Support
- Immersive VR bridge for Apple Vision Pro and Meta Quest.

---

## Getting started

The quickest way is the live site, [universe.lucasvu.io.vn](https://universe.lucasvu.io.vn). It needs a browser with WebGL 2.

### Run it locally

You need Node.js 26 or later and [pnpm](https://pnpm.io/) 12.23 or later.

```bash
git clone https://github.com/lucasvu1302/universe-engine.git
cd universe-engine
pnpm install
pnpm dev
```

The dev server runs at http://localhost:3000.

### Run the Docker image

Every push to `main` publishes a `linux/amd64` image that serves the built site with nginx on port 8080:

```bash
docker run --rm -p 8080:8080 ghcr.io/lucasvu1302/universe-engine:latest
```

Then open http://localhost:8080.

### Checks

```bash
pnpm typecheck   # TypeScript
pnpm lint        # ESLint
pnpm test        # Vitest unit tests
pnpm test:e2e    # Playwright end-to-end tests in Desktop Chrome and Mobile Chrome
pnpm build       # Production build into dist/
```

---

## Contributing

Bug reports, ideas and pull requests are welcome.

- [Contributing](CONTRIBUTING.md): how to report a bug, suggest a feature or send a pull request, and the [Code of Conduct](CODE_OF_CONDUCT.md).
- [Security](SECURITY.md): how to report a vulnerability privately, and what the app does in your browser.
- [Decisions](DECISIONS.md) · [Changelog](CHANGELOG.md)

## Credits

The planet maps in `public/textures/planets/` come from the [Solar Textures](https://www.solarsystemscope.com/textures/) pack by [Solar System Scope](https://www.solarsystemscope.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and downloaded on 2026-12-01. Solar System Scope based them on NASA elevation and imagery data. We resized or converted some of them, as the table shows, and share the changed files under the same licence. The app shows this credit in **Settings** too, and the screenshots in `docs/images/` show these maps.

| File | Solar System Scope map | Changes |
| --- | --- | --- |
| `sun.jpg` | `2k_sun.jpg` | Resized to 1024×512 |
| `mercury.jpg` | `2k_mercury.jpg` | Resized to 1024×512 |
| `venus.jpg` | `2k_venus_surface.jpg` | Resized to 1024×512 |
| `earth_day.jpg` | `2k_earth_daymap.jpg` | Renamed only |
| `earth_night.jpg` | `8k_earth_nightmap.jpg` | Resized to 4096×2048 |
| `earth_clouds.png` | `2k_earth_clouds.jpg` | Resized to 1024×512, saved as a greyscale PNG whose alpha channel is the cloud brightness |
| `earth_specular.jpg` | `2k_earth_specular_map.tif` | Converted from TIFF to a greyscale JPEG |
| `moon.jpg` | `2k_moon.jpg` | Resized to 1024×512 |
| `mars.jpg` | `2k_mars.jpg` | Resized to 1024×512 |
| `jupiter.jpg` | `2k_jupiter.jpg` | Resized to 1024×512 |
| `saturn.jpg` | `2k_saturn.jpg` | Renamed only |
| `saturn_ring.png` | `2k_saturn_ring_alpha.png` | Renamed only |
| `uranus.jpg` | `2k_uranus.jpg` | Resized to 1024×512 |
| `neptune.jpg` | `2k_neptune.jpg` | Resized to 1024×512 |

An image, sound or model that someone else made joins the repository only with its source and a licence that allows sharing it, and gets a row here. `src/tests/architecture/planetTextureProvenance.test.ts` fails when a planet map has no row.

## License

3D Universe Engine's code and documentation are available under the [MIT License](LICENSE), © 2026 Lucasvu Labs.

The licence does not cover:

- **The name and the icon.** The 3D Universe Engine name and its app icon, the SVG drawn in `index.html` and `public/manifest.webmanifest`, are © 2026 Lucasvu Labs, all rights reserved. A fork or a copy that you distribute or host needs a name and an icon of its own.
- **The planet maps in `public/textures/planets/`, and the screenshots in `docs/images/` that show them.** The maps are Solar System Scope's, available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) rather than the MIT License. [Credits](#credits) lists where each one comes from and what we changed; keep that credit when you share the maps or the screenshots.
- **Dependencies.** Each package keeps its own licence. GSAP, for example, uses its [Standard "No Charge" License](https://gsap.com/standard-license).

The reasons are in [ADR-UNIV-2026-12-01-001](decisions/ADR-UNIV-2026-12-01-001-mit-licence-name-and-icon-kept-out-and-cc-by-planet-maps.md).
