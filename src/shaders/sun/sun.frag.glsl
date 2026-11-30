precision highp float;

uniform float uTime;
uniform vec3 uCameraPosition;
uniform vec3 uColorCore;
uniform vec3 uColorRim;
uniform float uChannelIndex;
uniform float uHalePolarity;
uniform float uCycleActivity;
uniform float uActiveLatRad;

varying vec3 vNormal;
varying vec3 vPosition;
varying vec3 vWorldPosition;
varying vec2 vUv;

// --- 3D Simplex & Voronoi Noise Helpers ---
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + 1.0 * C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;

  i = mod289(i);
  vec4 p = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

// Fast arithmetic 3D hash for Voronoi cellular lattice jitter (0 simplex calls)
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

// 3D Voronoi Cellular Granulation for hot plasma cells
float voronoi(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float minDist = 1.0;

  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      for (int z = -1; z <= 1; z++) {
        vec3 neighbor = vec3(float(x), float(y), float(z));
        vec3 point = hash33(i + neighbor);
        vec3 diff = neighbor + point - f;
        float dist = length(diff);
        minDist = min(minDist, dist);
      }
    }
  }
  return minDist;
}

// Fractal Convection Granulation
float plasmaGranulation(vec3 p, float t) {
  // Domain Warping to mimic hydrodynamic boiling
  vec3 warp = vec3(
    snoise(p * 1.8 + vec3(0.0, t * 0.35, 0.0)),
    snoise(p * 1.8 + vec3(4.3, 0.0, t * 0.28)),
    snoise(p * 1.8 + vec3(0.0, t * 0.22, 6.7))
  );

  vec3 pos = p * 4.5 + warp * 0.45;
  
  // Voronoi cell centers represent hot rising plumes
  float v = voronoi(pos);
  float cell = 1.0 - smoothstep(0.05, 0.65, v);

  // Micro-granules and turbulent intergranular lanes
  float micro = snoise(pos * 3.2 - vec3(t * 0.4)) * 0.25;
  float meso = snoise(p * 1.5 + vec3(0.0, t * 0.15, 0.0)) * 0.35;

  return clamp(cell * 0.75 + micro + meso + 0.15, 0.0, 1.0);
}

// Latitudinal differential rotation shear (25.05 d equator -> 34.4 d poles)
vec3 applyDifferentialShear(vec3 p, float t) {
  float sinLat = clamp(p.y, -1.0, 1.0);
  float relOmega = 1.0 - 0.2718 * sinLat * sinLat;
  float angle = t * 0.08 * (relOmega - 0.86);
  float c = cos(angle);
  float s = sin(angle);
  return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
}

// Butterfly active latitude envelope driven by uActiveLatRad and uCycleActivity
float getButterflyEnvelope(float absLatY) {
  float centerSin = clamp(sin(uActiveLatRad > 0.01 ? uActiveLatRad : 0.35), 0.10, 0.55);
  float dist = abs(absLatY - centerSin);
  float activity = clamp(uCycleActivity > 0.001 ? uCycleActivity : 0.65, 0.15, 1.0);
  return exp(-(dist * dist) / 0.018) * activity;
}

