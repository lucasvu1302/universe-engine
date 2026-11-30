precision highp float;

uniform vec3 uSunPosition;
uniform vec3 uAtmosphereColor;
uniform float uOpacity;

// P11 & P16 extension uniforms (safe 0.0 defaults when unbound)
uniform float uAtmosphereKind; // 0 = earth/default, 1 = mars, 2 = venus, 3 = titan
uniform float uDustStormLevel;
uniform float uSeasonPhase;
uniform float uTime;
uniform float uCameraFilter;

varying vec3 vNormal;
varying vec3 vWorldPosition;

float atmoHash(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

void main() {
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  vec3 norm = normalize(vNormal);

  float ndotv = dot(viewDir, norm);
  // BackSide outer atmospheric shell: -ndotv is 0 at vacuum outer edge and increases smoothly toward planet limb
  float limbDepth = clamp(-ndotv / 0.24, 0.0, 1.0);
  float fresnel = pow(limbDepth, 1.65) * smoothstep(0.05, 0.24, limbDepth);

  // Light incidence factor from Sun in world space
  vec3 sunDir = normalize(uSunPosition - vWorldPosition);
  float sunFactor = dot(norm, sunDir);

  // Smooth day lighting transition
  float dayFactor = smoothstep(-0.22, 0.38, sunFactor);

  // Sunset / Sunrise Rayleigh reddening along the terminator line
  float terminatorFactor = (1.0 - smoothstep(0.0, 0.28, abs(sunFactor))) * smoothstep(-0.35, 0.05, sunFactor);
  vec3 sunsetColor = vec3(1.0, 0.44, 0.14) * terminatorFactor * 0.85;

  vec3 skyColor = uAtmosphereColor * (dayFactor * 0.88 + 0.08) + sunsetColor;
  float extraAlpha = 0.0;

  if (uAtmosphereKind < 0.5) {
    // P11: Earth dual-band 557.7 nm (emerald green) + 630.0 nm (crimson) night airglow
    float nightMask = 1.0 - smoothstep(-0.18, 0.12, sunFactor);
    float airglowBand557 = exp(-pow((limbDepth - 0.52) / 0.14, 2.0));
    float airglowBand630 = exp(-pow((limbDepth - 0.34) / 0.12, 2.0));
    vec3 airglowCol =
      vec3(0.16, 0.92, 0.42) * airglowBand557 * 0.44 +
      vec3(0.88, 0.20, 0.24) * airglowBand630 * 0.20;
    skyColor += airglowCol * nightMask;
    extraAlpha += (airglowBand557 * 0.18 + airglowBand630 * 0.09) * nightMask;

    // P11: Noctilucent Polar Clouds (~82 km mesospheric ice wisps near polar twilight)
    float polarMask = smoothstep(0.70, 0.90, abs(norm.y));
    float summerMod = 0.65 + 0.35 * sin(uSeasonPhase + norm.y * 1.57);
    float wisp = 0.55 + 0.45 * sin(norm.x * 18.0 + norm.z * 14.0 + uTime * 0.15 + atmoHash(floor(norm * 12.0)) * 3.14);
    float nlc = polarMask * terminatorFactor * summerMod * wisp;
    skyColor += vec3(0.56, 0.86, 1.0) * nlc * 0.72;
    extraAlpha += nlc * 0.28;
  } else if (uAtmosphereKind < 1.5) {
    // P16: Mars blue forward-scattered Mie sunset terminator & limb refraction + dusty butterscotch day scatter
    float forwardMie = pow(max(dot(-viewDir, sunDir), 0.0), 3.6);
    float blueTerminator = terminatorFactor * (0.45 + 0.85 * forwardMie);
    vec3 marsBlueMie = vec3(0.36, 0.66, 0.98) * blueTerminator * 1.05;
    vec3 dustyOchre = vec3(0.88, 0.60, 0.36) * dayFactor * (0.35 + 0.65 * clamp(uDustStormLevel, 0.0, 1.0));
    skyColor = mix(skyColor, dustyOchre, 0.55) + marsBlueMie;
    extraAlpha += blueTerminator * 0.24 + clamp(uDustStormLevel, 0.0, 1.0) * dayFactor * 0.18;
  }

  // Optional UV 365 nm filter enhancement
  if (uCameraFilter > 1.5 && uCameraFilter < 2.5) {
    skyColor = mix(skyColor, vec3(0.62, 0.46, 0.98), 0.45);
  }

  float opacityScale = clamp(uOpacity, 0.0, 1.0);
  float alpha = (fresnel * (dayFactor * 0.78 + 0.10) + extraAlpha) * opacityScale;

  gl_FragColor = vec4(skyColor, clamp(alpha, 0.0, 0.92));
}
