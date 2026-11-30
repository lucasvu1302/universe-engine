// Shared Spacecraft Camera Filter Suite (P58)
// Modes:
//   0 = true_rgb          (Natural human-eye calibrated reflectance)
//   1 = enhanced_contrast (JunoCam-style local contrast & saturation boost)
//   2 = uv_365nm          (Venus UV wave / Rayleigh false-color)
//   3 = methane_889nm     (889 nm CH4 absorption darkening deep clouds, brightening high hazes)
//   4 = thermal_5um       (Deep 5 um infrared emission iron-bow map)
//   5 = radar_sar         (Magellan/Cassini SAR backscatter relief piercing cloud decks)

vec3 applySpacecraftFilter(
  vec3 baseColor,
  float filterMode,
  float elevationOrCloud,
  float thermalSignal,
  float ndotl
) {
  if (filterMode < 0.5) {
    return baseColor;
  }

  float lum = dot(baseColor, vec3(0.2126, 0.7152, 0.0722));

  // 1: enhanced_contrast (JunoCam)
  if (filterMode < 1.5) {
    vec3 saturated = mix(vec3(lum), baseColor, 1.48);
    vec3 stretched = clamp((saturated - 0.14) * 1.32 + 0.10, 0.0, 1.0);
    return clamp(stretched * (0.94 + 0.20 * elevationOrCloud), 0.0, 1.0);
  }

  // 2: uv_365nm
  if (filterMode < 2.5) {
    float uvAbsorber = clamp(1.0 - lum * 0.72 + (elevationOrCloud - 0.5) * 0.65, 0.0, 1.0);
    vec3 uvLow = vec3(0.16, 0.18, 0.42);
    vec3 uvHigh = vec3(0.86, 0.90, 1.0);
    vec3 uvCol = mix(uvLow, uvHigh, smoothstep(0.15, 0.88, uvAbsorber));
    return uvCol * (0.35 + 0.75 * max(ndotl, 0.0));
  }

  // 3: methane_889nm
  if (filterMode < 3.5) {
    float highCloud = smoothstep(0.32, 0.85, elevationOrCloud * 0.7 + lum * 0.45);
    vec3 deepMethane = vec3(0.02, 0.05, 0.12);
    vec3 brightHaze = vec3(0.68, 0.94, 1.0);
    return mix(deepMethane, brightHaze, highCloud) * (0.30 + 0.80 * max(ndotl, 0.0));
  }

  // 4: thermal_5um
  if (filterMode < 4.5) {
    float heat = clamp(thermalSignal * 0.75 + (1.0 - elevationOrCloud) * 0.35, 0.0, 1.0);
    vec3 cold = vec3(0.04, 0.02, 0.12);
    vec3 warm = vec3(0.82, 0.18, 0.04);
    vec3 hot = vec3(1.0, 0.88, 0.36);
    vec3 irRamp = heat < 0.5
      ? mix(cold, warm, heat * 2.0)
      : mix(warm, hot, (heat - 0.5) * 2.0);
    return irRamp;
  }

  // 5: radar_sar (Synthetic Aperture Radar cloud-piercing backscatter)
  float radarEcho = clamp(0.22 + elevationOrCloud * 0.78 + (lum - 0.5) * 0.25, 0.0, 1.0);
  vec3 sarDark = vec3(0.10, 0.09, 0.07);
  vec3 sarBright = vec3(0.96, 0.78, 0.44);
  return mix(sarDark, sarBright, smoothstep(0.12, 0.92, radarEcho));
}
