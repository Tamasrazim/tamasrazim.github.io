// ---PARS---
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
uniform float uGust;
attribute vec4 aWind;   // x: height weight, y: flutter weight, z: organ phase, w: branchiness
attribute vec4 aInst;   // x: plant phase, y: plant wind strength

float wHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float wNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
             mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Returns the wind displacement in the instance's local frame.
vec3 mustardWindOffset(vec3 lp) {
  mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  float s2 = max(dot(im[0].xyz, im[0].xyz), 1e-6);
  float s = sqrt(s2);
  vec3 basePos = im[3].xyz;
  vec2 d2 = normalize(uWindDir);
  vec2 pr = vec2(-d2.y, d2.x);
  float along = dot(basePos.xz, d2);
  float across = dot(basePos.xz, pr);
  float ph = aInst.x;
  float h = aWind.x;
  float h2 = h * h;
  float t = uTime;

  // slow rolling swell + travelling gust patches (different across the field)
  float swell = 0.5 + 0.5 * sin(along * 0.13 - t * 1.35 + 1.6 * sin(across * 0.045 + t * 0.11));
  float g = wNoise(vec2(along * 0.05 - t * 1.1, across * 0.07 + t * 0.06));
  float gust = smoothstep(0.38, 0.82, g);
  float amp = (0.32 + 0.30 * swell + 0.75 * gust + 0.55 * uGust) * uWindStrength * aInst.y;

  vec3 W = vec3(d2.x, 0.0, d2.y);
  vec3 P = vec3(pr.x, 0.0, pr.y);

  // 1. plant scale lean (grows with height squared -> flexible stem)
  vec3 off = W * (amp * h2 * WIND_AMP);
  // 2. plant scale oscillation, every plant on its own phase
  float sw1 = sin(t * (1.55 + 0.5 * gust) + ph + along * 0.35);
  float sw2 = sin(t * (1.15 + 0.4 * gust) + ph * 1.37 + 1.1 + across * 0.3);
  off += (W * sw1 * 0.55 + P * sw2) * (0.010 + 0.030 * amp) * h2 * WIND_AMP * 5.0;
  // 3. branch level secondary motion, delayed by the organ phase
  float bp = aWind.z;
  float b1 = sin(t * 2.3 + ph + bp);
  float b2 = sin(t * 1.7 + bp * 1.3 + ph + 0.8);
  off += (W * b1 * 0.7 + P * b2 + vec3(0.0, 0.25 * sin(t * 2.9 + bp + ph), 0.0)) * aWind.w * h * (0.008 + 0.022 * amp) * WIND_AMP * 5.0;
  // 4. leaf / petal flutter
  float ff = t * (8.5 + 5.0 * gust) + bp * 3.7 + lp.x * 43.0 + lp.z * 37.0;
  off += (W * sin(ff) + P * 0.6 * sin(ff * 0.77 + 1.3) + vec3(0.0, 0.6 * sin(ff * 1.31 + 1.0), 0.0)) * aWind.y * (0.0035 + 0.011 * amp) * WIND_AMP * 5.0;
  // keep the arc length roughly constant: bending pulls the tip down
  off.y -= dot(off.xz, off.xz) * 1.6;
  off *= s;
  mat3 im3 = mat3(im);
  return (transpose(im3) * off) / s2;
}
// ---APPLY---
transformed += mustardWindOffset(position);
