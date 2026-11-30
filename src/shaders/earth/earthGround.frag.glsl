precision highp float;

uniform sampler2D uDayMap;
uniform sampler2D uNightMap;
uniform sampler2D uSpecularMap;
uniform sampler2D uCloudsMap;

// P11, P57, P58, P65, P72 extension uniforms (safe 0.0 defaults when unbound)
uniform float uSeasonMonth; // 0 = neutral, 1..12 = month of year
uniform float uSeaLevelKm;
uniform float uSeaLevelEnabled;
uniform float uThematicMode; // 0 = natural, 1 = hypsometric, 2 = bouguer, 3 = crust_ice
uniform float uCameraFilter; // 0..5 spacecraft filters
uniform float uSolarIntensity;
uniform float uPhotometryTrueInverseSquare;
uniform float uSunglintBoost;
uniform vec4 uEclipseMoonPosRadius[4];
uniform vec4 uEclipseUmbraPenumbra[4];

varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vSunDirection;
varying vec3 vObjPos;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);
  return mix(nxy0, nxy1, f.z);
}

float fbm2(vec3 p) {
  float v = 0.62 * noise3(p);
  p = p * 2.13 + vec3(7.1, 13.7, 5.3);
  v += 0.38 * noise3(p);
  return v;
}

vec3 earthHypsometricRamp(float hNorm) {
  vec3 abyss = vec3(0.05, 0.14, 0.42);
  vec3 shelf = vec3(0.12, 0.56, 0.74);
  vec3 land = vec3(0.28, 0.68, 0.32);
  vec3 mountain = vec3(0.86, 0.64, 0.22);
  vec3 peak = vec3(0.95, 0.95, 0.98);
  if (hNorm < 0.35) return mix(abyss, shelf, hNorm / 0.35);
  if (hNorm < 0.50) return mix(shelf, land, (hNorm - 0.35) / 0.15);
  if (hNorm < 0.80) return mix(land, mountain, (hNorm - 0.50) / 0.30);
  return mix(mountain, peak, (hNorm - 0.80) / 0.20);
}

vec3 earthFilterColor(vec3 col, float filterId, float elevNorm, float specMask, float sunDot) {
  if (filterId < 0.5) return col;
  if (filterId < 1.5) return clamp((col - 0.5) * 1.38 + 0.5, 0.0, 1.0);
  if (filterId < 2.5) {
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    return mix(vec3(0.14, 0.10, 0.36), vec3(0.84, 0.80, 0.98), clamp(luma * 1.15, 0.0, 1.0));
  }
  if (filterId < 3.5) {
    return mix(vec3(0.06, 0.12, 0.24), vec3(0.72, 0.90, 0.96), clamp(elevNorm * 0.8 + max(sunDot, 0.0) * 0.25, 0.0, 1.0));
  }
  if (filterId < 4.5) {
    float thermal = clamp((1.0 - specMask * 0.45) * 0.55 + max(sunDot, 0.0) * 0.45, 0.0, 1.0);
    return mix(vec3(0.08, 0.04, 0.22), vec3(1.0, 0.72, 0.22), thermal);
  }
  float sar = clamp((1.0 - specMask * 0.72) * 0.75 + elevNorm * 0.35, 0.0, 1.0);
  return vec3(0.92, 0.78, 0.48) * sar;
}