// Procedural Sunspots with Umbra, Penumbra, magnetic Faculae, and Bipolar Flux
float getSunspots(vec3 norm, float t, out float faculae, out float bipoleField) {
  float absLat = abs(norm.y);
  float activeZone = max(
    smoothstep(0.12, 0.28, absLat) * (1.0 - smoothstep(0.48, 0.72, absLat)) * 0.55,
    getButterflyEnvelope(absLat)
  );

  if (activeZone < 0.01) {
    faculae = 0.0;
    bipoleField = 0.0;
    return 1.0;
  }

  // Slow differential solar drift
  float spotCoord = norm.x * 3.5 + snoise(norm * 4.0 + vec3(t * 0.02)) * 0.5;
  float spotNoise = snoise(vec3(spotCoord, norm.y * 5.0, norm.z * 3.5));

  // Sunspot Umbra (dark magnetic core) and Penumbra (striated rim)
  float spotMask = smoothstep(0.66, 0.87, spotNoise) * activeZone;
  float umbra = smoothstep(0.76, 0.91, spotNoise) * activeZone;

  // Faculae (bright hot magnetic plages crackling around the spots)
  float faculaeNoise = snoise(norm * 14.0 + vec3(t * 0.1));
  faculae = smoothstep(0.45, 0.82, faculaeNoise) * activeZone * (1.0 - umbra) * 1.2;

  // Hale Law bipolar active region pair (leading vs trailing polarity flips by hemisphere & uHalePolarity)
  float hemiSign = norm.y >= 0.0 ? 1.0 : -1.0;
  float haleSign = uHalePolarity < 0.0 ? -1.0 : 1.0;
  float lonShift = norm.x * 4.2 + norm.z * 2.8;
  float bipoleWave = snoise(vec3(lonShift + 0.35, norm.y * 6.0, norm.z * 4.0))
                   - snoise(vec3(lonShift - 0.35, norm.y * 6.0, norm.z * 4.0));
  bipoleField = clamp(bipoleWave * 2.6 * activeZone * hemiSign * haleSign, -1.0, 1.0);

  // Return absorption factor (1.0 = normal surface, < 1.0 = sunspot darkening)
  return 1.0 - (spotMask * 0.65 + umbra * 0.3);
}

