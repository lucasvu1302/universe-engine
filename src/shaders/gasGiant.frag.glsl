precision highp float;

uniform sampler2D uSurfaceTexture;
uniform vec3 uSunPosition;
uniform vec3 uPlanetCenter;
uniform float uPlanetRadius;
uniform float uTime;
uniform float uPlanetType; // 0 = Jupiter, 1 = Saturn, 2 = Uranus, 3 = Neptune
uniform float uSeasonAngle; // 0..2*PI seasonal phase (Uranus 84-year Polar Hood)

// Generalized ring shadow & ringshine
uniform float uHasRings;
uniform vec3 uRingNormal;
uniform float uRingInnerRadius;
uniform float uRingOuterRadius;
uniform vec3 uRingTint;

// Up to 4 moon transit eclipse shadow discs (xyz = moon world pos, w = moon radius)
// and metadata (x = umbra radius, y = penumbra radius, z = active flag, w = intensity)
uniform vec4 uEclipseMoonPosRadius[4];
uniform vec4 uEclipseUmbraPenumbra[4];

// Spacecraft camera filter (0=true_rgb, 1=enhanced_contrast, 2=uv_365nm, 3=methane_889nm, 4=thermal_5um, 5=radar_sar)
uniform float uCameraFilter;
uniform float uSolarIntensity;
uniform float uPhotometryTrueInverseSquare;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vNormal;

const float PI = 3.14159265359;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm2(vec2 p) {
  float v = 0.55 * noise2(p);
  p = p * 2.07 + vec2(7.3, 13.1);
  v += 0.30 * noise2(p);
  p = p * 2.11 + vec2(19.7, 5.9);
  v += 0.15 * noise2(p);
  return v;
}

float wrapDeltaLon(float a, float b) {
  float d = mod(a - b + PI, 2.0 * PI) - PI;
  return d;
}

