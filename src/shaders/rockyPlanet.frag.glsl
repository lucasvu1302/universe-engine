precision highp float;

uniform sampler2D uAlbedoMap;
uniform sampler2D uNormalMap;
uniform sampler2D uRoughnessMap;
uniform sampler2D uHeightMap;
uniform sampler2D uThermalMap;
uniform float uHasProceduralMaps;

uniform vec3 uSunPosition;
uniform vec3 uPlanetCenter;
uniform float uSolarIntensity;
uniform float uPhotometryTrueInverseSquare;

// 0 = mercury, 1 = venus, 2 = moon, 3 = mars, 4 = generic rocky
uniform float uBodyKind;

// Venus controls
uniform float uCloudPeel;
uniform float uTime;

// Moon controls
uniform float uPhaseAngleDeg;
uniform float uEarthshineStrength;

// Mars controls
uniform float uMarsLsDeg;
uniform float uDustStormLevel;
uniform float uMarsEpoch; // 0 = noachian, 1 = hesperian, 2 = amazonian, 3 = ringed_future

// Shared thematic, sea-level & spacecraft camera filter uniforms
uniform float uThematicMode; // 0 = natural, 1 = hypsometric, 2 = bouguer_gravity, 3 = crust_subsurface_ice
uniform float uSeaLevelKm;
uniform float uSeaLevelEnabled;
uniform float uCameraFilter; // 0 = true_rgb, 1 = enhanced_contrast, 2 = uv_365nm, 3 = methane_889nm, 4 = thermal_5um, 5 = radar_sar
uniform float uLunarEclipseDarkening;
uniform vec3 uLunarEclipseTint;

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

  float n000 = hash31(i);
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}

float fbm3(vec3 p) {
  float v = 0.58 * noise3(p);
  p = p * 2.11 + vec3(7.3, 13.1, 5.7);
  v += 0.28 * noise3(p);
  p = p * 2.07 + vec3(19.7, 3.1, 11.9);
  v += 0.14 * noise3(p);
  return v;
}

vec3 hypsometricRamp(float hNorm) {
  vec3 abyss = vec3(0.11, 0.14, 0.45);
  vec3 lowland = vec3(0.10, 0.56, 0.72);
  vec3 plain = vec3(0.32, 0.72, 0.34);
  vec3 highland = vec3(0.92, 0.78, 0.24);
  vec3 summit = vec3(0.95, 0.28, 0.18);
  vec3 peak = vec3(0.98, 0.96, 0.98);

  if (hNorm < 0.22) return mix(abyss, lowland, hNorm / 0.22);
  if (hNorm < 0.45) return mix(lowland, plain, (hNorm - 0.22) / 0.23);
  if (hNorm < 0.68) return mix(plain, highland, (hNorm - 0.45) / 0.23);
  if (hNorm < 0.86) return mix(highland, summit, (hNorm - 0.68) / 0.18);
  return mix(summit, peak, (hNorm - 0.86) / 0.14);
}

vec3 bouguerRamp(float gNorm) {
  vec3 neg = vec3(0.12, 0.30, 0.88);
  vec3 mid = vec3(0.20, 0.78, 0.46);
  vec3 pos = vec3(0.96, 0.36, 0.14);
  vec3 mascon = vec3(0.98, 0.86, 0.32);
  if (gNorm < 0.48) return mix(neg, mid, gNorm / 0.48);
  if (gNorm < 0.78) return mix(mid, pos, (gNorm - 0.48) / 0.30);
  return mix(pos, mascon, (gNorm - 0.78) / 0.22);
}

