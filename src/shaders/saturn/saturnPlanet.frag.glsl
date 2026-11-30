precision highp float;

uniform sampler2D uSurfaceTexture;
uniform vec3 uSunPosition;
uniform vec3 uRingNormal;
uniform vec3 uPlanetCenter;
uniform float uRingInnerRadius;
uniform float uRingOuterRadius;

// Wave 31 extensions (safe default 0.0 when unset by legacy callers)
uniform float uTime;
uniform float uGreatWhiteSpot;
uniform float uWinterBlueStrength;
uniform float uOblateness;
uniform vec4 uEclipseMoonPosRadius[4];
uniform vec4 uEclipseUmbraPenumbra[4];

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vNormal;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec3 norm = normalize(vNormal);
  vec3 sunDir = normalize(uSunPosition - vWorldPosition);
  vec3 ringNorm = normalize(uRingNormal);

  float lat = (vUv.y - 0.5) * PI;
  float lon = (vUv.x - 0.5) * 2.0 * PI;

  // Surface texture
  vec3 surfaceColor = texture2D(uSurfaceTexture, vUv).rgb;

  // P29: Rotating 6-sided North Polar Hexagon (30,000 km Rossby wave around ~78 deg N)
  if (lat > 1.02) {
    float coLat = max(0.0, PI * 0.5 - lat); // 0 at North Pole, ~0.21 at 78 deg N
    float hexTheta = lon - uTime * 0.032;
    float hexWave = 1.0 + 0.085 * cos(6.0 * hexTheta) + 0.015 * cos(12.0 * hexTheta);
    float hexR = coLat / max(0.001, 0.22 * hexWave);
    float hexJet = exp(-pow((hexR - 1.0) / 0.14, 2.0));
    float hexCore = 1.0 - smoothstep(0.18, 0.98, hexR);
    vec3 hexEdgeCol = vec3(0.46, 0.62, 0.72);
    vec3 hexEyeCol = vec3(0.32, 0.44, 0.58);
    surfaceColor = mix(surfaceColor, hexEyeCol, hexCore * 0.58);
    surfaceColor = mix(surfaceColor, hexEdgeCol, hexJet * 0.78);
  }

  // P29: Winter hemisphere Cassini cerulean blue shift (Rayleigh scattering where UV-shadowed)
  float sunPole = dot(normalize(uSunPosition - uPlanetCenter), ringNorm);
  float winterSide = sunPole >= 0.0 ? smoothstep(0.12, 0.78, -sin(lat)) : smoothstep(0.12, 0.78, sin(lat));
  float winterMix = clamp(winterSide * (0.42 + uWinterBlueStrength * 0.45), 0.0, 0.75);
  surfaceColor = mix(surfaceColor, vec3(0.44, 0.66, 0.84), winterMix);

  // P29: Great White Spot seasonal storm toggle
  if (uGreatWhiteSpot > 0.5) {
    float gwsLat = 0.61; // ~35 deg N
    float gwsLon = mod(0.4 - uTime * 0.02 + PI, 2.0 * PI) - PI;
    float dLon = mod(lon - gwsLon + PI, 2.0 * PI) - PI;
    float stormCore = 1.0 - smoothstep(0.18, 1.0, length(vec2(dLon / 0.24, (lat - gwsLat) / 0.09)));
    float tailTrail = exp(-pow((lat - gwsLat) / 0.06, 2.0)) * smoothstep(-1.4, 0.0, dLon) * (1.0 - smoothstep(0.0, 0.25, dLon));
    float turbulence = noise2(vec2(lon * 8.0, lat * 16.0));
    surfaceColor = mix(surfaceColor, vec3(0.97, 0.97, 0.95), clamp(stormCore * 0.92 + tailTrail * 0.45 * turbulence, 0.0, 0.95));
  }

  // Day lighting with soft terminator
  float NdotL = max(dot(norm, sunDir), 0.0);
  float dayLighting = smoothstep(0.0, 0.25, NdotL);

  // P35: Derivative-filtered Cassini ring shadow with solar penumbra softening & oblate geometry
  float denom = dot(sunDir, ringNorm);
  float ringShadow = 1.0;

  if (abs(denom) > 0.002) {
    float oblateFactor = uOblateness > 0.001 ? uOblateness : 0.09796;
    vec3 planetOffset = vWorldPosition - uPlanetCenter;
    // Slight oblate surface projection correction along polar axis
    vec3 oblatePos = uPlanetCenter + planetOffset - ringNorm * (dot(planetOffset, ringNorm) * oblateFactor * 0.15);
    float t = dot(uPlanetCenter - oblatePos, ringNorm) / denom;
    if (t > 0.0) {
      vec3 intersectPoint = oblatePos + sunDir * t;
      float r = length(intersectPoint - uPlanetCenter);
      float normR = (r - uRingInnerRadius) / max(0.001, (uRingOuterRadius - uRingInnerRadius));
      float fw = clamp(fwidth(normR) * 1.65, 0.005, 0.24);

      if (normR > -fw && normR < 1.0 + fw) {
        float cRing = smoothstep(0.14 - fw, 0.2 + fw, normR) * (1.0 - smoothstep(0.38 - fw, 0.38 + fw, normR));
        float bRing = smoothstep(0.38 - fw, 0.38 + fw, normR) * (1.0 - smoothstep(0.715 - fw, 0.725 + fw, normR));
        float aRing = smoothstep(0.768 - fw, 0.778 + fw, normR) * (1.0 - smoothstep(0.955 - fw, 0.965 + fw, normR));
        float enckeGap = smoothstep(0.902 - fw, 0.908 + fw, normR) * (1.0 - smoothstep(0.922 - fw, 0.928 + fw, normR));
        float outerEnvelope = smoothstep(0.0, 0.05 + fw, normR) * (1.0 - smoothstep(0.95 - fw, 1.0 + fw, normR));

        float opticalBlock = (cRing * 0.40 + bRing * 0.78 + aRing * 0.62 * (1.0 - enckeGap * 0.72)) * outerEnvelope;
        float rawShadow = 1.0 - clamp(opticalBlock, 0.0, 0.80);

        float grazingSoft = smoothstep(0.03, 0.18, abs(denom));
        ringShadow = mix(1.0, rawShadow, grazingSoft);
      }
    }
  }

  // Moon transit eclipse discs (up to 4 moons, e.g. Titan/Rhea/Tethys)
  float moonShadow = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 mp = uEclipseMoonPosRadius[i];
    vec4 up = uEclipseUmbraPenumbra[i];
    if (up.z > 0.5 && mp.w > 0.0) {
      vec3 toMoon = mp.xyz - vWorldPosition;
      float proj = dot(toMoon, sunDir);
      if (proj > 0.0) {
        float d = length(toMoon - sunDir * proj);
        float s = smoothstep(max(0.0, up.x), max(up.x + 0.001, up.y), d);
        moonShadow *= mix(0.06, 1.0, s);
      }
    }
  }

  // Atmospheric limb brightening & darkening
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float nDotV = max(dot(norm, viewDir), 0.0);
  float limb = pow(nDotV, 0.36);

  // Authentic Cassini Kronian "ring-shine": sunlight scattered off icy B/A rings illuminating Saturn's night hemisphere
  float latFromRing = abs(dot(norm, ringNorm));
  float ringViewZone = smoothstep(0.04, 0.55, latFromRing) * (1.0 - smoothstep(0.55, 0.98, latFromRing));
  float nightMask = 1.0 - smoothstep(-0.15, 0.28, dot(norm, sunDir));
  float ringShine = (0.065 + 0.15 * ringViewZone) * nightMask;

  // Golden-blue Rayleigh atmospheric limb haze
  float fresnelRim = pow(1.0 - nDotV, 3.2);
  vec3 atmosphericHaze = mix(vec3(0.42, 0.58, 0.85), vec3(0.95, 0.82, 0.58), dayLighting) * fresnelRim * (0.14 + 0.26 * dayLighting);

  vec3 finalColor = surfaceColor * (dayLighting * ringShadow * moonShadow * limb + ringShine + 0.035) + atmosphericHaze;

  gl_FragColor = vec4(finalColor, 1.0);
}
