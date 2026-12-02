/* BNC AgroCare — browser-safe procedural field fallback.
   Runs when the WebGL2 field renderer cannot start. No external dependencies. */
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
    canvas.dataset.active = "true";

    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!ctx) return;

    let width = 1;
    let height = 1;
    let dpr = 1;
    let raf = 0;
    let running = false;
    let scrollProgress = 0;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let seed = 824731;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const clouds = Array.from({ length: 15 }, (_, index) => ({
      x: random() * 1.35 - .15,
      y: .12 + random() * .32,
      scale: .45 + random() * .9,
      speed: .0012 + random() * .0028,
      phase: random() * Math.PI * 2,
      opacity: .035 + random() * .075,
      index
    }));

    const pollen = Array.from({ length: 115 }, () => ({
      x: random(),
      y: random(),
      radius: .45 + random() * 1.5,
      speed: .004 + random() * .012,
      phase: random() * Math.PI * 2,
      alpha: .08 + random() * .24
    }));

    const planetPlants = Array.from({ length: 2400 }, () => {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * .93;
      return {
        x: Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        height: .7 + random() * .8,
        phase: random() * Math.PI * 2,
        lean: (random() - .5) * .22,
        bloomCount: 5 + Math.floor(random() * 6),
        shade: random(),
        size: .7 + random() * .62
      };
    });
    const planetTrees = Array.from({ length: 26 }, (_, index) => ({
      angle: index / 26 * Math.PI * 2 + (random() - .5) * .12,
      size: .72 + random() * .62,
      shade: random()
    }));
    const sortedPlanetPlants = planetPlants.slice().sort((a, b) => a.z - b.z);
    const plotShapes = [
      [[-.84,-.42],[-.62,-.78],[-.24,-.7],[-.1,-.42],[-.35,-.2],[-.72,-.22]],
      [[-.03,-.8],[.32,-.83],[.62,-.57],[.48,-.27],[.12,-.31],[-.12,-.48]],
      [[-.82,.08],[-.48,-.14],[-.12,-.08],[.03,.22],[-.21,.48],[-.62,.42]],
      [[.28,.03],[.7,-.16],[.84,.18],[.64,.49],[.28,.4],[.12,.2]],
      [[-.46,.62],[-.1,.42],[.23,.48],[.33,.76],[-.02,.84],[-.36,.77]]
    ];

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

    function drawIllustratedCloud(x, y, scale, alpha, time, phase) {
      const drift = motionQuery.matches ? 0 : Math.sin(time * .00012 + phase) * 3;
      ctx.save();
      ctx.translate(x + drift, y + Math.sin(time * .00016 + phase) * 1.8);
      ctx.scale(scale, scale * .5);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#f6f1dd";
      ctx.strokeStyle = "#4d817c";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.ellipse(-42, 10, 52, 20, -.06, 0, Math.PI * 2);
      ctx.ellipse(-9, -8, 42, 30, -.04, 0, Math.PI * 2);
      ctx.ellipse(27, -15, 48, 34, .02, 0, Math.PI * 2);
      ctx.ellipse(65, 7, 42, 22, .04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-65, 24);
      ctx.quadraticCurveTo(-2, 38, 75, 22);
      ctx.strokeStyle = "rgba(96,151,139,.42)";
      ctx.lineWidth = 3.1;
      ctx.stroke();
      ctx.restore();
    }

    function drawMiniatureSun() {
      const x = width * .79;
      const y = height * .235;
      const radius = Math.min(width, height) * .055;
      const halo = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.7);
      halo.addColorStop(0, "rgba(248,221,145,.38)");
      halo.addColorStop(.45, "rgba(248,221,145,.12)");
      halo.addColorStop(1, "rgba(248,221,145,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);
      ctx.beginPath();
      ctx.arc(x, y, radius * 1.08, 0, Math.PI * 2);
      ctx.fillStyle = "#477f7b";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, radius * .96, 0, Math.PI * 2);
      ctx.fillStyle = "#f2d992";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - radius * .25, y - radius * .25, radius * .16, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,248,215,.65)";
      ctx.fill();
    }

    function drawMiniPlant(x, y, scale, plant, time) {
      const stemHeight = scale * (.42 + plant.height * .42);
      const lean = plant.lean * stemHeight + (motionQuery.matches ? 0 : Math.sin(time * .0009 + plant.phase) * stemHeight * .025);
      const stemColor = plant.shade > .52 ? "#668a4c" : "#507c43";
      ctx.save();
      ctx.translate(x, y);
      ctx.lineCap = "round";
      ctx.strokeStyle = stemColor;
      ctx.lineWidth = Math.max(.8, scale * .043);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(lean * .35, -stemHeight * .52, lean, -stemHeight);
      ctx.stroke();

      const leafCount = scale < 9 ? 1 : scale < 20 ? 2 : 4;
      for (let leaf = 0; leaf < leafCount; leaf++) {
        const side = leaf % 2 ? 1 : -1;
        const t = .2 + Math.floor(leaf / 2) * .23 + (leaf % 2) * .045;
        const leafY = -stemHeight * t;
        const leafLength = scale * (.24 + plant.height * .11) * (1 - t * .25);
        const sway = motionQuery.matches ? 0 : Math.sin(time * .001 + plant.phase + leaf) * .08;
        ctx.save();
        ctx.translate(lean * t, leafY);
        ctx.rotate(side * (-.62 + sway));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafLength * .36, -leafLength * .22, leafLength, -leafLength * .03);
        ctx.quadraticCurveTo(leafLength * .7, leafLength * .2, 0, 0);
        ctx.fillStyle = plant.shade > .5 ? "#80a85e" : "#63954f";
        ctx.fill();
        ctx.strokeStyle = "rgba(44,92,59,.7)";
        ctx.lineWidth = Math.max(.45, scale * .012);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(leafLength * .87, -leafLength * .03);
        ctx.strokeStyle = "rgba(224,235,183,.58)";
        ctx.lineWidth = Math.max(.35, scale * .009);
        ctx.stroke();
        ctx.restore();
      }

      const flowerY = -stemHeight - scale * .015;
      ctx.strokeStyle = "#79964e";
      ctx.lineWidth = Math.max(.65, scale * .022);
      ctx.beginPath();
      ctx.moveTo(lean, flowerY + stemHeight * .07);
      ctx.quadraticCurveTo(lean + scale * .02, flowerY - scale * .12, lean, flowerY - scale * .28);
      ctx.stroke();
      const flowerCount = scale < 9 ? 2 : scale < 20 ? 4 : plant.bloomCount;
      for (let bloom = 0; bloom < flowerCount; bloom++) {
        const t = bloom / Math.max(1, flowerCount - 1);
        const bx = lean + Math.sin(plant.phase + bloom * 1.75) * scale * .045;
        const by = flowerY - scale * (.055 + t * .24);
        const r = Math.max(.9, scale * (.043 - t * .01));
        ctx.fillStyle = "#f1d65f";
        for (let petal = 0; petal < 4; petal++) {
          const a = petal * Math.PI * .5;
          ctx.beginPath();
          ctx.ellipse(bx + Math.cos(a) * r * .4, by + Math.sin(a) * r * .4, r * .56, r * .31, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(.45, r * .15), 0, Math.PI * 2);
        ctx.fillStyle = "#ba8b3e";
        ctx.fill();
      }
      ctx.restore();
    }

    function drawMiniTree(x, y, scale, shade) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = "#476d4a";
      ctx.lineWidth = Math.max(1, scale * .1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -scale * 1.35);
      ctx.stroke();
      const colors = shade > .5 ? ["#5e9862", "#79a96d", "#8eb777"] : ["#4e865a", "#699c65", "#85ae70"];
      const blobs = [
        [-scale * .34, -scale * 1.2, scale * .52],
        [scale * .28, -scale * 1.35, scale * .55],
        [0, -scale * 1.76, scale * .64]
      ];
      blobs.forEach((blob, index) => {
        ctx.beginPath();
        ctx.arc(blob[0], blob[1], blob[2], 0, Math.PI * 2);
        ctx.fillStyle = "#436e4f";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(blob[0], blob[1], blob[2] * .91, 0, Math.PI * 2);
        ctx.fillStyle = colors[index];
        ctx.fill();
      });
      ctx.restore();
    }

    function drawMiniatureWorld(time) {
      const progress = scrollProgress;
      const zoom = smooth(.12, .86, progress);
      const orbit = (motionQuery.matches ? 0 : time * .000035) + progress * .9;
      const minSide = Math.min(width, height);
      const radius = minSide * (1.72 - zoom * 1.28);
      const centerX = width * (.5 + Math.sin(progress * 1.4) * .025);
      const centerY = height * (.91 - zoom * .34);

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "#69b9bd");
      sky.addColorStop(.46, "#8fcac0");
      sky.addColorStop(.78, "#c5d9b5");
      sky.addColorStop(1, "#e2dfbd");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      drawMiniatureSun();
      clouds.forEach(cloud => {
        const x = fract(cloud.x + (motionQuery.matches ? 0 : time * cloud.speed * .12)) * width;
        const y = cloud.y * height * .82;
        drawIllustratedCloud(x, y, Math.min(width, height) * (.055 + cloud.scale * .025), .7 + cloud.opacity, time, cloud.phase);
      });

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(1, .79);
      ctx.beginPath();
      ctx.arc(0, 0, radius + Math.max(3, radius * .009), 0, Math.PI * 2);
      ctx.fillStyle = "#385f49";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      const planetGradient = ctx.createRadialGradient(-radius * .34, -radius * .46, radius * .08, radius * .12, radius * .16, radius * 1.16);
      planetGradient.addColorStop(0, "#b6c98a");
      planetGradient.addColorStop(.48, "#8fae70");
      planetGradient.addColorStop(.78, "#759a60");
      planetGradient.addColorStop(1, "#52784f");
      ctx.fillStyle = planetGradient;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.clip();

      const project = (px, pz) => {
        const rotatedX = px * Math.cos(orbit) - pz * Math.sin(orbit);
        const rotatedZ = px * Math.sin(orbit) + pz * Math.cos(orbit);
        const radial = Math.min(.99, px * px + pz * pz);
        const lift = Math.sqrt(Math.max(0, 1 - radial));
        return {
          x: rotatedX * radius * .91,
          y: rotatedZ * radius * .66 - lift * radius * .17,
          depth: rotatedZ
        };
      };

      plotShapes.forEach((shape, plotIndex) => {
        ctx.beginPath();
        shape.forEach((point, index) => {
          const p = project(point[0], point[1]);
          if (index === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = ["rgba(190,185,105,.38)","rgba(129,165,94,.46)","rgba(161,180,104,.36)","rgba(113,153,88,.42)","rgba(189,177,102,.32)"][plotIndex];
        ctx.fill();
        ctx.strokeStyle = "rgba(63,103,67,.42)";
        ctx.lineWidth = Math.max(1, radius * .0026);
        ctx.stroke();
      });

      const worldPaths = [
        [[-.96,-.08],[-.58,-.12],[-.22,-.02],[.12,.1],[.52,.12],[.95,-.18]],
        [[-.66,.65],[-.34,.34],[.02,.25],[.38,.42],[.78,.7]],
        [[-.82,-.54],[-.55,-.34],[-.24,-.37],[.02,-.58],[.43,-.73]]
      ];
      worldPaths.forEach(path => {
        const points = path.map(pair => project(pair[0], pair[1]));
        ctx.beginPath();
        points.forEach((point, pointIndex) => {
          if (pointIndex === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.strokeStyle = "rgba(66,94,64,.62)";
        ctx.lineWidth = Math.max(2, radius * .014);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
        ctx.strokeStyle = "#d8c995";
        ctx.lineWidth = Math.max(1.4, radius * .009);
        ctx.stroke();
      });

      planetTrees.forEach(tree => {
        const x = Math.cos(tree.angle) * .88;
        const z = Math.sin(tree.angle) * .88;
        const p = project(x, z);
        const treeScale = radius * (.018 + tree.size * .012);
        drawMiniTree(p.x, p.y - treeScale * .45, treeScale, tree.shade);
      });

      sortedPlanetPlants.forEach(plant => {
        const p = project(plant.x, plant.z);
        const screenX = centerX + p.x;
        const screenY = centerY + p.y * .79;
        if (screenX < -70 || screenX > width + 70 || screenY < -90 || screenY > height + 90) return;
        const plantScale = radius * (.014 + plant.height * .012) * plant.size;
        drawMiniPlant(p.x, p.y + radius * .008, plantScale, plant, time);
      });

      const pond = project(.56, -.31);
      ctx.beginPath();
      ctx.ellipse(pond.x, pond.y, radius * .085, radius * .036, -.2, 0, Math.PI * 2);
      ctx.fillStyle = "#4e817a";
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(pond.x, pond.y - radius * .004, radius * .071, radius * .027, -.2, 0, Math.PI * 2);
      ctx.fillStyle = "#83c2b8";
      ctx.fill();

      const shade = ctx.createLinearGradient(-radius * .4, -radius * .7, radius * .45, radius);
      shade.addColorStop(0, "rgba(255,248,211,.12)");
      shade.addColorStop(.56, "rgba(44,75,49,0)");
      shade.addColorStop(1, "rgba(27,55,43,.34)");
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = shade;
      ctx.fill();

      ctx.restore();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(48,88,61,.76)";
      ctx.lineWidth = Math.max(2, radius * .008);
      ctx.stroke();
      ctx.restore();

      const grainTime = motionQuery.matches ? 0 : time * .00008;
      pollen.forEach(dot => {
        const x = fract(dot.x + Math.sin(grainTime + dot.phase) * .018) * width;
        const y = fract(dot.y + grainTime * dot.speed * 6) * height;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(.5, dot.radius * .45), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(238,221,153,.5)";
        ctx.fill();
      });

      const vignette = ctx.createRadialGradient(width * .5, height * .42, minSide * .18, width * .5, height * .48, Math.max(width, height) * .76);
      vignette.addColorStop(0, "rgba(255,255,255,0)");
      vignette.addColorStop(1, "rgba(49,91,84,.16)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    }

    function draw(time) {
      drawMiniatureWorld(time);
    }

    function tick(now) {
      if (!running || document.hidden || motionQuery.matches) return;
      draw(now);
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
    console.info("BNC field: running the Canvas 2D botanical fallback.");
  };
})();