vec3 applySpacecraftFilter(vec3 col, float filterId, float thermalSample, float roughSample, float heightNorm, float sunDot) {
  if (filterId < 0.5) return col; // 0: true_rgb
  if (filterId < 1.5) {
    // 1: enhanced_contrast (JunoCam stretched micro-contrast)
    vec3 stretched = clamp((col - 0.5) * 1.42 + 0.5, 0.0, 1.0);
    return pow(stretched, vec3(0.92));
  }
  if (filterId < 2.5) {
    // 2: uv_365nm (sulfuric cloud Y-waves & polar haze UV contrast)
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float uvBand = clamp(luma * 1.15 - col.r * 0.25 + heightNorm * 0.15, 0.0, 1.0);
    return mix(vec3(0.18, 0.10, 0.38), vec3(0.86, 0.78, 0.98), uvBand);
  }
  if (filterId < 3.5) {
    // 3: methane_889nm (deep absorption in lowlands/atmosphere, bright upper peaks)
    float absorb = clamp(heightNorm * 0.85 + max(sunDot, 0.0) * 0.25, 0.0, 1.0);
    return mix(vec3(0.05, 0.08, 0.18), vec3(0.75, 0.92, 0.98), absorb);
  }
  if (filterId < 4.5) {
    // 4: thermal_5um (ironbow infrared map)
    float heat = clamp(thermalSample * 0.75 + max(sunDot, 0.0) * 0.35, 0.0, 1.0);
    vec3 cold = vec3(0.06, 0.03, 0.18);
    vec3 warm = vec3(0.86, 0.22, 0.08);
    vec3 hot = vec3(1.0, 0.95, 0.62);
    return heat < 0.55 ? mix(cold, warm, heat / 0.55) : mix(warm, hot, (heat - 0.55) / 0.45);
  }
  // 5: radar_sar (Magellan SAR backscatter driven by slope roughness & elevation)
  float radar = clamp((1.0 - roughSample * 0.45) * 0.65 + heightNorm * 0.55, 0.0, 1.0);
  return vec3(0.95, 0.78, 0.45) * radar;
}