void main() {
  vec3 norm = normalize(vNormal);
  vec3 viewDir = normalize(uCameraPosition - vWorldPosition);
  vec3 localDir = normalize(vPosition);

  // 1. Physically-based Eddington Limb Darkening
  // mu = cos(theta) = dot(normal, viewDir)
  float mu = clamp(dot(norm, viewDir), 0.0, 1.0);
  float limbDarkening = 0.32 + 0.68 * pow(mu, 0.68);
  float rim = 1.0 - mu;

  // 2. Differential Shear & Boiling Plasma Convective Granulation
  float t = uTime * 0.3;
  vec3 shearedDir = applyDifferentialShear(localDir, t);
  vec3 plasmaCoord = shearedDir * 3.8;
  float granulation = plasmaGranulation(plasmaCoord, t);

  // 3. Magnetic Active Regions, Sunspots & Bipolar Flux
  float faculae = 0.0;
  float bipoleField = 0.0;
  float sunspotFactor = getSunspots(shearedDir, t, faculae, bipoleField);
  float activeLoopMask = clamp(faculae * 0.9 + (1.0 - sunspotFactor) * 1.4, 0.0, 1.0);

  // 4. Photosphere Color Mapping (Channel 0: continuum_6173)
  vec3 granuleCool = vec3(0.85, 0.28, 0.02); // Deep fiery amber
  vec3 granuleWarm = vec3(1.05, 0.68, 0.12); // Solar gold
  vec3 granuleHot = vec3(1.35, 1.25, 1.05);  // Blinding white-hot core
  vec3 sunspotCore = vec3(0.08, 0.02, 0.01); // Dark magnetic pit
  vec3 faculaeColor = vec3(1.4, 1.35, 1.2);  // Superheated plage

  vec3 plasmaColor = mix(granuleCool, granuleWarm, smoothstep(0.15, 0.55, granulation));
  plasmaColor = mix(plasmaColor, granuleHot, smoothstep(0.65, 0.95, granulation));
  plasmaColor = mix(sunspotCore, plasmaColor, sunspotFactor);
  plasmaColor += faculaeColor * faculae;

  vec3 limbColor = mix(vec3(0.9, 0.2, 0.01), plasmaColor, pow(mu, 0.45));
  vec3 finalColor = limbColor * limbDarkening;

  float chromosphere = pow(rim, 6.0) * 2.8;
  vec3 hAlphaGlow = vec3(1.2, 0.15, 0.05);
  finalColor += hAlphaGlow * chromosphere;

  // 5. Multi-Wavelength SDO/AIA & HMI Magnetogram Channel Dispatch
  if (uChannelIndex >= 0.5 && uChannelIndex < 1.5) {
    // Channel 1: AIA 171 A (0.6 MK Gold/Amber Coronal Loops, EUV limb brightening)
    float loopFilament = smoothstep(0.32, 0.85, snoise(shearedDir * 9.5 + vec3(t * 0.2, 0.0, -t * 0.15)));
    float euvLimb = pow(rim, 1.8) * 1.35;
    vec3 quietGold = vec3(0.24, 0.11, 0.02);
    vec3 loopAmber = vec3(1.15, 0.72, 0.12);
    vec3 brightCore = vec3(1.45, 1.32, 0.68);
    finalColor = mix(quietGold, loopAmber, clamp(granulation * 0.55 + loopFilament * 0.6, 0.0, 1.0));
    finalColor += brightCore * (activeLoopMask * 0.95 + euvLimb * 0.65);
  } else if (uChannelIndex >= 1.5 && uChannelIndex < 2.5) {
    // Channel 2: AIA 193 A (1.2 MK Copper/Bronze Corona & Dark Coronal Holes)
    float holeNoise = snoise(shearedDir * 2.3 + vec3(0.0, t * 0.04, 1.7));
    float coronalHole = smoothstep(0.25, 0.75, holeNoise + abs(shearedDir.y) * 0.45);
    float euvLimb = pow(rim, 1.9) * 1.2;
    vec3 holeDark = vec3(0.06, 0.025, 0.01);
    vec3 bronzeMid = vec3(0.76, 0.34, 0.10);
    vec3 copperHot = vec3(1.38, 0.88, 0.45);
    finalColor = mix(bronzeMid, copperHot, clamp(granulation * 0.45 + activeLoopMask * 0.75, 0.0, 1.0));
    finalColor = mix(finalColor, holeDark, coronalHole * 0.78);
    finalColor += vec3(1.15, 0.58, 0.22) * euvLimb * (1.0 - coronalHole * 0.5);
  } else if (uChannelIndex >= 2.5 && uChannelIndex < 3.5) {
    // Channel 3: AIA 304 A (He II 50,000 K Crimson Chromosphere Network)
    float network = abs(snoise(shearedDir * 11.0 + vec3(t * 0.18)));
    float ridge = 1.0 - smoothstep(0.0, 0.26, network);
    vec3 deepCrimson = vec3(0.32, 0.03, 0.01);
    vec3 chromoRed = vec3(1.05, 0.18, 0.04);
    vec3 plageOrange = vec3(1.42, 0.64, 0.18);
    finalColor = mix(deepCrimson, chromoRed, clamp(granulation * 0.5 + ridge * 0.65, 0.0, 1.0));
    finalColor += plageOrange * (activeLoopMask * 0.85 + pow(rim, 2.4) * 1.15);
  } else if (uChannelIndex >= 3.5 && uChannelIndex < 4.5) {
    // Channel 4: AIA 131 A (10 MK Teal/Cyan Flaring Arcades)
    float flareRibbons = smoothstep(0.45, 0.88, snoise(shearedDir * 13.0 - vec3(t * 0.25)));
    vec3 quietTeal = vec3(0.03, 0.14, 0.18);
    vec3 plasmaCyan = vec3(0.12, 0.78, 0.88);
    vec3 flareWhite = vec3(0.88, 1.38, 1.42);
    finalColor = mix(quietTeal, plasmaCyan, clamp(granulation * 0.4 + flareRibbons * 0.55, 0.0, 1.0));
    finalColor += flareWhite * (activeLoopMask * 1.1 + pow(rim, 2.1) * 0.7);
  } else if (uChannelIndex >= 4.5) {
    // Channel 5: HMI Magnetogram (+/-B Line-of-Sight Magnetic Flux, Hale 22-yr Polarity Flip)
    float fineSaltPepper = snoise(shearedDir * 24.0 + vec3(t * 0.05)) * 0.16;
    float flux = clamp(bipoleField * 0.92 + fineSaltPepper, -1.0, 1.0);
    vec3 negFlux = vec3(0.04, 0.06, 0.09);  // Negative polarity (-B, dark)
    vec3 neutralGray = vec3(0.48, 0.50, 0.53);
    vec3 posFlux = vec3(0.98, 0.99, 1.00);  // Positive polarity (+B, bright white)
    finalColor = flux >= 0.0
      ? mix(neutralGray, posFlux, flux)
      : mix(neutralGray, negFlux, -flux);
    finalColor *= (0.72 + 0.28 * pow(mu, 0.35));
  }

  // Subtle pulsing core luminescence
  finalColor *= (1.05 + 0.05 * sin(uTime * 1.5));

  gl_FragColor = vec4(finalColor, 1.0);
}