void main() {
  vec3 norm = normalize(vNormal);
  vec3 sunDir = normalize(vSunDirection);
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  vec3 unitObj = normalize(vObjPos);

  // Seamless 3D LEO micro-detail blend (zero GPU noise cost outside 7.5 units, e.g. LaunchScene & Solar Overview!)
  float camDist = length(cameraPosition - vWorldPosition);
  float leoDetail = 1.0 - smoothstep(1.4, 7.5, camDist);

  float warpA = 0.5;
  float fineRelief = 0.5;
  vec2 microWarp = vec2(0.0);
  if (leoDetail > 0.01) {
    warpA = fbm2(vObjPos * 26.0);
    fineRelief = fbm2(vObjPos * 88.0 + vec3(19.3, 7.7, 31.1));
    microWarp = (vec2(warpA, fineRelief) - 0.5) * (0.0044 * leoDetail);
  }
  vec2 detailUv = vec2(fract(vUv.x + microWarp.x), clamp(vUv.y + microWarp.y, 0.001, 0.999));

  // Surface light factor (-1.0 to 1.0)
  float NdotL = dot(norm, sunDir);
  float dayFactor = smoothstep(-0.08, 0.12, NdotL);

  // Sample satellite maps with fractal coastline sharpening at close LEO range
  vec3 dayColor = texture2D(uDayMap, detailUv).rgb;
  vec3 nightColor = texture2D(uNightMap, detailUv).rgb;
  float rawSpec = texture2D(uSpecularMap, detailUv).r;
  float specularMask = mix(
    rawSpec,
    smoothstep(0.35, 0.65, rawSpec + (fineRelief - 0.5) * 0.24),
    leoDetail
  );
  float landMask = 1.0 - specularMask;

  // Approximate planetary elevation (-11 km ocean trenches to +8.8 km mountains) for Sea Level & Thematic modes
  float synthNoise = fbm2(unitObj * 4.5);
  float landHeightKm = mix(0.2, 6.2, clamp(dot(dayColor, vec3(0.3, 0.5, 0.2)) * 1.1 + (synthNoise - 0.5) * 0.45, 0.0, 1.0));
  float oceanDepthKm = mix(-6.5, -0.2, synthNoise);
  float elevationKm = mix(landHeightKm, oceanDepthKm, specularMask);

  // P11: 12-month Seasonal Snow & NDVI shift when uSeasonMonth is active (> 0.5)
  float latDeg = asin(clamp(unitObj.y, -1.0, 1.0)) * 57.2957795;
  if (uSeasonMonth > 0.5) {
    float seasonRad = ((clamp(uSeasonMonth, 1.0, 12.0) - 1.0) / 12.0) * 6.2831853;
    float northSummer = -cos(seasonRad);
    float northSnowLat = 55.0 + 17.0 * northSummer;
    float southSnowLat = -(56.0 - 15.0 * northSummer);
    float snowMask = max(
      smoothstep(northSnowLat - 5.0, northSnowLat + 6.0, latDeg),
      smoothstep(southSnowLat + 5.0, southSnowLat - 6.0, latDeg)
    ) * landMask;
    dayColor = mix(dayColor, vec3(0.92, 0.95, 0.98), snowMask * 0.72);

    // Temperate NDVI green-up in local summer vs winter browning
    float tempBand = exp(-pow((abs(latDeg) - 42.0) / 18.0, 2.0)) * landMask;
    float hemiSummer = latDeg >= 0.0 ? northSummer : -northSummer;
    float ndviTint = clamp(hemiSummer * 0.22, -0.18, 0.22) * tempBand;
    dayColor.g = clamp(dayColor.g + ndviTint, 0.0, 1.0);
  }

  // Enrich close-up land topography & bathymetric sapphire oceans
  float terrainMod = 1.0 + ((fineRelief - 0.5) * 0.24 + (warpA - 0.5) * 0.12) * leoDetail * landMask;
  float oceanDepthMod = 0.95 + (warpA - 0.5) * 0.14 * leoDetail;
  vec3 landTint = (dayColor * 1.14 + vec3(0.022, 0.030, 0.024) * landMask) * terrainMod;
  vec3 oceanTint = max(dayColor * 1.12, vec3(0.04, 0.24, 0.58)) * oceanDepthMod;
  dayColor = mix(landTint, oceanTint, specularMask * 0.72);

  // P72: Interactive Sea-Level Slider (-11..+10 km)
  if (uSeaLevelEnabled > 0.5) {
    float waterDepth = uSeaLevelKm - elevationKm;
    if (waterDepth > 0.0) {
      vec3 floodedSea = mix(vec3(0.08, 0.44, 0.66), vec3(0.02, 0.14, 0.40), smoothstep(0.0, 3.0, waterDepth));
      dayColor = mix(dayColor, floodedSea, 0.92);
      specularMask = max(specularMask, 0.88);
    } else if (specularMask > 0.5) {
      // Exposed abyssal oceanic ridges when drained
      dayColor = mix(vec3(0.32, 0.27, 0.22), vec3(0.56, 0.48, 0.38), smoothstep(-8.0, -1.0, elevationKm));
      specularMask = 0.05;
    }
  }

  // P65: 3D Thematic Modes
  float elevNorm = clamp((elevationKm + 11.0) / 21.0, 0.0, 1.0);
  if (uThematicMode > 0.5 && uThematicMode < 1.5) {
    dayColor = earthHypsometricRamp(elevNorm);
  } else if (uThematicMode >= 1.5 && uThematicMode < 2.5) {
    float gNorm = clamp(0.45 + (synthNoise - 0.5) * 0.5 + landMask * 0.18, 0.0, 1.0);
    dayColor = mix(vec3(0.12, 0.34, 0.88), vec3(0.96, 0.42, 0.14), gNorm);
  } else if (uThematicMode >= 2.5) {
    float polarIce = smoothstep(64.0, 84.0, abs(latDeg));
    dayColor = mix(vec3(0.55, 0.32, 0.18), vec3(0.28, 0.88, 0.98), max(polarIce, specularMask * 0.4));
  }

  // P58: Spacecraft Filter
  dayColor = earthFilterColor(dayColor, uCameraFilter, elevNorm, specularMask, NdotL);

  // Organic FBM-sculpted cloud shadows cast onto oceans and continents
  vec2 shadowOffset = -sunDir.xy * 0.0035 + microWarp * 1.35;
  float rawCloudShadow = texture2D(uCloudsMap, vec2(fract(vUv.x + shadowOffset.x), clamp(vUv.y + shadowOffset.y, 0.001, 0.999))).r;
  float cloudFbm = mix(1.0, smoothstep(0.16, 0.84, rawCloudShadow * (0.76 + 0.48 * fineRelief)), leoDetail);
  float cloudShadow = mix(rawCloudShadow, cloudFbm, leoDetail);
  dayColor *= (1.0 - cloudShadow * 0.28);

  // Perturb normal subtly at close LEO range for continental relief & ocean capillary sheen
  vec3 detailNorm = normalize(
    norm + (vec3(fineRelief - 0.5, warpA - 0.5, fineRelief - warpA) * (0.14 * landMask + 0.045 * specularMask) * leoDetail)
  );
  float detailNdotL = mix(max(NdotL, 0.0), max(dot(detailNorm, sunDir), 0.0), leoDetail * 0.65);

  // Broad atmospheric ocean sun-sheen + sharp P11 Capillary Ocean Sunglint
  vec3 halfVector = normalize(sunDir + viewDir);
  float NdotH = max(dot(detailNorm, halfVector), 0.0);
  float broadSpec = pow(NdotH, 20.0) * specularMask * 0.52;
  float glintBoost = 1.0 + clamp(uSunglintBoost, 0.0, 2.0) * 0.55;
  float sunglint = pow(NdotH, 96.0) * specularMask * 0.92 * glintBoost;
  float specTotal = (broadSpec + sunglint) * (1.0 - cloudShadow * 0.85);
  vec3 specularColor = vec3(0.98, 0.95, 0.88) * specTotal * max(NdotL, 0.0);

  // Nocturnal city lights (only glow on the night side)
  vec3 cityLights = nightColor * (1.0 - dayFactor) * 2.5;

  // Starlight ambient fill for dark side
  vec3 ambient = dayColor * 0.02;

  // Moon transit eclipse umbra/penumbra shadow (safe 1.0 default when unbound)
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
        moonTransitShadow *= mix(0.06, 1.0, s);
      }
    }
  }

  // Natural sunlit surface scaled by optional 1/r^2 photometry
  float effSolar = uPhotometryTrueInverseSquare > 0.5 ? clamp(uSolarIntensity, 0.05, 4.0) : 1.0;
  vec3 sunlitGround = dayColor * detailNdotL * effSolar * moonTransitShadow;

  // Final composite: day side + ocean glint + night side city lights
  vec3 finalColor = mix(cityLights + ambient, sunlitGround + specularColor * effSolar * moonTransitShadow, dayFactor);

  gl_FragColor = vec4(finalColor, 1.0);
}