void main() {
  vec3 norm = normalize(vNormal);
  vec3 sunDir = normalize(uSunPosition - vWorldPosition);
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);

  float lat = (vUv.y - 0.5) * PI; // -PI/2 .. +PI/2
  float lon = (vUv.x - 0.5) * 2.0 * PI;
  float absLat = abs(lat);

  // Differential latitude zonal jet velocity profile
  float jetSpeed = 0.0;
  if (uPlanetType < 0.5) {
    // Jupiter: alternating prograde Equatorial Zone & NEB/SEB/NTB/STB shear jets
    jetSpeed = 0.045 * cos(lat * 3.0) + 0.032 * sin(lat * 11.0);
  } else if (uPlanetType < 1.5) {
    // Saturn: strong prograde equatorial super-jet
    jetSpeed = 0.055 * pow(max(cos(lat), 0.0), 2.0) + 0.018 * sin(lat * 9.0);
  } else if (uPlanetType < 2.5) {
    // Uranus: gentle mid-latitude prograde / weak equatorial retrograde
    jetSpeed = -0.014 * cos(lat * 2.0) + 0.022 * sin(absLat * 3.0);
  } else {
    // Neptune: supersonic retrograde -580 m/s equatorial jet
    jetSpeed = -0.072 * pow(max(cos(lat), 0.0), 1.6) + 0.025 * sin(absLat * 4.0);
  }

  float advectedLon = lon + jetSpeed * uTime;
  float khWave = sin(advectedLon * 10.0 + lat * 18.0) * 0.018 * smoothstep(0.08, 0.45, absLat);
  float swirl = fbm2(vec2(advectedLon * 2.4 + khWave * 12.0, lat * 9.5));
  float chevron = sin(advectedLon * 12.0 - abs(lat - 0.14) * 24.0) * exp(-pow((absLat - 0.14) / 0.10, 2.0));

  vec2 sampleUv = vec2(fract(vUv.x + jetSpeed * uTime * 0.12 + (swirl - 0.5) * 0.016), clamp(vUv.y + khWave * 0.25, 0.002, 0.998));
  vec3 baseTex = texture2D(uSurfaceTexture, sampleUv).rgb;
  vec3 cloudColor = baseTex;

  float highAltitudeMask = 0.0; // Used by 889 nm methane filter & shadow casting
  float thermal5umMask = 0.0;   // Used by 5 um nightside hot spots & thermal filter

  if (uPlanetType < 0.5) {
    // --- JUPITER (P22, P23) ---
    // Belts & Zones modulation (EZ, NEB, SEB, NTB, STB)
    float beltPattern = sin(lat * 16.0 + swirl * 1.4) * 0.5 + 0.5;
    vec3 zoneCream = vec3(0.93, 0.86, 0.74);
    vec3 beltRust = vec3(0.68, 0.41, 0.25);
    vec3 bandCol = mix(beltRust, zoneCream, beltPattern);
    cloudColor = mix(baseTex, bandCol, 0.44);
    cloudColor += vec3(0.06, 0.04, 0.02) * chevron * 0.5;

    // Great Red Spot (lat ~ -22 deg = -0.384 rad) with 6-day anticyclonic vortex spin
    float grsLat = -0.384;
    float grsLon = mod(0.45 - uTime * 0.008 + PI, 2.0 * PI) - PI;
    vec2 grsDelta = vec2(wrapDeltaLon(lon, grsLon) / 0.23, (lat - grsLat) / 0.115);
    float grsDist = length(grsDelta);
    if (grsDist < 1.35) {
      float vortexAngle = atan(grsDelta.y, grsDelta.x) - uTime * 0.45 + (1.35 - grsDist) * 2.8;
      float grsSwirl = 0.5 + 0.5 * sin(vortexAngle * 3.0 + swirl * 4.0);
      float grsCore = 1.0 - smoothstep(0.35, 1.0, grsDist);
      float grsCollar = smoothstep(0.85, 1.05, grsDist) * (1.0 - smoothstep(1.05, 1.35, grsDist));
      vec3 grsColor = mix(vec3(0.82, 0.26, 0.14), vec3(0.94, 0.48, 0.26), grsSwirl * 0.65);
      cloudColor = mix(cloudColor, grsColor, grsCore * 0.92);
      cloudColor = mix(cloudColor, zoneCream, grsCollar * 0.55);
      highAltitudeMask = max(highAltitudeMask, grsCore * 0.95);
    }

    // Oval BA (Red Spot Jr., lat ~ -33 deg = -0.576 rad)
    float baLat = -0.576;
    float baLon = mod(-1.35 - uTime * 0.011 + PI, 2.0 * PI) - PI;
    vec2 baDelta = vec2(wrapDeltaLon(lon, baLon) / 0.12, (lat - baLat) / 0.068);
    float baDist = length(baDelta);
    float baMask = 1.0 - smoothstep(0.4, 1.0, baDist);
    cloudColor = mix(cloudColor, vec3(0.86, 0.52, 0.36), baMask * 0.85);
    highAltitudeMask = max(highAltitudeMask, baMask * 0.7);

    // Juno Polar Cyclones: 8 North circumpolar octagonal cyclones + 5 South pentagonal cyclones
    float northPolarBand = smoothstep(1.22, 1.38, lat);
    if (northPolarBand > 0.01) {
      float nCyclone = 0.0;
      for (int k = 0; k < 8; k++) {
        float cLon = float(k) * (2.0 * PI / 8.0) + uTime * 0.04;
        float dL = wrapDeltaLon(lon, cLon);
        float dLat = lat - 1.40;
        float d = length(vec2(dL * 0.25, dLat));
        nCyclone = max(nCyclone, 1.0 - smoothstep(0.03, 0.095, d));
      }
      cloudColor = mix(cloudColor, vec3(0.56, 0.66, 0.78), northPolarBand * 0.35);
      cloudColor = mix(cloudColor, vec3(0.88, 0.82, 0.72), nCyclone * 0.65);
      thermal5umMask = max(thermal5umMask, nCyclone * 0.75);
    }

    float southPolarBand = smoothstep(1.22, 1.38, -lat);
    if (southPolarBand > 0.01) {
      float sCyclone = 0.0;
      for (int k = 0; k < 5; k++) {
        float cLon = float(k) * (2.0 * PI / 5.0) - uTime * 0.035;
        float dL = wrapDeltaLon(lon, cLon);
        float dLat = lat + 1.41;
        float d = length(vec2(dL * 0.25, dLat));
        sCyclone = max(sCyclone, 1.0 - smoothstep(0.035, 0.11, d));
      }
      cloudColor = mix(cloudColor, vec3(0.52, 0.63, 0.76), southPolarBand * 0.35);
      cloudColor = mix(cloudColor, vec3(0.86, 0.79, 0.68), sCyclone * 0.65);
      thermal5umMask = max(thermal5umMask, sCyclone * 0.75);
    }

    // 5 um deep thermal hot spots (NEB / SEB dry cloud clearings glowing in IR & nightside)
    float nebMask = exp(-pow((lat - 0.16) / 0.075, 2.0)) + 0.6 * exp(-pow((lat + 0.20) / 0.075, 2.0));
    float hotBreaks = smoothstep(0.66, 0.88, fbm2(vec2(advectedLon * 5.2, lat * 14.0)));
    thermal5umMask = max(thermal5umMask, nebMask * hotBreaks);
  } else if (uPlanetType < 2.5 && uPlanetType >= 1.5) {
    // --- URANUS (P36) ---
    // Cyan-aquamarine methane haze + 84-year Polar Hood modulated by uSeasonAngle
    vec3 uranusBase = mix(baseTex, vec3(0.45, 0.76, 0.84), 0.55);
    float hoodStrength = 0.35 + 0.65 * abs(sin(uSeasonAngle));
    float targetPoleSign = sin(uSeasonAngle) >= 0.0 ? 1.0 : -1.0;
    float polarMask = smoothstep(0.58, 1.15, lat * targetPoleSign);
    vec3 polarHoodCol = vec3(0.86, 0.94, 0.96);
    cloudColor = mix(uranusBase, polarHoodCol, polarMask * hoodStrength * 0.72);
    highAltitudeMask = max(highAltitudeMask, polarMask * hoodStrength * 0.8);
  } else if (uPlanetType >= 2.5) {
    // --- NEPTUNE (P39) ---
    // Cobalt methane atmosphere + supersonic retrograde -580 m/s winds + GDS + Scooter shadow
    vec3 neptuneBase = mix(baseTex, vec3(0.14, 0.34, 0.78), 0.52);
    float jetStreaks = fbm2(vec2(advectedLon * 3.6, lat * 12.0));
    cloudColor = mix(neptuneBase, vec3(0.24, 0.48, 0.90), jetStreaks * 0.35);

    // Great Dark Spot (GDS) at lat ~ -20 deg (-0.349 rad) with bright white companion cirrus
    float gdsLat = -0.349;
    float gdsLon = mod(0.2 - uTime * 0.025 + PI, 2.0 * PI) - PI;
    vec2 gdsDelta = vec2(wrapDeltaLon(lon, gdsLon) / 0.22, (lat - gdsLat) / 0.105);
    float gdsDist = length(gdsDelta);
    float gdsMask = 1.0 - smoothstep(0.45, 1.0, gdsDist);
    float gdsCompanion = smoothstep(0.65, 0.95, gdsDist) * (1.0 - smoothstep(0.95, 1.25, gdsDist)) * smoothstep(-0.2, 0.7, gdsDelta.y);
    cloudColor = mix(cloudColor, vec3(0.06, 0.13, 0.38), gdsMask * 0.85);
    cloudColor = mix(cloudColor, vec3(0.88, 0.95, 1.0), gdsCompanion * 0.78);
    highAltitudeMask = max(highAltitudeMask, gdsCompanion);

    // "Scooter" high-altitude methane cloud casting a displaced shadow on deep cobalt deck
    float scooterLat = -0.73;
    float scooterLon = mod(-0.9 - uTime * 0.045 + PI, 2.0 * PI) - PI;
    vec2 scooterDelta = vec2(wrapDeltaLon(lon, scooterLon) / 0.14, (lat - scooterLat) / 0.045);
    float scooterCloud = 1.0 - smoothstep(0.35, 1.0, length(scooterDelta));
    vec2 shadowShift = vec2(0.055 * sign(sunDir.x + 0.001), -0.025);
    float scooterShadow = 1.0 - smoothstep(0.4, 1.0, length(scooterDelta + shadowShift));
    cloudColor *= (1.0 - scooterShadow * 0.42 * (1.0 - scooterCloud));
    cloudColor = mix(cloudColor, vec3(0.94, 0.98, 1.0), scooterCloud * 0.92);
    highAltitudeMask = max(highAltitudeMask, scooterCloud);
  }

  // Generalized ring-on-planet shadow & ringshine (for ringed gas/ice giants)
  float ringShadow = 1.0;
  float ringshine = 0.0;
  if (uHasRings > 0.5) {
    float denom = dot(sunDir, uRingNormal);
    if (abs(denom) > 0.002) {
      float t = dot(uPlanetCenter - vWorldPosition, uRingNormal) / denom;
      if (t > 0.0) {
        vec3 hitPt = vWorldPosition + sunDir * t;
        float r = length(hitPt - uPlanetCenter);
        float normR = (r - uRingInnerRadius) / max(0.001, uRingOuterRadius - uRingInnerRadius);
        if (normR > 0.0 && normR < 1.0) {
          float ringDensity = sin(normR * PI) * 0.55;
          float grazingSoft = smoothstep(0.03, 0.18, abs(denom));
          ringShadow = mix(1.0, 1.0 - ringDensity, grazingSoft);
        }
      }
    }
    float ringViewZone = smoothstep(0.05, 0.55, abs(dot(norm, normalize(uRingNormal))));
    float nightMask = 1.0 - smoothstep(-0.15, 0.28, dot(norm, sunDir));
    ringshine = (0.04 + 0.09 * ringViewZone) * nightMask;
  }

  // Up to 4 moon transit umbra/penumbra shadow discs onto parent planet (P24)
  float moonTransitShadow = 1.0;
  for (int i = 0; i < 4; i++) {
    vec4 mp = uEclipseMoonPosRadius[i];
    vec4 up = uEclipseUmbraPenumbra[i];
    if (up.z > 0.5 && mp.w > 0.0) {
      vec3 toMoon = mp.xyz - vWorldPosition;
      float proj = dot(toMoon, sunDir);
      if (proj > 0.0) {
        float perpDist = length(toMoon - sunDir * proj);
        float umbraR = max(0.0, up.x);
        float penumbraR = max(umbraR + 0.001, up.y);
        float s = smoothstep(umbraR, penumbraR, perpDist);
        moonTransitShadow *= mix(0.04, 1.0, s);
      }
    }
  }

  float NdotL = max(dot(norm, sunDir), 0.0);
  float dayLighting = smoothstep(0.0, 0.22, NdotL);
  float nDotV = max(dot(norm, viewDir), 0.0);
  float limb = pow(nDotV, 0.34);

  float solarScale = uPhotometryTrueInverseSquare > 0.5 ? max(0.015, uSolarIntensity) : 1.0;

  // 5 um nightside hot-spot glow on dark hemisphere
  float nightSide = 1.0 - smoothstep(-0.18, 0.12, dot(norm, sunDir));
  vec3 nightHotGlow = vec3(1.0, 0.34, 0.04) * thermal5umMask * nightSide * 0.45;

  vec3 litColor = cloudColor * (dayLighting * ringShadow * moonTransitShadow * limb * solarScale + 0.03)
    + uRingTint * ringshine * solarScale
    + nightHotGlow;

  // Spacecraft camera filter modes (0..5, including 889 nm methane absorption band)
  if (uCameraFilter > 0.5 && uCameraFilter < 1.5) {
    // 1: enhanced_contrast (JunoCam)
    float luma = dot(litColor, vec3(0.299, 0.587, 0.114));
    litColor = clamp(mix(vec3(luma), litColor, 1.48) * 1.12, 0.0, 1.5);
  } else if (uCameraFilter >= 1.5 && uCameraFilter < 2.5) {
    // 2: uv_365nm
    float uvResp = dot(litColor, vec3(0.15, 0.35, 0.50)) + highAltitudeMask * 0.22;
    litColor = vec3(0.45, 0.58, 0.96) * uvResp;
  } else if (uCameraFilter >= 2.5 && uCameraFilter < 3.5) {
    // 3: methane_889nm (CH4 absorption darkens deep troposphere, brightens high-altitude hazes/storms)
    float ch4Signal = dot(litColor, vec3(0.25, 0.45, 0.30)) * 0.32 + highAltitudeMask * dayLighting * 0.85;
    litColor = vec3(0.75, 0.92, 0.88) * ch4Signal;
  } else if (uCameraFilter >= 3.5 && uCameraFilter < 4.5) {
    // 4: thermal_5um (5-micron deep infrared radiance)
    float irSignal = clamp(thermal5umMask * 1.15 + 0.16 * (1.0 - highAltitudeMask), 0.0, 1.3);
    litColor = mix(vec3(0.08, 0.02, 0.01), vec3(1.0, 0.46, 0.08), irSignal);
  } else if (uCameraFilter >= 4.5) {
    // 5: radar_sar
    float sar = clamp(dot(cloudColor, vec3(0.3, 0.5, 0.2)) * (0.65 + 0.5 * limb), 0.0, 1.2);
    litColor = vec3(0.70, 0.84, 0.94) * sar;
  }

  gl_FragColor = vec4(litColor, 1.0);
}
