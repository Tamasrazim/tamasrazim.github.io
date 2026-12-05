import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Shared, deterministic weather values consumed by sky, clouds, lighting, soil and rain. */
export function createWeatherUniforms() {
  return {
    uCloudCover: { value: 0.54 },
    uSunVisibility: { value: 0.82 },
    uHumidity: { value: 0.60 },
    uPrecipitation: { value: 0 },
    uWetness: { value: 0 },
  };
}

/**
 * A slow procedural weather front, not a live forecast.
 * Layered low-frequency signals create gradual clear -> broken-cloud -> overcast transitions.
 */
export function updateWeatherUniforms(uniforms, time) {
  const broadFront = 0.5 + 0.5 * Math.sin(time * 0.009 + 0.60 + 0.18 * Math.sin(time * 0.0021));
  const secondaryFront = 0.5 + 0.5 * Math.sin(time * 0.021 - 1.30);
  const highClouds = 0.5 + 0.5 * Math.sin(time * 0.0047 + 2.10);

  const cloudCover = clamp(
    0.24 + 0.38 * broadFront + 0.22 * secondaryFront + 0.06 * highClouds,
    0.18,
    0.88
  );
  const overcast = smoothstep(0.48, 0.86, cloudCover);
  const humidity = clamp(
    0.38 + cloudCover * 0.43 + 0.035 * Math.sin(time * 0.013 + 0.8),
    0.35,
    0.88
  );
  const sunVisibility = clamp(
    0.98 - overcast * 0.58 - cloudCover * 0.055,
    0.34,
    0.96
  );

  // Occasional light showers form only beneath the thickest part of a passing front.
  const showerPulse = 0.55 + 0.45 * Math.sin(time * 0.014 + 1.9);
  const precipitation = clamp(
    smoothstep(0.73, 0.86, cloudCover) * showerPulse * 0.30,
    0,
    0.26
  );

  uniforms.uCloudCover.value = cloudCover;
  uniforms.uSunVisibility.value = sunVisibility;
  uniforms.uHumidity.value = humidity;
  const wetness = clamp(
    precipitation * 2.35 + smoothstep(0.58, 0.88, cloudCover) * 0.12 + humidity * 0.025,
    0,
    0.82
  );

  uniforms.uPrecipitation.value = precipitation;
  uniforms.uWetness.value = wetness;

  return { cloudCover, overcast, humidity, sunVisibility, precipitation, wetness };
}
