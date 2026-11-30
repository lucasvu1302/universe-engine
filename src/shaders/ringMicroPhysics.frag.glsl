precision highp float;

uniform vec3 uSunPosition;
uniform vec3 uPlanetCenter;
uniform float uPlanetRadius;
uniform float uInnerRadius;
uniform float uOuterRadius;
uniform float uRingPreset; // 0 = Uranus (13 + epsilon + mu/nu), 1 = Jupiter (dust), 2 = Neptune (5 + Adams arcs), 3 = Quaoar (dual rings)
uniform vec3 uRingColor;
uniform float uOpacity;
uniform float uTime;
uniform float uOblateness;

varying vec2 vUv;
varying vec3 vWorldPosition;
varying vec3 vLocalPosition;
varying vec3 vNormal;

const float PI = 3.14159265359;

float ringBand(float r, float center, float width, float dr) {
  float edge = max(width, dr * 1.45);
  return exp(-pow((r - center) / edge, 2.0));
}

float wrapAngleRad(float d) {
  return atan(sin(d), cos(d));
}

// Evaluates Neptune's 5 discrete Adams ring arcs (Courage, Liberté, Égalité 1/2, Fraternité) within a 40° arc
float evaluateNeptuneAdamsArcs(float theta) {
  float c0 = radians(248.0); // Courage
  float c1 = radians(256.0); // Liberté
  float c2 = radians(264.0); // Égalité 1
  float c3 = radians(269.0); // Égalité 2
  float c4 = radians(280.0); // Fraternité

  float a0 = 0.72 * exp(-pow(wrapAngleRad(theta - c0) / radians(2.0), 2.0));
  float a1 = 0.92 * exp(-pow(wrapAngleRad(theta - c1) / radians(2.4), 2.0));
  float a2 = 0.86 * exp(-pow(wrapAngleRad(theta - c2) / radians(2.0), 2.0));
  float a3 = 0.84 * exp(-pow(wrapAngleRad(theta - c3) / radians(2.0), 2.0));
  float a4 = 1.00 * exp(-pow(wrapAngleRad(theta - c4) / radians(3.2), 2.0));

  return 0.08 + (a0 + a1 + a2 + a3 + a4);
}

