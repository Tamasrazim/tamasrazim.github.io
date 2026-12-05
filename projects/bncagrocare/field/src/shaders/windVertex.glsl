// ---PARS---
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform float uGust;
attribute vec4 aWind;   // x: height weight, y: blade flutter, z: organ phase, w: branchiness
attribute vec4 aInst;   // x: plant phase, y: plant wind strength

float wHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
    mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// Returns a wind displacement in the instance's local frame.
// The response approximates a flexible, root-fixed stem with damped organ motion.
vec3 mustardWindOffset(vec3 lp) {
  mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif

  float scale2 = max(dot(im[0].xyz, im[0].xyz), 1e-6);
  float scale = sqrt(scale2);
  vec3 plantOrigin = im[3].xyz;

  vec2 windDir = normalize(uWindDir);
  vec2 crossDir = vec2(-windDir.y, windDir.x);
  float along = dot(plantOrigin.xz, windDir);
  float across = dot(plantOrigin.xz, crossDir);

  float phase = aInst.x;
  float plantStrength = max(0.0, aInst.y) * uWindStrength;
  float height = clamp(aWind.x, 0.0, 1.0);
  // Cantilever-beam deflection under distributed loading: pinned at the soil,
  // with most of the visible displacement concentrated toward the upper stem.
  float bendProfile = height * height * (6.0 - 4.0 * height + height * height) / 3.0;
  float t = uTime;

  // Advected gust patches move across the field instead of appearing everywhere
  // at once. The previous sample gives stems a small, deterministic response lag.
  float patchNow = wNoise(vec2(
    along * 0.026 - t * 0.13,
    across * 0.038 + t * 0.022
  ));
  float patchBefore = wNoise(vec2(
    along * 0.026 - (t - 0.42) * 0.13,
    across * 0.038 + (t - 0.42) * 0.022
  ));
  float gustNow = smoothstep(0.55, 0.82, patchNow);
  float gustBefore = smoothstep(0.55, 0.82, patchBefore);
  float gustFront = mix(gustBefore, gustNow, 0.38);

  // Broad crop waves travel with the prevailing wind; smaller pulses remain local.
  float swell = 0.5 + 0.5 * sin(
    along * 0.075 - t * 0.46 +
    1.15 * sin(across * 0.026 + t * 0.06)
  );
  float load = clamp(
    0.28 + 0.21 * uGust + 0.20 * swell + 0.42 * gustFront,
    0.16,
    1.18
  );

  vec3 W = vec3(windDir.x, 0.0, windDir.y);
  vec3 P = vec3(crossDir.x, 0.0, crossDir.y);

  // Main stem: a steady aerodynamic lean with a slower, slightly lagged sway.
  float stemWaveA = sin(t * 0.78 - along * 0.068 + across * 0.022 + phase);
  float stemWaveB = sin(t * 1.13 - along * 0.11 + phase * 1.31 + 1.2);
  float stemSway = 0.68 * stemWaveA + 0.32 * stemWaveB;
  float lean = (0.12 + 0.55 * load) * WIND_AMP * plantStrength;
  float sway = stemSway * (0.035 + 0.055 * load) * WIND_AMP * plantStrength;

  vec3 off = W * (lean + sway) * bendProfile;
  off += P * sin(t * 0.66 - along * 0.052 + phase * 1.17 + 2.1) *
    0.008 * WIND_AMP * plantStrength * bendProfile;

  // Branches follow the main stem, but their own phase creates a softer delayed response.
  float organPhase = aWind.z;
  float branchWave = sin(t * 1.18 - along * 0.092 + phase * 0.58 + organPhase);
  float branchTwist = sin(t * 0.91 - along * 0.06 + across * 0.05 + phase + organPhase * 1.3 + 1.0);
  off += (
    W * branchWave * 0.78 +
    P * branchTwist * 0.28 +
    vec3(0.0, 0.08 * sin(t * 1.35 + organPhase + phase), 0.0)
  ) * aWind.w * height * (0.028 + 0.045 * load) * WIND_AMP * 4.0 * plantStrength;

  // Leaf blades and petals flutter faster than their supporting stems, with
  // amplitude tied to local airflow and strongest toward the blade margins/tips.
  float flutterPhase = t * (3.1 + 2.3 * load) +
    organPhase * 2.9 + lp.x * 19.0 + lp.z * 17.0 + phase * 0.17;
  float flutter = sin(flutterPhase);
  float torsion = sin(flutterPhase * 0.71 + 1.3);
  float flutterAmp = (0.0020 + 0.0055 * load) * WIND_AMP * 5.0 * plantStrength;
  off += (
    W * flutter +
    P * 0.6 * torsion +
    vec3(0.0, 0.2 * sin(flutterPhase * 1.17), 0.0)
  ) * aWind.y * flutterAmp;

  // A small downward correction preserves the approximate arc length of bent stems.
  off.y -= dot(off.xz, off.xz) * 0.48;

  off *= scale;
  mat3 im3 = mat3(im);
  return (transpose(im3) * off) / scale2;
}
// ---APPLY---
transformed += mustardWindOffset(position);