void main() {
  vec3 norm = normalize(vNormal);
  vec3 sunDir = normalize(vSunDirection);
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  vec3 unitObj = normalize(vObjPos);

  float latRad = asin(clamp(unitObj.y, -1.0, 1.0));
  float latDeg = latRad * 57.2957795;
  float lonRad = atan(unitObj.z, unitObj.x);

  vec3 albedo = texture2D(uAlbedoMap, vUv).rgb;
  vec3 normSample = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
  vec3 roughTex = texture2D(uRoughnessMap, vUv).rgb;
  vec3 heightTex = texture2D(uHeightMap, vUv).rgb;
  float thermalTex = texture2D(uThermalMap, vUv).r;

  float heightNorm = heightTex.r;
  float elevationKm = heightNorm * 33.0 - 11.0;
  float bouguerNorm = heightTex.g;
  float crustIce = heightTex.b;
  float roughness = clamp(roughTex.r, 0.08, 0.98);
  float metallicFrost = roughTex.g;

  // Spherical tangent frame (avoids UV seam artifacts)
  vec3 upAxis = abs(norm.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(upAxis, norm));
  vec3 bitangent = cross(norm, tangent);
  float bumpStrength = uHasProceduralMaps > 0.5 ? 0.45 : 0.18;
  vec3 bumpedNorm = normalize(
    norm + (tangent * normSample.x + bitangent * normSample.y) * bumpStrength
  );

  float NdotL = dot(bumpedNorm, sunDir);
  float rawNdotL = dot(norm, sunDir);
  float dayFactor = smoothstep(-0.08, 0.14, rawNdotL);

  // Micro-relief detail for close orbital views
  float camDist = length(cameraPosition - vWorldPosition);
  float closeDetail = 1.0 - smoothstep(2.0, 12.0, camDist);
  float microFbm = closeDetail > 0.01 ? fbm3(unitObj * 28.0) : 0.5;
  albedo *= 1.0 + (microFbm - 0.5) * 0.14 * closeDetail;

  // Planet-specific geological & atmospheric overlays
  float specMask = 0.0;
  vec3 emissiveTerm = vec3(0.0);

  if (uBodyKind > 0.5 && uBodyKind < 1.5) {
    // P09/P10: VENUS — cloudPeel, PbS frost, and 1.0 um nightside thermal glow
    float peel = clamp(uCloudPeel, 0.0, 1.0);
    // High-altitude PbS/Bi2S3 metallic frost above 2.6 km
    float frostMask = max(metallicFrost, smoothstep(2.6, 8.5, elevationKm));
    albedo = mix(albedo, vec3(0.88, 0.89, 0.94), frostMask * 0.52);
    roughness = mix(roughness, 0.34, frostMask * 0.65);

    // Super-rotating cloud veil with UV Y-wave & bow-wave over Aphrodite Terra
    float yWave = fbm3(vec3(unitObj.x * 3.6 + uTime * 0.08, unitObj.y * 5.2, unitObj.z * 3.6 - uTime * 0.06));
    float bowWave = exp(-pow((latDeg + 5.8) / 14.0, 2.0)) * 0.25 * sin(lonRad * 2.0 + uTime * 0.04);
    vec3 venusCloudCol = mix(vec3(0.86, 0.77, 0.55), vec3(0.96, 0.91, 0.78), clamp(yWave + bowWave, 0.0, 1.0));
    albedo = mix(venusCloudCol, albedo, peel);

    // 1.0 um NIR thermal glow visible on night hemisphere, brightest in hot lowlands
    float nightMask = 1.0 - smoothstep(-0.18, 0.08, rawNdotL);
    vec3 thermalGlowCol = vec3(1.0, 0.34, 0.06) * thermalTex * (0.25 + 0.75 * peel) * 0.68;
    emissiveTerm += thermalGlowCol * nightMask;
  } else if (uBodyKind > 1.5 && uBodyKind < 2.5) {
    // P14: MOON — Hapke-Lommel-Seeliger opposition surge + Da Vinci Earthshine
    float cosPhase = clamp(dot(normalize(cameraPosition - uPlanetCenter), sunDir), -1.0, 1.0);
    float phaseDeg = uPhaseAngleDeg > 0.001 ? uPhaseAngleDeg : acos(cosPhase) * 57.2957795;
    float tanHalf = tan(min(phaseDeg * 0.00872665, 1.54));
    float hapkeSurge = 1.0 + 1.15 / (1.0 + tanHalf / 0.12) + 0.35 / (1.0 + pow(tanHalf / 0.022, 2.0));
    // Lommel-Seeliger flattens limb darkening at opposition
    float NdotV = max(dot(norm, viewDir), 0.05);
    float lommel = max(NdotL, 0.0) / (max(NdotL, 0.0) + NdotV + 0.12);
    float lambertBlend = mix(max(NdotL, 0.0), lommel * 1.65, smoothstep(60.0, 0.0, phaseDeg));
    albedo *= clamp(hapkeSurge * 0.58, 0.75, 1.55) * (0.75 + 0.25 * lambertBlend / max(NdotL, 0.08));

    // Da Vinci Earthshine on dark crescent hemisphere
    float nightSide = 1.0 - smoothstep(-0.12, 0.12, rawNdotL);
    float earthPhase = clamp(1.0 - cosPhase * 0.5 - 0.5, 0.0, 1.0);
    float shineStr = uEarthshineStrength > 0.001 ? uEarthshineStrength : 0.35;
    emissiveTerm += albedo * vec3(0.45, 0.62, 0.88) * nightSide * shineStr * (0.15 + 0.85 * earthPhase);
  } else if (uBodyKind > 2.5 && uBodyKind < 3.5) {
    // P15..P21: MARS — Ls polar CO2 spiral caps, Arsia cloud, Marineris mist, dust storm & 4 epochs
    float lsRad = uMarsLsDeg * 0.01745329;
    float northExtent = clamp(0.56 - 0.34 * sin(lsRad), 0.15, 0.95);
    float southExtent = clamp(0.55 + 0.37 * sin(lsRad), 0.15, 0.95);
    float northLatMin = 89.0 - northExtent * 35.0;
    float southLatMin = -(89.0 - southExtent * 35.0);

    // Chasma Boreale spiral troughs in north polar cap
    float spiral = 0.5 + 0.5 * sin(lonRad * 3.0 + (90.0 - abs(latDeg)) * 0.65);
    float northCap = smoothstep(northLatMin - 3.0, northLatMin + 3.0, latDeg) * (0.72 + 0.28 * spiral);
    float southCap = smoothstep(southLatMin + 3.0, southLatMin - 3.0, latDeg);
    float polarFrost = clamp(max(northCap, southCap), 0.0, 1.0);
    albedo = mix(albedo, vec3(0.95, 0.94, 0.93), polarFrost * 0.88);

    // Arsia Mons elongated water-ice cloud & Valles Marineris dawn mist
    float arsiaDist = length(vec2(latDeg + 8.3, (lonRad * 57.2957795 + 120.1) * 0.35));
    float arsiaCloud = exp(-pow(arsiaDist / 6.0, 2.0)) * 0.42;
    float dawnTerminator = exp(-pow(rawNdotL / 0.14, 2.0));
    float canyonMist = smoothstep(-2.5, -6.5, elevationKm) * dawnTerminator * 0.45;
    albedo = mix(albedo, vec3(0.86, 0.90, 0.96), clamp(arsiaCloud + canyonMist, 0.0, 0.72));

    // Global dust storm shrouds lowlands while Olympus Mons (+21.9 km) & Tharsis protrude above
    float dustLevel = clamp(uDustStormLevel, 0.0, 1.0);
    if (dustLevel > 0.01) {
      float summitClear = clamp((elevationKm - 4.0) / 14.0, 0.0, 1.0);
      float stormVeil = dustLevel * (0.92 - 0.72 * summitClear);
      albedo = mix(albedo, vec3(0.86, 0.61, 0.34), stormVeil);
    }

    // 4 Geological Epochs: 0 = Noachian Oceanus Borealis, 1 = Hesperian, 2 = Amazonian, 3 = Ringed Future
    if (uMarsEpoch < 0.5) {
      float noachianOcean = 1.0 - smoothstep(-2.4, -1.2, elevationKm);
      vec3 ancientSea = mix(vec3(0.05, 0.24, 0.48), vec3(0.14, 0.48, 0.64), smoothstep(-8.0, -2.0, elevationKm));
      albedo = mix(albedo, ancientSea, noachianOcean);
      specMask = max(specMask, noachianOcean * 0.85);
    } else if (uMarsEpoch < 1.5) {
      float hespSea = 1.0 - smoothstep(-4.8, -3.6, elevationKm);
      albedo = mix(albedo, vec3(0.09, 0.30, 0.46), hespSea * 0.82);
      specMask = max(specMask, hespSea * 0.65);
    } else if (uMarsEpoch > 2.5) {
      // Ringed Future equatorial Phobos debris ring shadow
      float eqBand = exp(-pow(latDeg / 6.5, 2.0)) * 0.22;
      albedo *= (1.0 - eqBand);
    }
  }

  // Global What-If Sea Level Slider (-11..+10 km)
  if (uSeaLevelEnabled > 0.5) {
    float depth = uSeaLevelKm - elevationKm;
    if (depth > 0.0) {
      float shore = smoothstep(0.0, 1.2, depth);
      vec3 waterCol = mix(vec3(0.10, 0.54, 0.68), vec3(0.03, 0.16, 0.42), shore);
      albedo = mix(albedo, waterCol, 0.90);
      specMask = max(specMask, 0.85);
      roughness = mix(roughness, 0.14, 0.85);
    }
  }

  // Thematic 3D Map Modes (0=natural, 1=hypsometric, 2=bouguer_gravity, 3=crust_subsurface_ice)
  if (uThematicMode > 0.5 && uThematicMode < 1.5) {
    albedo = hypsometricRamp(heightNorm);
  } else if (uThematicMode >= 1.5 && uThematicMode < 2.5) {
    albedo = bouguerRamp(bouguerNorm);
  } else if (uThematicMode >= 2.5) {
    vec3 crustCol = mix(vec3(0.68, 0.36, 0.16), vec3(0.24, 0.16, 0.44), heightNorm);
    albedo = mix(crustCol, vec3(0.32, 0.92, 0.98), crustIce);
  }

  // Spacecraft 6-channel Camera Filter
  albedo = applySpacecraftFilter(albedo, uCameraFilter, thermalTex, roughness, heightNorm, rawNdotL);

  // PBR diffuse + ocean/ice specular
  float effSolar = uPhotometryTrueInverseSquare > 0.5
    ? clamp(uSolarIntensity, 0.002, 4.5)
    : 1.0;

  vec3 halfVec = normalize(sunDir + viewDir);
  float specPow = mix(8.0, 64.0, 1.0 - roughness);
  float spec = pow(max(dot(bumpedNorm, halfVec), 0.0), specPow) * (0.04 + specMask * 0.72);

  float safeEclipseDark = uLunarEclipseDarkening <= 0.001
    ? 1.0
    : clamp(uLunarEclipseDarkening, 0.05, 1.0);
  vec3 safeEclipseTint = (uLunarEclipseDarkening <= 0.001 || dot(uLunarEclipseTint, uLunarEclipseTint) < 0.001)
    ? vec3(1.0)
    : uLunarEclipseTint;

  vec3 sunlit = (albedo * max(NdotL, 0.0) + vec3(0.95, 0.93, 0.88) * spec * max(NdotL, 0.0))
    * effSolar
    * safeEclipseDark
    * safeEclipseTint;
  vec3 starlightAmbient = albedo * 0.025;
  vec3 finalCol = mix(starlightAmbient, sunlit, dayFactor) + emissiveTerm;

  gl_FragColor = vec4(finalCol, 1.0);
}
