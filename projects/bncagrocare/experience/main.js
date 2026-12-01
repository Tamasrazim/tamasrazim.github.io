(() => {
  "use strict";

  const THREE_URL = "https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, t) => {
    const x = clamp((t - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const lerp = (a, b, t) => a + (b - a) * t;

  document.documentElement.classList.add("js-ready");
  setupNavigation();
  setupFogWipe();
  setupProductGrid();
  setupReveal();
  setupPageProgress();
  setupTrilyvaFilm();

  function setupNavigation() {
    const button = document.getElementById("mobile-menu");
    const nav = document.querySelector(".navigation");
    if (!button || !nav) return;
    button.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      button.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
      nav.classList.remove("open");
      button.setAttribute("aria-expanded", "false");
    }));
  }

  function setupFogWipe() {
    const panel = document.getElementById("frost-panel");
    const canvas = document.getElementById("fog-canvas");
    if (!panel || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let width = 1, height = 1, dpr = 1, strokes = [];
    let cleared = false;
    function resize() {
      const rect = panel.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintFog();
      strokes.forEach(s => erase(s.x, s.y, s.radius));
    }
    function paintFog() {
      ctx.clearRect(0, 0, width, height);
      const fog = ctx.createLinearGradient(0, 0, width, height);
      fog.addColorStop(0, "rgba(225,230,210,.24)");
      fog.addColorStop(.42, "rgba(190,198,177,.16)");
      fog.addColorStop(1, "rgba(218,205,164,.2)");
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, width, height);
      let seed = 8917;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 1800; i++) {
        const x = random() * width, y = random() * height;
        const r = .3 + random() * 1.4;
        ctx.fillStyle = random() > .5 ? "rgba(255,255,240,.075)" : "rgba(5,9,5,.055)";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const haze = ctx.createRadialGradient(width * .48, height * .44, 5, width * .48, height * .44, width * .65);
      haze.addColorStop(0, "rgba(239,240,219,.22)");
      haze.addColorStop(1, "rgba(239,240,219,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, width, height);
    }
    function erase(x, y, radius) {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const brush = ctx.createRadialGradient(x, y, radius * .08, x, y, radius);
      brush.addColorStop(0, "rgba(0,0,0,.96)");
      brush.addColorStop(.62, "rgba(0,0,0,.72)");
      brush.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = brush;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    panel.addEventListener("pointermove", event => {
      const rect = panel.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      const radius = Math.max(48, Math.min(92, width * .19));
      erase(x, y, radius);
      strokes.push({ x, y, radius });
      if (strokes.length > 900) strokes.shift();
      if (!cleared) {
        cleared = true;
        panel.classList.add("is-wiped");
        const hint = panel.querySelector(".wipe-instruction");
        if (hint) hint.classList.add("is-dimmed");
      }
    }, { passive: true });
    panel.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch") {
        const rect = panel.getBoundingClientRect();
        const x = event.clientX - rect.left, y = event.clientY - rect.top;
        erase(x, y, Math.max(64, width * .22));
        strokes.push({ x, y, radius: Math.max(64, width * .22) });
      }
    }, { passive: true });
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(panel);
    else window.addEventListener("resize", resize, { passive: true });
    resize();
  }

  function setupProductGrid() {
    const root = document.getElementById("product-grid");
    const list = Array.isArray(window.BNC_PRODUCTS) ? window.BNC_PRODUCTS : [];
    const count = document.getElementById("product-count");
    if (!root) return;
    if (count) count.textContent = String(list.length).padStart(2, "0");
    const escape = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
    if (!list.length) {
      root.innerHTML = '<div class="product-loading">The product list could not be loaded. Open the full catalogue or contact BNC AgroCare.</div>';
      return;
    }
    const packshots = {
      "02": "./catalog/IMG-20260713-WA0002.jpg",
      "03": "./catalog/IMG-20260713-WA0000.jpg",
      "07": "./catalog/IMG-20260713-WA0001.jpg",
      "09": "./catalog/IMG-20260713-WA0003.jpg"
    };
    root.innerHTML = list.map(product => {
      const packs = Array.isArray(product.packs) ? product.packs : [];
      const photo = packshots[product.code];
      return '<article class="product-card reveal' + (photo ? ' has-image' : '') + '">' +
        '<div class="product-card-head"><span>PRODUCT / ' + escape(product.code) + '</span><span class="product-pack-count">' + packs.length + ' PACK FORMAT' + (packs.length === 1 ? "" : "S") + '</span></div>' +
        '<div class="product-main"><div class="product-copy"><h3>' + escape(product.name) + '</h3><div class="pack-heading">SUPPLIED PACK FORMATS</div></div>' +
        (photo ? '<div class="product-visual"><img src="' + photo + '" alt="' + escape(product.name) + ' product pack" loading="lazy" decoding="async"></div>' : '') +
        '</div>' +
        '<div class="product-packs">' + packs.map(pack => '<span class="product-pack">' + escape(pack) + '</span>').join("") + '</div>' +
        '</article>';
    }).join("");
    observeReveals(root);
  }

  function setupReveal() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    observeReveals(document);
  }
  function observeReveals(root) {
    const nodes = root.querySelectorAll ? root.querySelectorAll(".reveal:not(.is-visible)") : [];
    if (!("IntersectionObserver" in window)) {
      nodes.forEach(node => node.classList.add("is-visible"));
      return;
    }
    if (!window.__bncRevealObserver) {
      window.__bncRevealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          window.__bncRevealObserver.unobserve(entry.target);
        });
      }, { threshold: .12, rootMargin: "0px 0px -5% 0px" });
    }
    nodes.forEach(node => window.__bncRevealObserver.observe(node));
  }

  function setupPageProgress() {
    const bar = document.getElementById("page-progress");
    let raf = 0;
    const draw = () => {
      raf = 0;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = clamp(window.scrollY / max, 0, 1);
      document.documentElement.style.setProperty("--progress", p.toFixed(4));
      if (bar) bar.style.width = (p * 100) + "%";
    };
    window.addEventListener("scroll", () => {
      if (!raf) raf = requestAnimationFrame(draw);
    }, { passive: true });
    window.addEventListener("resize", draw, { passive: true });
    draw();
  }

  function setupTrilyvaFilm() {
    const canvas = document.getElementById("film-canvas");
    if (!canvas || typeof window.renderFrame !== "function") return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let width = 1, height = 1, dpr = 1, raf = 0, start = performance.now();
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function render(now) {
      const time = ((now - start) / 1000) % 12;
      const fps = 60;
      const frame = Math.floor(time * fps) % 720;
      window.renderFrame(time, frame, fps, ctx, width, height);
      raf = requestAnimationFrame(render);
    }
    window.addEventListener("resize", resize, { passive: true });
    resize();
    raf = requestAnimationFrame(render);
  }

  async function bootExperience() {
    const canvas = document.getElementById("world-canvas");
    if (!canvas) return;
    let THREE;
    try {
      THREE = await import(THREE_URL);
    } catch (error) {
      console.error("BNC 3D scene could not load Three.js.", error);
      document.documentElement.classList.add("scene-unavailable");
      return;
    }
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050705);
    scene.fog = new THREE.FogExp2(0x080b07, 0.034);
    const camera = new THREE.PerspectiveCamera(39, window.innerWidth / window.innerHeight, 0.1, 160);
    camera.position.set(0, 2.65, 10.2);
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene.add(new THREE.HemisphereLight(0xd7d9ab, 0x171a0e, 1.25));
    const sun = new THREE.DirectionalLight(0xffe1a0, 4.1);
    sun.position.set(-5.5, 8.5, 4.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -13;
    sun.shadow.camera.right = 13;
    sun.shadow.camera.top = 13;
    sun.shadow.camera.bottom = -13;
    scene.add(sun);
    const rim = new THREE.PointLight(0xdcb36a, 95, 25, 2);
    rim.position.set(3.5, 3.8, -2.5);
    scene.add(rim);
    const front = new THREE.PointLight(0x8c9b54, 42, 18, 2);
    front.position.set(-3.8, 2.1, 3.5);
    scene.add(front);

    const world = new THREE.Group();
    scene.add(world);
    const groundGeometry = new THREE.PlaneGeometry(180, 180, 100, 100);
    const groundPositions = groundGeometry.attributes.position;
    for (let i = 0; i < groundPositions.count; i++) {
      const x = groundPositions.getX(i), y = groundPositions.getY(i);
      groundPositions.setZ(i, Math.sin(x * .21) * .035 + Math.cos(y * .19) * .045 + Math.sin((x + y) * .07) * .06);
    }
    groundGeometry.computeVertexNormals();
    const groundMaterial = new THREE.MeshStandardMaterial({
      color: 0x15180d, roughness: .98, metalness: 0, side: THREE.DoubleSide,
      transparent: true, opacity: 1, depthWrite: true
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -.045;
    ground.receiveShadow = true;
    world.add(ground);

    const soilMaterial = new THREE.MeshStandardMaterial({
      color: 0x3b2b19, roughness: 1, metalness: 0, transparent: true, opacity: .9, depthWrite: false
    });
    const soilDisk = new THREE.Mesh(new THREE.CircleGeometry(4.3, 96), soilMaterial);
    soilDisk.rotation.x = -Math.PI / 2;
    soilDisk.position.y = -.012;
    soilDisk.receiveShadow = true;
    world.add(soilDisk);

    const grassGeometry = createGrassGeometry(THREE);
    const grassMaterial = new THREE.MeshStandardMaterial({
      color: 0xc2a05c, roughness: .78, metalness: 0, side: THREE.DoubleSide
    });
    grassMaterial.onBeforeCompile = shader => {
      shader.uniforms.uFieldTime = { value: 0 };
      shader.vertexShader = "uniform float uFieldTime;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "#ifdef USE_INSTANCING",
        "float bncPhase = instanceMatrix[3].x * 0.19 + instanceMatrix[3].z * 0.17;",
        "float bncSway = sin(uFieldTime * 1.05 + bncPhase) * 0.17 + sin(uFieldTime * 0.53 + bncPhase * 1.7) * 0.08;",
        "transformed.x += bncSway * uv.y * uv.y;",
        "transformed.z += cos(uFieldTime * 0.82 + bncPhase) * 0.035 * uv.y * uv.y;",
        "#endif"
      ].join("\n"));
      grassMaterial.userData.shader = shader;
    };
    grassMaterial.customProgramCacheKey = () => "bnc-instanced-grass-wind-v1";
    const grass = new THREE.InstancedMesh(grassGeometry, grassMaterial, 24500);
    grass.castShadow = true;
    grass.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const instanceColor = new THREE.Color();
    let seed = 1912026;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let placed = 0;
    while (placed < grass.count) {
      const x = (random() - .5) * 54;
      const z = (random() - .5) * 54;
      const distance = Math.hypot(x, z);
      if (distance < 2.7 || distance > 27) continue;
      const angle = random() * Math.PI * 2;
      const scale = .55 + random() * 1.7;
      dummy.position.set(x, -.02, z);
      dummy.rotation.set((random() - .5) * .12, angle, (random() - .5) * .09);
      dummy.scale.set(.75 + random() * .7, scale, .65 + random() * .7);
      dummy.updateMatrix();
      grass.setMatrixAt(placed, dummy.matrix);
      const hue = .105 + random() * .055;
      const saturation = .28 + random() * .24;
      const lightness = .34 + random() * .25;
      instanceColor.setHSL(hue, saturation, lightness);
      grass.setColorAt(placed, instanceColor);
      placed++;
    }
    grass.instanceMatrix.needsUpdate = true;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    world.add(grass);

    const plant = createPlant(THREE, random);
    plant.position.set(0, 0, 0);
    plant.scale.setScalar(1.05);
    scene.add(plant);

    const pollen = createPollen(THREE, random);
    scene.add(pollen.points);

    const cameraKeys = [
      { at: 0, pos: [0, 2.55, 10.2], target: [0, 1.05, 0] },
      { at: .18, pos: [-3.6, 3.1, 7.6], target: [0, 1.05, 0] },
      { at: .38, pos: [4.2, 2.65, 6.7], target: [0, 1.05, 0] },
      { at: .58, pos: [2.7, 1.25, 5.2], target: [0, .55, 0] },
      { at: .78, pos: [0.8, .28, 4.5], target: [0, -.12, 0] },
      { at: .91, pos: [-1.8, -.85, 4.6], target: [0, -.78, 0] },
      { at: 1, pos: [1.4, -.45, 5.2], target: [0, -.66, 0] }
    ];
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let scrollProgress = 0;
    let lastTime = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
    }
    function sampleCamera(t) {
      let a = cameraKeys[0], b = cameraKeys[cameraKeys.length - 1];
      for (let i = 0; i < cameraKeys.length - 1; i++) {
        if (t >= cameraKeys[i].at && t <= cameraKeys[i + 1].at) {
          a = cameraKeys[i]; b = cameraKeys[i + 1]; break;
        }
      }
      const q = smooth(a.at, b.at, t);
      return {
        pos: a.pos.map((v, i) => lerp(v, b.pos[i], q)),
        target: a.target.map((v, i) => lerp(v, b.target[i], q))
      };
    }
    function updateScroll() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = clamp(window.scrollY / max, 0, 1);
    }
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      pointer.tx = (event.clientX / Math.max(1, window.innerWidth) - .5) * .28;
      pointer.ty = (event.clientY / Math.max(1, window.innerHeight) - .5) * .18;
    }, { passive: true });
    updateScroll();
    resize();

    function tick(now) {
      requestAnimationFrame(tick);
      const time = now * .001;
      const delta = Math.min(.05, Math.max(0, (now - lastTime) * .001));
      lastTime = now;
      const drift = reduced ? 0 : time;
      pointer.x = lerp(pointer.x, pointer.tx, .035);
      pointer.y = lerp(pointer.y, pointer.ty, .035);
      const pose = sampleCamera(scrollProgress);
      camera.position.set(
        pose.pos[0] + pointer.x * (1 - scrollProgress * .45),
        pose.pos[1] - pointer.y * (1 - scrollProgress * .45),
        pose.pos[2]
      );
      camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
      plant.rotation.y = .04 * Math.sin(drift * .25);
      plant.userData.leaves.forEach((leaf, index) => {
        const amount = reduced ? 0 : Math.sin(drift * (1.03 + index * .045) + leaf.userData.phase) * .035;
        leaf.rotation.z = leaf.userData.baseZ + amount;
        leaf.rotation.y = leaf.userData.baseY + Math.sin(drift * .7 + leaf.userData.phase) * .025;
      });
      const shader = grassMaterial.userData.shader;
      if (shader) shader.uniforms.uFieldTime.value = drift;
      const rootReveal = smooth(.68, .9, scrollProgress);
      soilMaterial.opacity = lerp(.9, .26, rootReveal);
      groundMaterial.opacity = lerp(1, .24, rootReveal);
      groundMaterial.depthWrite = rootReveal < .74;
      pollen.points.rotation.y += delta * .012;
      pollen.material.opacity = lerp(.26, .54, smooth(.12, .5, scrollProgress));
      renderer.render(scene, camera);
    }
    requestAnimationFrame(tick);
    window.__BNC_FIELD_EXPERIENCE__ = { renderer, scene, camera, plant, grass, get progress() { return scrollProgress; } };
  }

  function createGrassGeometry(THREE) {
    const positions = [], uvs = [], indices = [];
    const rows = 6, cols = 2;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const width = .052 * (1 - t * .94);
      for (let col = 0; col <= cols; col++) {
        const side = col / cols * 2 - 1;
        positions.push(side * width, t * .9, Math.sin(t * Math.PI) * .035);
        uvs.push(col / cols, t);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const a = row * (cols + 1) + col;
        const b = a + cols + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  function createPlant(THREE, random) {
    const group = new THREE.Group();
    group.userData.leaves = [];
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(.025, .52, -.015),
      new THREE.Vector3(-.035, 1.12, 0),
      new THREE.Vector3(.015, 1.72, .015),
      new THREE.Vector3(.11, 2.35, 0)
    ]);
    const stem = new THREE.Mesh(
      new THREE.TubeGeometry(stemCurve, 72, .035, 12, false),
      new THREE.MeshStandardMaterial({ color: 0x58713a, roughness: .55, metalness: .02 })
    );
    stem.castShadow = true;
    group.add(stem);

    const leafSpecs = [
      { y: .42, length: 1.42, width: .235, angle: -.2, z: -.24 },
      { y: .72, length: 1.7, width: .265, angle: 2.8, z: -.13 },
      { y: 1.02, length: 1.58, width: .245, angle: .82, z: -.04 },
      { y: 1.34, length: 1.45, width: .22, angle: 4.25, z: .1 },
      { y: 1.65, length: 1.15, width: .19, angle: 1.8, z: .27 },
      { y: 1.93, length: .88, width: .15, angle: 5.1, z: .52 }
    ];
    leafSpecs.forEach((spec, index) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, spec.y, 0);
      pivot.rotation.y = spec.angle;
      pivot.rotation.z = spec.z;
      pivot.userData.baseZ = spec.z;
      pivot.userData.baseY = spec.angle;
      pivot.userData.phase = random() * Math.PI * 2;
      pivot.add(createLeaf(THREE, spec.length, spec.width, index));
      pivot.userData.phase = random() * Math.PI * 2;
      group.add(pivot);
      group.userData.leaves.push(pivot);
    });

    const rootMaterial = new THREE.MeshStandardMaterial({
      color: 0xb79a63, roughness: .92, metalness: 0, transparent: true, opacity: .76
    });
    const rootSpecs = [];
    rootSpecs.push([[0, -.03, 0], [.01, -.46, .03], [-.025, -1.08, .02], [.08, -1.72, .05]]);
    for (let i = 0; i < 22; i++) {
      const angle = random() * Math.PI * 2;
      const length = .58 + random() * 1.28;
      const depth = .28 + random() * .98;
      const startY = -.18 - random() * .62;
      const bend = (random() - .5) * .32;
      rootSpecs.push([
        [0, startY, 0],
        [Math.cos(angle) * length * .28, startY - depth * .35, Math.sin(angle) * length * .28],
        [Math.cos(angle + bend) * length * .7, startY - depth * .78, Math.sin(angle + bend) * length * .7],
        [Math.cos(angle + bend * 1.8) * length, startY - depth, Math.sin(angle + bend * 1.8) * length]
      ]);
    }
    rootSpecs.forEach((points, index) => {
      const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
      const radius = index === 0 ? .026 : .006 + random() * .009;
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, radius, 7, false), rootMaterial);
      mesh.castShadow = true;
      group.add(mesh);
    });

    const rootCrown = new THREE.Mesh(
      new THREE.SphereGeometry(.09, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0x987c48, roughness: .8 })
    );
    rootCrown.position.y = -.08;
    rootCrown.scale.set(1.05, .55, 1.05);
    group.add(rootCrown);
    return group;
  }

  function createLeaf(THREE, length, width, index) {
    const root = new THREE.Group();
    const positions = [], uvs = [], indices = [];
    const rows = 30, cols = 10;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const taper = Math.pow(Math.sin(Math.PI * Math.pow(t, .88)), .82);
      const halfWidth = width * taper * .5;
      const rise = Math.sin(t * Math.PI) * .13 + t * .16;
      const curl = Math.sin(t * Math.PI * 1.2) * .025;
      for (let col = 0; col <= cols; col++) {
        const side = col / cols * 2 - 1;
        positions.push(length * t, rise + Math.abs(side) * curl, side * halfWidth);
        uvs.push(t, col / cols);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const a = row * (cols + 1) + col;
        const b = a + cols + 1;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const palette = [0x78924a, 0x9aaa59, 0x5c7d3e, 0x8a9c4e, 0x6c8741, 0xa0a75e];
    const material = new THREE.MeshStandardMaterial({
      color: palette[index % palette.length], roughness: .47, metalness: .01, side: THREE.DoubleSide
    });
    const blade = new THREE.Mesh(geometry, material);
    blade.castShadow = true;
    blade.receiveShadow = true;
    root.add(blade);

    const veinPoints = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      veinPoints.push(new THREE.Vector3(length * t, Math.sin(t * Math.PI) * .13 + t * .16 + .006, 0));
    }
    const centralVein = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(veinPoints), 36, .006, 5, false),
      new THREE.MeshStandardMaterial({ color: 0xd4d49a, roughness: .72, transparent: true, opacity: .58 })
    );
    root.add(centralVein);

    const veinMaterial = new THREE.LineBasicMaterial({ color: 0xd9d9a0, transparent: true, opacity: .2 });
    const veinPositions = [];
    for (let i = 3; i < 18; i += 2) {
      const t = i / 20;
      const x = length * t;
      const y = Math.sin(t * Math.PI) * .13 + t * .16 + .008;
      const spread = width * Math.pow(Math.sin(Math.PI * t), .82) * .45;
      veinPositions.push(x, y, 0, x + length * .08, y + .025, spread);
      veinPositions.push(x, y, 0, x + length * .08, y + .025, -spread);
    }
    const vg = new THREE.BufferGeometry();
    vg.setAttribute("position", new THREE.Float32BufferAttribute(veinPositions, 3));
    root.add(new THREE.LineSegments(vg, veinMaterial));
    return root;
  }

  function createPollen(THREE, random) {
    const count = 760, positions = [], phases = [], sizes = [];
    for (let i = 0; i < count; i++) {
      const radius = 2 + random() * 18;
      const angle = random() * Math.PI * 2;
      positions.push(Math.cos(angle) * radius, .2 + random() * 5.5, Math.sin(angle) * radius);
      phases.push(random() * Math.PI * 2);
      sizes.push(.6 + random() * 1.8);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aPhase", new THREE.Float32BufferAttribute(phases, 1));
    geometry.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
    const material = new THREE.PointsMaterial({ color: 0xd5b76c, size: .028, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geometry, material);
    return { points, material };
  }

  bootExperience().catch(error => {
    console.error("BNC field experience failed to initialise.", error);
    document.documentElement.classList.add("scene-unavailable");
  });
})();