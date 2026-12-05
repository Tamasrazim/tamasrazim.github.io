// ---PARS---
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindSpeed;
uniform float uWindStrength;
uniform float uGust;
uniform float uWetness;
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

/*
 * Steady-state response of a damped second-order oscillator under sinusoidal
 * forcing. The transfer function supplies both amplitude attenuation and
 * phase lag, so stems, branches and leaves do not simply follow the same wave.
 */
float dampedResponse(float phase, float forcingHz, float naturalHz, float damping) {
  float ratio = forcingHz / max(naturalHz, 0.001);
  float realPart = 1.0 - ratio * ratio;
  float imagPart = 2.0 * damping * ratio;
  float gain = inversesqrt(max(realPart * realPart + imagPart * imagPart, 0.035));
  float lag = atan(imagPart, realPart);
  return sin(phase - lag) * clamp(gain, 0.48, 1.32);
}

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

  // Cantilever response: the soil line stays fixed; bending increases toward the crown.
  float bendProfile = height * height * (6.0 - 4.0 * height + height * height) / 3.0;
  float t = uTime;
  float speed = uWindSpeed;

  // A shared, advected gust field. Plants at nearby world positions experience
  // the same front, but phase and stiffness variation prevent a synchronized wave.
  float advection = 0.09 + speed * 0.045;
  float patchNow = wNoise(vec2(
    along * 0.026 - t * advection,
    across * 0.038 + t * 0.022
  ));
  float patchBefore = wNoise(vec2(
    along * 0.026 - (t - 0.48) * advection,
    across * 0.038 + (t - 0.48) * 0.022
  ));
  float gustNow = smoothstep(0.55, 0.82, patchNow);
  float gustBefore = smoothstep(0.55, 0.82, patchBefore);
  float gustFront = mix(gustBefore, gustNow, 0.34);

  // The crop-scale swell travels more slowly than the fine leaf turbulence.
  float swell = 0.5 + 0.5 * sin(
    along * 0.075 - t * (0.23 + speed * 0.24) +
    1.15 * sin(across * 0.026 + t * 0.052)
  );
  float aerodynamicLoad = clamp(
    (0.28 + 0.19 * uGust + 0.20 * swell + 0.43 * gustFront) *
    (0.68 + 0.56 * speed),
    0.12,
    1.24
  );
  float loadSquared = aerodynamicLoad * aerodynamicLoad;

  vec3 W = vec3(windDir.x, 0.0, windDir.y);
  vec3 P = vec3(crossDir.x, 0.0, crossDir.y);

  // Main stem: relatively stiff and strongly damped, with a small static wind lean.
  float stemHzA = 0.34 + speed * 0.12;
  float stemHzB = 0.57 + speed * 0.16;
  float stemWaveA = dampedResponse(
    t * stemHzA - along * 0.061 + phase,
    stemHzA, 1.48 + (1.0 - aInst.y) * 0.28, 0.76
  );
  float stemWaveB = dampedResponse(
    t * stemHzB - along * 0.094 + phase * 1.31 + 1.2,
    stemHzB, 1.82, 0.84
  );
  float stemSway = 0.72 * stemWaveA + 0.28 * stemWaveB;
  float lean = (0.10 + 0.39 * loadSquared) * WIND_AMP * plantStrength;
  float sway = stemSway * (0.026 + 0.055 * aerodynamicLoad) * WIND_AMP * plantStrength;

  vec3 off = W * (lean + sway) * bendProfile;
  off += P * dampedResponse(
    t * 0.30 - along * 0.047 + phase * 1.17 + 2.1,
    0.30, 1.35, 0.82
  ) * 0.010 * WIND_AMP * plantStrength * bendProfile;

  // Branches are lighter and less damped, so they lag and overshoot the main stem.
  float organPhase = aWind.z;
  float branchHz = 0.82 + speed * 0.22;
  float branchWave = dampedResponse(
    t * branchHz - along * 0.082 + phase * 0.58 + organPhase,
    branchHz, 1.48, 0.48
  );
  float branchTwist = dampedResponse(
    t * 0.70 - along * 0.054 + across * 0.042 + phase + organPhase * 1.3 + 1.0,
    0.70, 1.62, 0.58
  );
  off += (
    W * branchWave * 0.78 +
    P * branchTwist * 0.30 +
    vec3(0.0, 0.07 * branchWave, 0.0)
  ) * aWind.w * height * (0.020 + 0.050 * aerodynamicLoad) * WIND_AMP * 4.0 * plantStrength;

  // Leaf blades and petals respond to quicker turbulence, but damping suppresses jitter.
  float flutterHz = 2.7 + 2.1 * speed + 1.2 * aerodynamicLoad;
  float flutterPhase = t * flutterHz + organPhase * 2.9 +
    lp.x * 19.0 + lp.z * 17.0 + phase * 0.17;
  float flutter = dampedResponse(flutterPhase, flutterHz, 6.0, 0.88);
  float torsion = dampedResponse(flutterPhase * 0.71 + 1.3, flutterHz * 0.71, 5.2, 0.92);
  float wetMass = 1.0 - 0.38 * uWetness;
  float flutterAmp = (0.0018 + 0.0046 * aerodynamicLoad) * wetMass * WIND_AMP * 5.0 * plantStrength;
  off += (
    W * flutter +
    P * 0.58 * torsion +
    vec3(0.0, 0.16 * flutter, 0.0)
  ) * aWind.y * flutterAmp;

  // Small vertical compensation preserves approximate stem arc length under lateral bending.
  // Wet leaf blades gain mass, hang fractionally lower and flutter less in rain.
  off.y -= aWind.y * uWetness * height * 0.0014;
  off.y -= dot(off.xz, off.xz) * 0.48;

  off *= scale;
  mat3 im3 = mat3(im);
  return (transpose(im3) * off) / scale2;
}
// ---APPLY---
transformed += mustardWindOffset(position);
