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
    let startTime = performance.now();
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

    const grass = Array.from({ length: 360 }, () => ({
      x: random(),
      depth: Math.pow(random(), .78),
      height: .018 + random() * .095,
      lean: (random() - .5) * .12,
      phase: random() * Math.PI * 2,
      width: .45 + random() * 1.35,
      shade: random()
    }));


    const mustardPlants = Array.from({ length: 680 }, () => ({
      x: random(),
      depth: .02 + Math.pow(random(), .8) * .42,
      height: .025 + random() * .085,
      lean: (random() - .5) * .018,
      phase: random() * Math.PI * 2,
      bloomCount: 4 + Math.floor(random() * 5),
      shade: random()
    }));

    const pollen = Array.from({ length: 115 }, () => ({
      x: random(),
      y: random(),
      radius: .45 + random() * 1.5,
      speed: .004 + random() * .012,
      phase: random() * Math.PI * 2,
      alpha: .08 + random() * .24
    }));

    const cropRows = Array.from({ length: 12 }, (_, index) => ({
      offset: (index + random()) / 12,
      bend: (random() - .5) * .035,
      shade: random()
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

    function drawCloud(cloud, time) {
      const drift = motionQuery.matches ? 0 : time * cloud.speed;
      const x = fract(cloud.x + drift) * (width * 1.3) - width * .15;
      const y = cloud.y * height + Math.sin(time * .00012 + cloud.phase) * height * .008;
      const scale = cloud.scale * Math.min(width, height) * .095;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale * .43);
      ctx.globalAlpha = cloud.opacity;
      ctx.fillStyle = "#eaf6ff";
      ctx.beginPath();
      ctx.ellipse(-.92, .08, 1.18, .34, -.04, 0, Math.PI * 2);
      ctx.ellipse(-.3, -.15, .86, .52, .02, 0, Math.PI * 2);
      ctx.ellipse(.42, -.22, 1.08, .62, -.03, 0, Math.PI * 2);
      ctx.ellipse(1.18, .04, .92, .38, .04, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawRidges(horizon, time) {
      const layers = [
        { color: "rgba(25,77,66,.72)", amp: .035, offset: .02, seed: 1.2 },
        { color: "rgba(13,57,53,.86)", amp: .027, offset: .045, seed: 2.8 },
        { color: "rgba(5,36,47,.96)", amp: .02, offset: .07, seed: 4.4 }
      ];
      layers.forEach((layer, index) => {
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width + 12; x += 12) {
          const n = x / width;
          const wave =
            Math.sin(n * 8.1 + layer.seed + time * .000025) * layer.amp +
            Math.sin(n * 19.3 - layer.seed) * layer.amp * .27;
          const y = horizon + height * (layer.offset + wave);
          if (x === 0) ctx.lineTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fillStyle = layer.color;
        ctx.fill();
      });
    }

    function drawFieldRows(horizon, time) {
      const vanishX = width * .56;
      const sway = motionQuery.matches ? 0 : Math.sin(time * .00022) * 2.2;
      ctx.save();
      ctx.globalAlpha = .13;
      for (let i = 0; i < cropRows.length; i++) {
        const row = cropRows[i];
        const edge = row.offset < .5 ? 0 : width;
        const nearX = row.offset < .5 ? row.offset * width * .72 : width - (1 - row.offset) * width * .72;
        ctx.beginPath();
        ctx.moveTo(vanishX + row.bend * width, horizon + height * .025);
        ctx.quadraticCurveTo(nearX + sway, horizon + height * .18, edge, height * 1.05);
        ctx.strokeStyle = row.shade > .5 ? "#f38731" : "#42a95a";
        ctx.lineWidth = .6 + row.offset * 1.1;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawLeaf(baseX, baseY, length, leafWidth, angle, time, phase, flip) {
      const sway = motionQuery.matches ? 0 : Math.sin(time * .00135 + phase) * .055;
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(angle + sway);
      ctx.scale(1, flip || 1);
      const widthScale = leafWidth;
      const gradient = ctx.createLinearGradient(0, -widthScale, length, widthScale);
      gradient.addColorStop(0, "#245b36");
      gradient.addColorStop(.38, "#3c9651");
      gradient.addColorStop(.72, "#6bc178");
      gradient.addColorStop(1, "#2d7541");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(length * .22, -widthScale * 1.3, length * .67, -widthScale * 1.08, length, -widthScale * .08);
      ctx.bezierCurveTo(length * .71, widthScale * .58, length * .28, widthScale * .48, 0, 0);
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * .48, widthScale * .04, length * .96, -widthScale * .08);
      ctx.strokeStyle = "rgba(220,246,225,.72)";
      ctx.lineWidth = Math.max(1, width * .00105);
      ctx.stroke();

      for (let i = 1; i <= 6; i++) {
        const t = i / 7;
        const x = length * t;
        const y = -widthScale * .08 * t;
        const edge = widthScale * (1 - t) * .56;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + length * .035, y - edge * .3, x + length * .12, y - edge);
        ctx.strokeStyle = "rgba(220,246,225,.26)";
        ctx.lineWidth = .65;
        ctx.stroke();
      }
      ctx.restore();
    }


    function drawFlower(x, y, radius, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#f6d64d";
      for (let petal = 0; petal < 4; petal++) {
        const angle = petal * Math.PI * .5;
        ctx.beginPath();
        ctx.ellipse(
          x + Math.cos(angle) * radius * .58,
          y + Math.sin(angle) * radius * .58,
          radius * .68,
          radius * .38,
          angle,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = "#d9982c";
      ctx.beginPath();
      ctx.arc(x, y, Math.max(.65, radius * .22), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawMustardField(horizon, time) {
      mustardPlants.forEach(plant => {
        const sway = motionQuery.matches ? 0 : Math.sin(time * .0008 + plant.phase) * 2.2;
        const x = plant.x * width;
        const groundY = horizon + height * (.018 + plant.depth * .35);
        const stemHeight = height * plant.height * (.38 + plant.depth);
        const topY = groundY - stemHeight;
        const scale = .28 + plant.depth * 1.25;
        ctx.save();
        ctx.globalAlpha = .22 + plant.depth * .68;
        ctx.strokeStyle = plant.shade > .5 ? "#75954c" : "#4d7f43";
        ctx.lineWidth = Math.max(.7, scale * 1.5);
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + sway * .35, groundY - stemHeight * .5, x + sway, topY);
        ctx.stroke();

        for (const side of [-1, 1]) {
          const leafY = groundY - stemHeight * (.31 + plant.shade * .1);
          const leafX = x + sway * .34;
          ctx.beginPath();
          ctx.moveTo(leafX, leafY);
          ctx.quadraticCurveTo(
            leafX + side * stemHeight * .13,
            leafY - stemHeight * .11,
            leafX + side * stemHeight * .23,
            leafY + stemHeight * .015
          );
          ctx.quadraticCurveTo(leafX + side * stemHeight * .11, leafY + stemHeight * .035, leafX, leafY);
          ctx.fillStyle = "#43834a";
          ctx.fill();
        }
        for (let bloom = 0; bloom < plant.bloomCount; bloom++) {
          const t = bloom / Math.max(1, plant.bloomCount - 1);
          const bx = x + sway * t + Math.sin(plant.phase + bloom * 1.7) * stemHeight * .025;
          const by = topY + t * stemHeight * .16;
          drawFlower(bx, by, Math.max(.8, scale * (.85 - t * .28)), .82);
        }
        ctx.restore();
      });
    }

    function drawRoots(x, surfaceY, reveal, time) {
      if (reveal <= .001) return;
      const soilDepth = height * .45 * reveal;
      const rootBottom = surfaceY + soilDepth;
      const rootCount = 13;
      ctx.save();
      ctx.globalAlpha = reveal;
      ctx.lineCap = "round";
      for (let i = 0; i < rootCount; i++) {
        const side = i % 2 ? 1 : -1;
        const branch = Math.floor(i / 2);
        const spread = (branch + 1) * width * .009;
        const startY = surfaceY + height * (.012 + branch * .009);
        const endY = Math.min(rootBottom, surfaceY + height * (.12 + branch * .024));
        const endX = x + side * spread * (1 + branch * .14);
        ctx.beginPath();
        ctx.moveTo(x + side * width * .002, startY);
        ctx.bezierCurveTo(
          x + side * spread * .18, startY + (endY - startY) * .4,
          endX - side * spread * .28, endY - (endY - startY) * .2,
          endX, endY
        );
        ctx.strokeStyle = i < 2 ? "rgba(220,190,133,.9)" : "rgba(184,145,94,.68)";
        ctx.lineWidth = Math.max(.7, 2.4 - branch * .16);
        ctx.stroke();

        if (branch < 5) {
          const twigX = x + side * spread * .54;
          const twigY = startY + (endY - startY) * .62;
          ctx.beginPath();
          ctx.moveTo(twigX, twigY);
          ctx.quadraticCurveTo(twigX + side * width * .012, twigY + height * .025, twigX + side * width * .023, twigY + height * .05);
          ctx.strokeStyle = "rgba(189,153,104,.5)";
          ctx.lineWidth = .8;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawPlant(x, groundY, scale, time, rootReveal) {
      const heightPx = Math.min(height * .43, Math.min(width, height) * .48) * scale;
      const baseY = groundY;
      const stemTop = baseY - heightPx;
      const sway = motionQuery.matches ? 0 : Math.sin(time * .0008) * heightPx * .012;
      ctx.save();
      ctx.translate(x, 0);

      ctx.beginPath();
      ctx.moveTo(0, baseY + heightPx * .012);
      ctx.bezierCurveTo(-sway, baseY - heightPx * .32, sway * .8, baseY - heightPx * .72, sway, stemTop);
      ctx.strokeStyle = "#3ca653";
      ctx.lineWidth = Math.max(3, width * .004);
      ctx.lineCap = "round";
      ctx.stroke();

      const specs = [
        [.22, .57, .17, 2.72, 1],
        [.34, .64, .19, -.38, 1],
        [.48, .59, .17, 3.16, -1],
        [.60, .52, .15, -.22, 1],
        [.72, .43, .125, 3.34, -1],
        [.82, .33, .095, -.4, 1],
        [.92, .23, .074, 3.02, -1]
      ];
      specs.forEach((spec, index) => {
        const y = baseY - heightPx * spec[0];
        const anchorX = sway * spec[0];
        const len = heightPx * spec[1];
        const leafW = heightPx * spec[2];
        drawLeaf(anchorX, y, len, leafW, spec[3], time, index * .91, spec[4]);
      });


      // Mustard's terminal raceme: small four-petal yellow flowers above the upper leaves.
      ctx.save();
      ctx.strokeStyle = "#6f9747";
      ctx.lineWidth = Math.max(1.2, width * .0018);
      ctx.beginPath();
      ctx.moveTo(sway, stemTop + heightPx * .08);
      ctx.quadraticCurveTo(sway + heightPx * .045, stemTop - heightPx * .1, sway + heightPx * .01, stemTop - heightPx * .2);
      ctx.stroke();
      for (let bloom = 0; bloom < 17; bloom++) {
        const t = bloom / 16;
        const bx = sway + Math.sin(bloom * 1.9) * heightPx * .023;
        const by = stemTop + heightPx * (.055 - t * .22);
        drawFlower(bx, by, Math.max(1.5, heightPx * (.009 - t * .002)), .96);
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(sway, stemTop, Math.max(2, width * .003), 0, Math.PI * 2);
      ctx.fillStyle = "#76c77f";
      ctx.fill();
      ctx.restore();

      drawRoots(x, groundY, rootReveal, time);
    }

    function drawGrass(horizon, time) {
      const motion = motionQuery.matches ? 0 : time * .001;
      grass.forEach(blade => {
        const yBase = horizon + height * (.035 + blade.depth * .45);
        const xBase = blade.x * width;
        const length = height * blade.height * (.45 + blade.depth * 1.1);
        const sway = Math.sin(motion * 1.15 + blade.phase) * length * .15;
        const lean = blade.lean * length + sway;
        ctx.beginPath();
        ctx.moveTo(xBase, yBase);
        ctx.quadraticCurveTo(xBase + lean * .45, yBase - length * .52, xBase + lean, yBase - length);
        ctx.strokeStyle = blade.shade > .52
          ? "rgba(91,190,111," + (.2 + blade.depth * .35) + ")"
          : "rgba(48,132,76," + (.26 + blade.depth * .3) + ")";
        ctx.lineWidth = blade.width * (.55 + blade.depth * 1.5);
        ctx.lineCap = "round";
        ctx.stroke();
      });
    }

    function drawSoil(horizon, reveal) {
      const top = horizon + height * .025;
      const soil = ctx.createLinearGradient(0, top, 0, height);
      soil.addColorStop(0, "#49331f");
      soil.addColorStop(.2, "#39271a");
      soil.addColorStop(.66, "#211a13");
      soil.addColorStop(1, "#100f0b");
      ctx.save();
      ctx.globalAlpha = .88 + reveal * .12;
      ctx.fillStyle = soil;
      ctx.fillRect(0, top, width, height - top);

      for (let layer = 0; layer < 7; layer++) {
        const y = top + height * (.055 + layer * .052);
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= width + 12; x += 12) {
          const wave = Math.sin(x / width * 12 + layer * 1.7) * height * .004;
          ctx.lineTo(x, y + wave);
        }
        ctx.strokeStyle = layer % 2 ? "rgba(180,139,87,.15)" : "rgba(210,174,118,.11)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      let localSeed = 19271;
      const localRandom = () => {
        localSeed = (localSeed * 1103515245 + 12345) & 0x7fffffff;
        return localSeed / 0x80000000;
      };
      ctx.globalAlpha = .24;
      for (let i = 0; i < 420; i++) {
        const x = localRandom() * width;
        const y = top + localRandom() * (height - top);
        const r = .35 + localRandom() * 1.5;
        ctx.fillStyle = i % 2 ? "#ba9060" : "#090907";
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.7, r * .75, localRandom(), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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

      for (let leaf = 0; leaf < 4; leaf++) {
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
      for (let bloom = 0; bloom < plant.bloomCount; bloom++) {
        const t = bloom / Math.max(1, plant.bloomCount - 1);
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

      const sortedPlants = planetPlants.slice().sort((a, b) => project(a.x, a.z).depth - project(b.x, b.z).depth);
      sortedPlants.forEach(plant => {
        const p = project(plant.x, plant.z);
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
    console.info("BNC field: running the Canvas 2D botanical fallback.");
  };
})();