void main() {
  float localR = length(vLocalPosition.xy);
  if (localR < uInnerRadius || localR > uOuterRadius) {
    discard;
  }

  float r = clamp((localR - uInnerRadius) / max(0.001, uOuterRadius - uInnerRadius), 0.0, 1.0);
  float dr = max(fwidth(r), 0.00035);
  float theta = atan(vLocalPosition.y, vLocalPosition.x) + uTime * 0.03;

  float density = 0.0;
  vec3 ringCol = uRingColor;

  if (uRingPreset < 0.5) {
    // --- URANUS (P37): 10 charcoal narrow rings + eccentric epsilon (5x wider at apoapse) + blue mu & red nu ---
    density += ringBand(r, 0.08, 0.008, dr) * 0.24; // Zeta
    density += ringBand(r, 0.16, 0.0045, dr) * 0.36; // Ring 6
    density += ringBand(r, 0.21, 0.0045, dr) * 0.40; // Ring 5
    density += ringBand(r, 0.26, 0.0045, dr) * 0.42; // Ring 4
    density += ringBand(r, 0.34, 0.006, dr) * 0.55; // Alpha
    density += ringBand(r, 0.41, 0.006, dr) * 0.58; // Beta
    density += ringBand(r, 0.48, 0.005, dr) * 0.48; // Eta
    density += ringBand(r, 0.54, 0.005, dr) * 0.52; // Gamma
    density += ringBand(r, 0.60, 0.005, dr) * 0.54; // Delta
    density += ringBand(r, 0.68, 0.0045, dr) * 0.34; // Lambda

    // Eccentric Epsilon ring: radial center shifts and width varies up to 5x between periapse and apoapse
    float eccMod = 0.5 - 0.5 * cos(theta - 0.4); // 0 at periapse, 1 at apoapse
    float epsCenter = 0.77 + 0.025 * (eccMod - 0.5);
    float epsWidth = mix(0.005, 0.025, eccMod); // 5x radial width expansion at apoapse
    float epsBand = ringBand(r, epsCenter, epsWidth, dr) * mix(0.95, 0.68, eccMod);
    density += epsBand;

    // Inner dusty reddish Nu ring & outer dusty blue Mu ring
    float nuBand = ringBand(r, 0.87, 0.011, dr) * 0.32;
    float muBand = ringBand(r, 0.96, 0.014, dr) * 0.28;
    density += nuBand + muBand;

    vec3 charcoalCol = uRingColor * 0.52;
    vec3 nuRedCol = vec3(0.84, 0.46, 0.38);
    vec3 muBlueCol = vec3(0.48, 0.74, 0.98);
    ringCol = charcoalCol;
    ringCol = mix(ringCol, vec3(0.72, 0.78, 0.84), clamp(epsBand, 0.0, 1.0));
    ringCol = mix(ringCol, nuRedCol, clamp(nuBand * 2.8, 0.0, 1.0));
    ringCol = mix(ringCol, muBlueCol, clamp(muBand * 3.2, 0.0, 1.0));
  } else if (uRingPreset < 1.5) {
    // --- JUPITER: Halo + Main Ring + Amalthea/Thebe Gossamer ---
    float halo = smoothstep(0.02, 0.24, r) * (1.0 - smoothstep(0.26, 0.42, r)) * 0.32;
    float mainRing = ringBand(r, 0.46, 0.036, dr) * 0.72;
    float gossamer = smoothstep(0.48, 0.58, r) * (1.0 - smoothstep(0.72, 0.98, r)) * 0.24;
    density = halo + mainRing + gossamer;
    ringCol = mix(vec3(0.68, 0.50, 0.36), vec3(0.84, 0.68, 0.52), mainRing);
  } else if (uRingPreset < 2.5) {
    // --- NEPTUNE (P40): 5 rings (Galle, Le Verrier, Lassell, Arago, Adams with 5 arcs in 40 deg) ---
    float adamsArcs = evaluateNeptuneAdamsArcs(theta);
    density += smoothstep(0.05, 0.16, r) * (1.0 - smoothstep(0.18, 0.28, r)) * 0.26; // Galle
    density += ringBand(r, 0.42, 0.010, dr) * 0.54; // Le Verrier
    density += smoothstep(0.46, 0.56, r) * (1.0 - smoothstep(0.62, 0.72, r)) * 0.22; // Lassell
    density += ringBand(r, 0.74, 0.008, dr) * 0.36; // Arago
    density += ringBand(r, 0.91, 0.013, dr) * 0.72 * clamp(adamsArcs, 0.08, 1.45); // Adams + 5 arcs
    ringCol = vec3(0.56, 0.78, 0.96);
  } else {
    // --- QUAOAR (P46): Dual icy clumped rings beyond the Roche limit ---
    float innerQuaoar = ringBand(r, 0.28, 0.055, dr) * (0.72 + 0.28 * cos(theta * 2.0));
    float outerQuaoar = ringBand(r, 0.76, 0.035, dr) * 0.56;
    density = innerQuaoar + outerQuaoar;
    ringCol = vec3(0.78, 0.87, 0.96);
  }

  if (density < 0.014) {
    discard;
  }

  vec3 sunDir = normalize(uSunPosition - vWorldPosition);
  vec3 viewDir = normalize(cameraPosition - vWorldPosition);
  float cosTheta = dot(-viewDir, sunDir);
  float forwardScatter = 1.0 + pow(max(cosTheta, 0.0), 4.0) * 1.45;
  float oppositionSurge = 1.0 + pow(max(-cosTheta, 0.0), 5.0) * 0.75;

  // Oblate planet globe shadow ray-spheroid intersection
  vec3 ringNorm = normalize(vNormal);
  float f = clamp(uOblateness, 0.0, 0.2);
  float invPolar = 1.0 / max(0.5, 1.0 - f);
  vec3 oc = uPlanetCenter - vWorldPosition;
  vec3 ocScaled = oc + ringNorm * (dot(oc, ringNorm) * (invPolar - 1.0));
  vec3 dirScaled = sunDir + ringNorm * (dot(sunDir, ringNorm) * (invPolar - 1.0));
  vec3 dNorm = normalize(dirScaled);
  float tproj = dot(ocScaled, dNorm);
  float shadow = 1.0;

  if (tproj > 0.0) {
    float distSq = dot(ocScaled, ocScaled) - (tproj * tproj);
    float radiusSq = uPlanetRadius * uPlanetRadius;
    if (distSq < radiusSq * 1.04) {
      shadow = smoothstep(radiusSq * 0.92, radiusSq * 1.02, distSq);
    }
  }

  float lightFactor = abs(dot(ringNorm, sunDir)) * 0.56 + 0.44;
  vec3 finalCol = ringCol * lightFactor * forwardScatter * oppositionSurge * (shadow * 0.92 + 0.08);
  float alpha = clamp(density * uOpacity * (0.85 + forwardScatter * 0.12), 0.0, 0.88);
  gl_FragColor = vec4(finalCol, alpha);
}
