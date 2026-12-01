/* BNC GOLDEN FIELD — TRILYVA-compatible deterministic animation source.
   Contract: window.renderFrame(time, frame, fps, ctx, width, height).
   The Canvas path is used by the live BNC page and is exportable in TRILYVA.
   The WGSL descriptor is an optional WebGPU export path inside TRILYVA. */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const fract = value => value - Math.floor(value);
  const hash = value => fract(Math.sin(value * 127.1 + 311.7) * 43758.5453123);

  window.renderFrame = function (time, frame, fps, ctx, width, height) {
    const loop = 12;
    const t = ((Number(time) || 0) % loop + loop) % loop;
    const phase = t / loop * TAU;
    const w = Math.max(1, width), h = Math.max(1, height);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#030403";
    ctx.fillRect(0, 0, w, h);
    ctx.save();

    const glowX = w * (.68 + Math.sin(phase) * .025);
    const glowY = h * (.46 + Math.cos(phase) * .018);
    const glowRadius = Math.max(w, h) * .72;
    const glow = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowRadius);
    glow.addColorStop(0, "rgba(207,169,91,.105)");
    glow.addColorStop(.34, "rgba(151,132,72,.038)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const horizonY = h * (.68 + Math.sin(phase) * .008);
    const horizon = ctx.createRadialGradient(w * .52, horizonY, 0, w * .52, horizonY, w * .48);
    horizon.addColorStop(0, "rgba(218,180,100,.12)");
    horizon.addColorStop(.42, "rgba(172,141,76,.04)");
    horizon.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = horizon;
    ctx.fillRect(0, h * .3, w, h * .7);

    ctx.globalCompositeOperation = "screen";
    for (let layer = 0; layer < 5; layer++) {
      const baseY = h * (.7 + layer * .047);
      const amp = h * (.012 + layer * .004);
      ctx.beginPath();
      for (let x = 0; x <= w + 8; x += 8) {
        const n = x / Math.max(1, w);
        const wave = Math.sin(n * 7.4 + phase + layer * .74) * amp +
          Math.sin(n * 17.2 - phase * .62 + layer * 1.9) * amp * .34;
        const y = baseY + wave;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(209,174,101," + (0.026 + layer * .007) + ")";
      ctx.lineWidth = 1 + layer * .28;
      ctx.stroke();
    }

    const particleCount = Math.round(clamp(w * h / 10500, 50, 180));
    for (let i = 0; i < particleCount; i++) {
      const seed = i + 1;
      const cycles = 1 + Math.floor(hash(seed + 19) * 3);
      const drift = (t / loop) * cycles;
      const x = fract(hash(seed * 1.73) + drift) * w;
      const y = fract(hash(seed * 7.31) + Math.sin(phase + seed) * .035 + .13) * h;
      const radius = .45 + hash(seed * 3.17) * 1.7;
      const alpha = .1 + hash(seed * 9.13) * .32;
      ctx.fillStyle = "rgba(239,207,135," + alpha + ")";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }

    const rayOriginX = w * .52;
    const rayOriginY = h * .58;
    for (let i = 0; i < 18; i++) {
      const seed = hash(i + 91);
      const angle = -.9 + seed * 1.8 + Math.sin(phase + i) * .018;
      const length = Math.max(w, h) * (.24 + seed * .4);
      const x2 = rayOriginX + Math.sin(angle) * length;
      const y2 = rayOriginY + Math.cos(angle) * length;
      const gradient = ctx.createLinearGradient(rayOriginX, rayOriginY, x2, y2);
      gradient.addColorStop(0, "rgba(231,197,124,0)");
      gradient.addColorStop(.65, "rgba(231,197,124,.018)");
      gradient.addColorStop(1, "rgba(231,197,124,0)");
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1 + seed * 1.5;
      ctx.beginPath();
      ctx.moveTo(rayOriginX, rayOriginY);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.restore();
  };

  window.renderFrameGPU = {
    mode: "fragment",
    label: "BNC Golden Field — Atmospheric Study",
    opaque: true,
    wgsl: [
      "struct FrameUniforms {",
      "  resolution: vec2<f32>,",
      "  time: f32,",
      "  frame: f32,",
      "  fps: f32,",
      "  duration: f32,",
      "  frameCount: f32,",
      "  seed: f32,",
      "  loopDuration: f32,",
      "  loopEnabled: f32,",
      "  speed: f32,",
      "  reverse: f32,",
      "};",
      "@group(0) @binding(0) var<uniform> u: FrameUniforms;",
      "struct VertexOutput {",
      "  @builtin(position) position: vec4<f32>,",
      "  @location(0) uv: vec2<f32>,",
      "};",
      "@vertex fn vsMain(@builtin(vertex_index) index: u32) -> VertexOutput {",
      "  var vertices = array<vec2<f32>, 3>(",
      "    vec2<f32>(-1.0, -1.0),",
      "    vec2<f32>(3.0, -1.0),",
      "    vec2<f32>(-1.0, 3.0)",
      "  );",
      "  let p = vertices[index];",
      "  var output: VertexOutput;",
      "  output.position = vec4<f32>(p, 0.0, 1.0);",
      "  output.uv = p * 0.5 + vec2<f32>(0.5);",
      "  return output;",
      "}",
      "@fragment fn fsMain(input: VertexOutput) -> @location(0) vec4<f32> {",
      "  let uv = input.uv;",
      "  let phase = u.time * 0.5235987756;",
      "  let glowPoint = vec2<f32>(0.68 + sin(phase) * 0.025, 0.46 + cos(phase) * 0.018);",
      "  let radial = exp(-length((uv - glowPoint) * vec2<f32>(1.0, 1.35)) * 4.3);",
      "  let horizon = exp(-abs(uv.y - 0.68 - sin(phase) * 0.008) * 11.0);",
      "  let wind = sin(uv.x * 18.0 + phase) * 0.5 + sin(uv.x * 39.0 - phase * 0.62) * 0.22;",
      "  let field = smoothstep(0.58, 0.91, uv.y) * (0.5 + 0.5 * wind);",
      "  let grain = fract(sin(dot(floor(uv * u.resolution / 3.0), vec2<f32>(127.1, 311.7))) * 43758.5453);",
      "  let spark = smoothstep(0.994, 1.0, grain) * (0.5 + 0.5 * sin(phase + grain * 80.0));",
      "  var color = vec3<f32>(0.012, 0.017, 0.011);",
      "  color += vec3<f32>(0.37, 0.265, 0.115) * radial * 0.34;",
      "  color += vec3<f32>(0.26, 0.205, 0.105) * horizon * 0.16;",
      "  color += vec3<f32>(0.17, 0.135, 0.065) * field * 0.08;",
      "  color += vec3<f32>(0.74, 0.57, 0.27) * spark * 0.8;",
      "  return vec4<f32>(color, 1.0);",
      "}"
    ].join("\n")
  };
})();