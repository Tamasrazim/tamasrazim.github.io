/* BNC AgroCare — natural landscape fallback for browsers without the 3D renderer. */
(() => {
  "use strict";

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const smooth = (a, b, value) => {
    const t = clamp((value - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const fract = value => value - Math.floor(value);

  window.startBNCFieldCanvasFallback = function startBNCFieldCanvasFallback() {
    let canvas = document.getElementById("fallback-field-canvas");
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "fallback-field-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.insertBefore(canvas, document.body.firstChild);
    }
    if (canvas.dataset.active === "true") return;
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!ctx) return;
    canvas.dataset.active = "true";

    let width = 1, height = 1, dpr = 1, raf = 0, running = false;
    let scrollProgress = 0;
    let startTime = performance.now();
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let seed = 842117;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // Staggered crop rows create perspective depth rather than a flat illustration.
    const cropPlants = [];
    for (let row = 0; row < 34; row++) {
      const z = 6 - row * 4.0 + (random() - .5) * .32;
      for (let col = 0; col < 46; col++) {
        if (random() < .11) continue;
        const x = -40 + col * 1.78 + (row % 2) * .89 + (random() - .5) * .5;
        cropPlants.push({
          x, z,
          height: .82 + random() * .72,
          lean: (random() - .5) * .22,
          phase: random() * Math.PI * 2,
          leaves: 2 + Math.floor(random() * 3),
          blossoms: 2 + Math.floor(random() * 3),
          hue: random(),
          scale: .78 + random() * .42
        });
      }
    }
    cropPlants.sort((a, b) => a.z - b.z);

    const distantTrees = Array.from({ length: 110 }, (_, index) => ({
      x: index / 109,
      height: .45 + random() * .9,
      width: .5 + random() * .85,
      shade: random(),
      gap: random()
    }));
    const grassTufts = Array.from({ length: 560 }, () => ({
      x: random(), y: .68 + random() * .36,
      length: .012 + random() * .07,
      lean: (random() - .5) * .045,
      phase: random() * Math.PI * 2,
      shade: random()
    }));
    const pollen = Array.from({ length: 145 }, () => ({
      x: random(), y: random(), radius: .35 + random() * 1.4,
      phase: random() * Math.PI * 2, speed: .004 + random() * .012,
      alpha: .04 + random() * .12
    }));
    const soilFlecks = Array.from({ length: 650 }, () => ({
      x: random(), y: random(), radius: .3 + random() * 1.35, shade: random(), rotation: random() * Math.PI
    }));
    const clouds = Array.from({ length: 12 }, () => ({
      x: random() * 1.3 - .15, y: .09 + random() * .27,
      scale: .45 + random() * .85, phase: random() * Math.PI * 2,
      speed: .0007 + random() * .0016, opacity: .2 + random() * .2
    }));

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    }

    function drawCloud(cloud, time) {
      const drift = motionQuery.matches ? 0 : time * cloud.speed;
      const x = fract(cloud.x + drift) * width * 1.25 - width * .12;
      const y = cloud.y * height;
      const radius = Math.min(width, height) * .075 * cloud.scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = cloud.opacity;
      ctx.filter = "blur(11px)";
      const puffs = [
        [-.9, .08, .78, .28], [-.42, -.12, .74, .39],
        [.12, -.2, .9, .48], [.72, -.04, .74, .31],
        [1.15, .1, .52, .24]
      ];
      puffs.forEach(([px, py, rx, ry]) => {
        const gradient = ctx.createRadialGradient(px * radius, py * radius, 1, px * radius, py * radius, radius * rx);
        gradient.addColorStop(0, "rgba(252,250,239,.88)");
        gradient.addColorStop(.55, "rgba(248,248,240,.65)");
        gradient.addColorStop(1, "rgba(245,246,241,0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(px * radius, py * radius, radius * rx, radius * ry, -.04, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawSky(time, horizon) {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#315875");
      sky.addColorStop(.28, "#648ba3");
      sky.addColorStop(.6, "#a9c0bd");
      sky.addColorStop(1, "#d8cfb0");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      const sunX = width * .76;
      const sunY = height * .19;
      const sunRadius = Math.min(width, height) * .06;
      const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRadius * 4.8);
      glow.addColorStop(0, "rgba(255,238,196,.38)");
      glow.addColorStop(.32, "rgba(252,224,177,.18)");
      glow.addColorStop(1, "rgba(244,219,179,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(sunX - sunRadius * 5, sunY - sunRadius * 5, sunRadius * 10, sunRadius * 10);

      const sun = ctx.createRadialGradient(sunX, sunY, 1, sunX, sunY, sunRadius);
      sun.addColorStop(0, "rgba(255,250,229,.95)");
      sun.addColorStop(.45, "rgba(255,238,201,.78)");
      sun.addColorStop(1, "rgba(249,225,184,.05)");
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      clouds.forEach(cloud => drawCloud(cloud, time));
      const horizonHaze = ctx.createLinearGradient(0, horizon - height * .12, 0, horizon + height * .12);
      horizonHaze.addColorStop(0, "rgba(225,222,197,0)");
      horizonHaze.addColorStop(.55, "rgba(225,222,197,.32)");
      horizonHaze.addColorStop(1, "rgba(225,222,197,0)");
      ctx.fillStyle = horizonHaze;
      ctx.fillRect(0, horizon - height * .13, width, height * .26);
    }

    function drawDistantLandscape(horizon) {
      const distant = ctx.createLinearGradient(0, horizon - height * .05, 0, horizon + height * .15);
      distant.addColorStop(0, "#526c55");
      distant.addColorStop(.52, "#405b43");
      distant.addColorStop(1, "#2b4935");
      ctx.fillStyle = distant;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, horizon + height * .035);
      for (let x = 0; x <= width + 12; x += 12) {
        const n = x / width;
        const undulation = Math.sin(n * 13.5) * height * .008 +
          Math.sin(n * 36 + 1.8) * height * .003;
        ctx.lineTo(x, horizon + undulation);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      distantTrees.forEach(tree => {
        if (tree.gap < .1) return;
        const x = tree.x * width;
        const baseY = horizon + height * (.035 + Math.sin(tree.x * 18) * .006);
        const scale = height * .018 * tree.height;
        ctx.fillStyle = tree.shade > .5 ? "#294835" : "#35523a";
        ctx.fillRect(x - scale * .05, baseY - scale * .7, scale * .1, scale * .72);
        ctx.beginPath();
        ctx.ellipse(x, baseY - scale * .72, scale * tree.width * .55, scale * .62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(x - scale * .24, baseY - scale * .85, scale * .38, scale * .42, -.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function drawFieldRows(horizon, time, focal) {
      const vanishX = width * .5;
      const ground = ctx.createLinearGradient(0, horizon, 0, height);
      ground.addColorStop(0, "#567044");
      ground.addColorStop(.24, "#3f633d");
      ground.addColorStop(.62, "#294c32");
      ground.addColorStop(1, "#203a2a");
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizon, width, height - horizon);

      // Furrows taper naturally toward the vanishing point.
      ctx.save();
      ctx.globalAlpha = .22;
      for (let row = -24; row <= 24; row++) {
        const edge = row * width * .037;
        ctx.beginPath();
        ctx.moveTo(vanishX, horizon + height * .008);
        ctx.bezierCurveTo(
          vanishX + edge * .15, horizon + height * .16,
          vanishX + edge * .72, horizon + height * .46,
          vanishX + edge, height * 1.08
        );
        ctx.strokeStyle = row % 3 === 0 ? "#b69a62" : "#172f27";
        ctx.lineWidth = row % 3 === 0 ? 1.5 : .9;
        ctx.stroke();
      }
      ctx.restore();

      // Small earth flecks appear through gaps in the canopy.
      ctx.save();
      ctx.globalAlpha = .24;
      soilFlecks.forEach((fleck, index) => {
        const x = fleck.x * width;
        const y = horizon + fleck.y * (height - horizon);
        ctx.fillStyle = fleck.shade > .5 ? "rgba(177,154,112,.72)" : "rgba(20,41,31,.78)";
        ctx.beginPath();
        ctx.ellipse(x, y, fleck.radius * 1.5, fleck.radius * .6, fleck.rotation, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawFieldLeaf(x, y, length, leafWidth, angle, shade, time, phase) {
      const sway = motionQuery.matches ? 0 : Math.sin(time * .0011 + phase) * .035;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + sway);
      const grad = ctx.createLinearGradient(0, -leafWidth, length, leafWidth);
      grad.addColorStop(0, shade > .5 ? "#315f39" : "#3d6b3e");
      grad.addColorStop(.38, shade > .5 ? "#5c914c" : "#6b9850");
      grad.addColorStop(.72, "#8cac5d");
      grad.addColorStop(1, "#416d3e");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(length * .2, -leafWidth * 1.12, length * .62, -leafWidth * .98, length, -leafWidth * .06);
      ctx.bezierCurveTo(length * .73, leafWidth * .62, length * .27, leafWidth * .46, 0, 0);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "rgba(30,69,39,.45)";
      ctx.lineWidth = Math.max(.45, leafWidth * .035);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * .46, leafWidth * .015, length * .97, -leafWidth * .06);
      ctx.strokeStyle = "rgba(211,221,157,.72)";
      ctx.lineWidth = Math.max(.55, leafWidth * .04);
      ctx.stroke();
      for (let vein = 1; vein <= (length > 30 ? 5 : length > 15 ? 3 : 1); vein++) {
        const t = vein / 6;
        const vx = length * t;
        const vy = -leafWidth * .06 * t;
        const edge = leafWidth * (1 - t) * .58;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.quadraticCurveTo(vx + length * .045, vy - edge * .18, vx + length * .14, vy - edge);
        ctx.strokeStyle = "rgba(211,224,164,.32)";
        ctx.lineWidth = Math.max(.35, leafWidth * .018);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawFourPetalFlower(x, y, radius, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#efd15a";
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI * .5;
        ctx.beginPath();
        ctx.ellipse(
          x + Math.cos(angle) * radius * .48,
          y + Math.sin(angle) * radius * .48,
          radius * .66, radius * .35, angle, 0, Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = "#bd943f";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(.42, radius * .15), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawCropPlant(plant, horizon, time, focal) {
      const distance = Math.max(3, 8 - plant.z);
      const scale = focal / (distance + 20) * plant.scale;
      const baseY = horizon + height * .64 * (1 - distance / (distance + 74));
      const screenX = width * .5 + plant.x * scale;
      if (screenX < -45 || screenX > width + 45 || baseY < horizon - 8 || baseY > height + 12) return;
      const stemHeight = plant.height * scale;
      const sway = motionQuery.matches ? 0 : Math.sin(time * .00082 + plant.phase) * stemHeight * .014;
      const topY = baseY - stemHeight;
      ctx.save();
      ctx.globalAlpha = clamp(.25 + scale / 32, .28, .93);
      ctx.lineCap = "round";
      ctx.strokeStyle = plant.hue > .5 ? "#688348" : "#55783f";
      ctx.lineWidth = Math.max(.6, scale * .025);
      ctx.beginPath();
      ctx.moveTo(screenX, baseY);
      ctx.bezierCurveTo(screenX - sway * .3, baseY - stemHeight * .36, screenX + sway, baseY - stemHeight * .76, screenX + sway, topY);
      ctx.stroke();

      const leafCount = scale > 19 ? Math.min(4, plant.leaves) : scale > 10 ? 2 : scale > 5 ? 1 : 0;
      for (let leaf = 0; leaf < leafCount; leaf++) {
        const side = leaf % 2 ? 1 : -1;
        const t = .17 + Math.floor(leaf / 2) * .2 + (leaf % 2) * .04;
        const leafY = baseY - stemHeight * t;
        const len = stemHeight * (.27 - t * .12);
        const leafX = screenX + sway * t;
        drawFieldLeaf(
          leafX, leafY, len,
          len * (.29 + plant.hue * .035),
          side * (-.56 + (plant.hue - .5) * .2),
          plant.hue, time, plant.phase + leaf * 1.2
        );
      }

      const flowerCount = scale > 17 ? Math.min(4, plant.blossoms) : scale > 7 ? 2 : 1;
      for (let bloom = 0; bloom < flowerCount; bloom++) {
        const t = bloom / Math.max(1, flowerCount - 1);
        const bx = screenX + sway * t + Math.sin(plant.phase + bloom * 1.8) * stemHeight * .026;
        const by = topY + stemHeight * (.05 - t * .18);
        drawFourPetalFlower(bx, by, Math.max(.65, scale * (.075 - t * .012)), .86);
      }
      ctx.restore();
    }

    function drawHeroLeaf(x, y, length, widthLeaf, angle, shade, time, phase, flip = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + (motionQuery.matches ? 0 : Math.sin(time * .001 + phase) * .035));
      ctx.scale(1, flip);
      const grad = ctx.createLinearGradient(0, -widthLeaf, length, widthLeaf);
      grad.addColorStop(0, "#305f35");
      grad.addColorStop(.35, shade);
      grad.addColorStop(.72, "#8dab55");
      grad.addColorStop(1, "#3f6c3d");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(length * .18, -widthLeaf * 1.28, length * .62, -widthLeaf * 1.16, length, -widthLeaf * .04);
      ctx.bezierCurveTo(length * .72, widthLeaf * .72, length * .26, widthLeaf * .52, 0, 0);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "rgba(28,66,37,.64)";
      ctx.lineWidth = Math.max(.7, widthLeaf * .025);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * .48, widthLeaf * .03, length * .96, -widthLeaf * .04);
      ctx.strokeStyle = "rgba(219,229,170,.88)";
      ctx.lineWidth = Math.max(1, widthLeaf * .035);
      ctx.stroke();
      for (let i = 1; i <= 8; i++) {
        const t = i / 9;
        const vx = length * t;
        const vy = -widthLeaf * .04 * t;
        const spread = widthLeaf * (1 - t) * .54;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + length * .045, vy + side * spread * .16, vx + length * .13, vy + side * spread);
          ctx.strokeStyle = "rgba(216,226,164,.35)";
          ctx.lineWidth = Math.max(.6, widthLeaf * .015);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawHeroPlant(time, progress) {
      const scale = 1 - progress * .16;
      const baseX = width * .53;
      const baseY = height * (.97 - progress * .015);
      const stemHeight = Math.min(height * .55, Math.min(width, height) * .58) * scale;
      const sway = motionQuery.matches ? 0 : Math.sin(time * .0007) * stemHeight * .012;
      const topY = baseY - stemHeight;

      // Soft contact shadow grounds the plant in the soil.
      ctx.save();
      ctx.fillStyle = "rgba(15,30,20,.27)";
      ctx.beginPath();
      ctx.ellipse(baseX, baseY + height * .006, stemHeight * .22, height * .014, 0, 0, Math.PI * 2);
      ctx.fill();

      const stem = ctx.createLinearGradient(baseX - 8, 0, baseX + 7, 0);
      stem.addColorStop(0, "#365a35");
      stem.addColorStop(.45, "#7f994e");
      stem.addColorStop(1, "#3f6938");
      ctx.strokeStyle = stem;
      ctx.lineWidth = Math.max(3, stemHeight * .013);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.bezierCurveTo(baseX - sway * .2, baseY - stemHeight * .35, baseX + sway, topY + stemHeight * .32, baseX + sway, topY);
      ctx.stroke();

      const leaves = [
        [.15,.62,.19,-.35,1], [.23,.66,.2,3.15,-1],
        [.34,.63,.18,-.15,1], [.45,.59,.17,3.45,-1],
        [.56,.53,.15,-.36,1], [.66,.46,.13,3.2,-1],
        [.76,.39,.11,-.22,1], [.84,.31,.09,3.35,-1]
      ];
      leaves.forEach((spec, index) => {
        const y = baseY - stemHeight * spec[0];
        const x = baseX + sway * spec[0];
        const length = stemHeight * spec[1];
        const leafWidth = stemHeight * spec[2];
        drawHeroLeaf(x, y, length, leafWidth, spec[3], "#65934b", time, index * .83, spec[4]);
        ctx.strokeStyle = "#718d46";
        ctx.lineWidth = Math.max(1, stemHeight * .006);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(spec[3]) * length * .1, y - leafWidth * .1, x + Math.cos(spec[3]) * length * .2, y + Math.sin(spec[3]) * length * .2);
        ctx.stroke();
      });

      // Small branching racemes and the pointed terminal inflorescence.
      ctx.strokeStyle = "#769247";
      ctx.lineWidth = Math.max(1, stemHeight * .0045);
      for (let branch = 0; branch < 4; branch++) {
        const t = .61 + branch * .075;
        const by = baseY - stemHeight * t;
        const side = branch % 2 ? -1 : 1;
        const bx = baseX + side * stemHeight * (.11 + branch * .012);
        ctx.beginPath();
        ctx.moveTo(baseX + sway * t, by);
        ctx.quadraticCurveTo(bx + side * stemHeight * .045, by - stemHeight * .1, bx, by - stemHeight * .19);
        ctx.stroke();
        for (let bloom = 0; bloom < 8; bloom++) {
          const b = bloom / 7;
          drawFourPetalFlower(
            bx + side * Math.sin(bloom * 1.6) * stemHeight * .018,
            by - stemHeight * (.08 + b * .2),
            Math.max(1.1, stemHeight * (.014 - b * .002)),
            .9
          );
        }
      }
      ctx.beginPath();
      ctx.moveTo(baseX + sway, topY + stemHeight * .06);
      ctx.quadraticCurveTo(baseX + sway + stemHeight * .035, topY - stemHeight * .08, baseX + sway + stemHeight * .012, topY - stemHeight * .22);
      ctx.stroke();
      for (let bloom = 0; bloom < 24; bloom++) {
        const t = bloom / 23;
        const bx = baseX + sway + Math.sin(bloom * 2.15) * stemHeight * .027;
        const by = topY + stemHeight * (.04 - t * .22);
        drawFourPetalFlower(bx, by, Math.max(1.5, stemHeight * (.014 - t * .003)), .96);
      }
      ctx.restore();
    }

    function drawForegroundGrass(horizon, time) {
      grassTufts.forEach(blade => {
        const x = blade.x * width;
        const y = horizon + blade.y * (height - horizon);
        const length = height * blade.length;
        const sway = motionQuery.matches ? 0 : Math.sin(time * .001 + blade.phase) * length * .1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + blade.lean * width * .35 + sway * .45, y - length * .55, x + blade.lean * width + sway, y - length);
        ctx.strokeStyle = blade.shade > .5 ? "rgba(116,157,75,.66)" : "rgba(49,104,52,.68)";
        ctx.lineWidth = .6 + blade.length * height * .025;
        ctx.lineCap = "round";
        ctx.stroke();
      });
    }

    function drawSpecimenGround(horizon) {
      const ground = ctx.createLinearGradient(0, horizon, 0, height);
      ground.addColorStop(0, "#8b7956");
      ground.addColorStop(.14, "#766246");
      ground.addColorStop(.55, "#554832");
      ground.addColorStop(1, "#383329");
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizon, width, height - horizon);

      // A shallow, irregular soil collar anchors the single foreground specimen.
      const moundX = width * .53;
      const moundY = height * .99;
      const mound = ctx.createRadialGradient(moundX, moundY, 1, moundX, moundY, Math.max(width, height) * .42);
      mound.addColorStop(0, "rgba(156,132,91,.42)");
      mound.addColorStop(.32, "rgba(113,94,63,.22)");
      mound.addColorStop(1, "rgba(62,54,39,0)");
      ctx.fillStyle = mound;
      ctx.fillRect(0, horizon, width, height - horizon);

      ctx.save();
      ctx.globalAlpha = .32;
      soilFlecks.forEach((fleck, index) => {
        if (index % 2) return;
        const x = fleck.x * width;
        const y = horizon + fleck.y * (height - horizon);
        ctx.fillStyle = fleck.shade > .5 ? "rgba(205,177,129,.7)" : "rgba(30,27,20,.78)";
        ctx.beginPath();
        ctx.ellipse(x, y, fleck.radius * 1.2, fleck.radius * .55, fleck.rotation, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    function draw(time) {
      const progress = scrollProgress;
      const horizon = height * .43;

      drawSky(time, horizon);
      drawDistantLandscape(horizon);
      const focal = height * 1.2;
      drawFieldRows(horizon, time, focal);
      cropPlants.forEach(plant => drawCropPlant(plant, horizon, time, focal));
      drawForegroundGrass(horizon, time);

      const grainTime = motionQuery.matches ? 0 : time * .00009;
      pollen.forEach(dot => {
        const x = fract(dot.x + Math.sin(grainTime + dot.phase) * .018) * width;
        const y = fract(dot.y + grainTime * dot.speed * 7) * height;
        ctx.beginPath();
        ctx.arc(x, y, dot.radius, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(241,225,174," + dot.alpha + ")";
        ctx.fill();
      });

      const vignette = ctx.createRadialGradient(
        width * .5, height * .46, Math.min(width, height) * .22,
        width * .5, height * .48, Math.max(width, height) * .82
      );
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(1, "rgba(14,27,22,.36)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    }

    let lastFrame = 0;
    function tick(now) {
      if (!running || document.hidden || motionQuery.matches) return;
      if (now - lastFrame >= 1000 / 30) {
        draw(now);
        lastFrame = now;
      }
      raf = requestAnimationFrame(tick);
    }

    function updateScroll() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = clamp(window.scrollY / max, 0, 1);
      if (motionQuery.matches) draw(performance.now());
    }

    function start() {
      if (running || document.hidden || motionQuery.matches) {
        if (motionQuery.matches) draw(performance.now());
        return;
      }
      running = true;
      startTime = performance.now();
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", updateScroll, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });
    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", () => {
        stop();
        if (motionQuery.matches) draw(performance.now());
        else start();
      });
    } else if (typeof motionQuery.addListener === "function") {
      motionQuery.addListener(() => {
        stop();
        if (motionQuery.matches) draw(performance.now());
        else start();
      });
    }

    resize();
    start();
    document.documentElement.classList.add("scene-fallback");
    window.__BNC_FIELD_FALLBACK__ = {
      canvas,
      get running() { return running; },
      get progress() { return scrollProgress; },
      stop
    };
    console.info("BNC field: natural mustard landscape fallback is running.");
  };
})();
