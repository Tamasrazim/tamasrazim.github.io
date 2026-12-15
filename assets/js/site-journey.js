/* Tamasrazim — deterministic WebGL scroll journey, no third-party runtime. */
(function () {
  'use strict';
  var canvas = document.getElementById('journey-world');
  if (!canvas || canvas.dataset.ready === 'true') return;
  canvas.dataset.ready = 'true';

  var reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduced = !!(reducedQuery && reducedQuery.matches);
  var gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'high-performance'
  });
  if (!gl) {
    document.body.classList.add('journey-no-webgl');
    return;
  }

  var vertexSource = [
    'attribute vec3 aPosition;',
    'attribute float aAlpha;',
    'uniform mat4 uProjection;',
    'uniform mat4 uView;',
    'uniform float uPointMode;',
    'uniform float uPointScale;',
    'uniform float uTime;',
    'varying float vAlpha;',
    'void main(){',
    '  vec4 viewPosition = uView * vec4(aPosition, 1.0);',
    '  gl_Position = uProjection * viewPosition;',
    '  float depth = max(1.0, -viewPosition.z);',
    '  gl_PointSize = uPointMode > 0.5 ? clamp(uPointScale * (24.0 / depth), 1.0, 5.0) : 1.0;',
    '  vAlpha = aAlpha * (0.92 + 0.08 * sin(uTime * 0.8 + aPosition.z * 0.04));',
    '}'
  ].join('\n');
  var fragmentSource = [
    'precision mediump float;',
    'uniform float uPointMode;',
    'varying float vAlpha;',
    'void main(){',
    '  float edge = 1.0;',
    '  if(uPointMode > 0.5){',
    '    float d = length(gl_PointCoord - vec2(0.5));',
    '    edge = 1.0 - smoothstep(0.28, 0.5, d);',
    '  }',
    '  gl_FragColor = vec4(vec3(0.84), vAlpha * edge);',
    '}'
  ].join('\n');

  function compile(type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      var message = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }
  function makeProgram() {
    var program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Program link failed');
    }
    return program;
  }

  var program;
  try {
    program = makeProgram();
  } catch (error) {
    document.body.classList.add('journey-no-webgl');
    return;
  }
  gl.useProgram(program);
  var attributes = {
    position: gl.getAttribLocation(program, 'aPosition'),
    alpha: gl.getAttribLocation(program, 'aAlpha')
  };
  var uniforms = {
    projection: gl.getUniformLocation(program, 'uProjection'),
    view: gl.getUniformLocation(program, 'uView'),
    pointMode: gl.getUniformLocation(program, 'uPointMode'),
    pointScale: gl.getUniformLocation(program, 'uPointScale'),
    time: gl.getUniformLocation(program, 'uTime')
  };

  var lineVertices = [];
  var pointVertices = [];
  function pushVertex(target, x, y, z, alpha) {
    target.push(x, y, z, alpha);
  }
  function line(a, b, alpha) {
    pushVertex(lineVertices, a[0], a[1], a[2], alpha);
    pushVertex(lineVertices, b[0], b[1], b[2], alpha);
  }
  function point(x, y, z, alpha) {
    pushVertex(pointVertices, x, y, z, alpha);
  }
  function ring(cx, cy, cz, rx, ry, segments, alpha, phase) {
    var previous = null;
    for (var i = 0; i <= segments; i++) {
      var angle = i / segments * Math.PI * 2 + (phase || 0);
      var current = [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry, cz];
      if (previous) line(previous, current, alpha);
      previous = current;
    }
  }
  function cube(cx, cy, cz, size, alpha, angle) {
    var half = size * 0.5;
    var vertices = [];
    for (var z = -1; z <= 1; z += 2) {
      for (var y = -1; y <= 1; y += 2) {
        for (var x = -1; x <= 1; x += 2) {
          var px = x * half, py = y * half, pz = z * half;
          var c = Math.cos(angle || 0), s = Math.sin(angle || 0);
          vertices.push([cx + px * c - py * s, cy + px * s + py * c, cz + pz]);
        }
      }
    }
    var edges = [[0,1],[0,2],[1,3],[2,3],[4,5],[4,6],[5,7],[6,7],[0,4],[1,5],[2,6],[3,7]];
    edges.forEach(function (edge) { line(vertices[edge[0]], vertices[edge[1]], alpha); });
  }
  function sphere(cx, cy, cz, radius, alpha, steps) {
    var latitudes = steps || 8;
    for (var lat = 1; lat < latitudes; lat++) {
      var phi = Math.PI * lat / latitudes;
      ring(cx, cy + Math.cos(phi) * radius, cz, Math.sin(phi) * radius, Math.sin(phi) * radius, 36, alpha, 0);
    }
    for (var lon = 0; lon < 12; lon++) {
      var theta = lon / 12 * Math.PI * 2;
      var prev = null;
      for (var j = 0; j <= 42; j++) {
        var p = Math.PI * j / 42;
        var v = [
          cx + Math.sin(p) * Math.cos(theta) * radius,
          cy + Math.cos(p) * radius,
          cz + Math.sin(p) * Math.sin(theta) * radius
        ];
        if (prev) line(prev, v, alpha * 0.88);
        prev = v;
      }
    }
  }

  // A long, deterministic environment: portals, lattices, orbital forms and a star field.
  for (var portal = 0; portal < 12; portal++) {
    var z = -24 - portal * 52;
    var x = Math.sin(portal * 0.73) * 3.5;
    var y = Math.cos(portal * 0.47) * 1.8;
    ring(x, y, z, 10 + (portal % 3) * 2.2, 5.8 + (portal % 4) * 1.3, 84, 0.18 + (portal % 2) * 0.07, portal * 0.16);
    ring(x, y, z - 1.4, 8.6 + (portal % 2), 4.9 + (portal % 3), 72, 0.1, -portal * 0.12);
    cube(x + (portal % 2 ? 5 : -5), y + 2, z - 7, 2.2 + (portal % 3), 0.22, portal * 0.21);
    if (portal % 2 === 0) sphere(x * 0.35, y * 0.25, z - 11, 3.7, 0.14, 7);
  }

  for (var level = 0; level < 10; level++) {
    var baseZ = -48 - level * 61;
    var spin = level * 0.19;
    for (var side = 0; side < 4; side++) {
      var a = side / 4 * Math.PI * 2 + spin;
      var px = Math.cos(a) * 8.5;
      var py = Math.sin(a) * 5.2;
      cube(px, py, baseZ, 2.4 + (level % 3), 0.2, spin + a);
      line([0, 0, baseZ + 2], [px, py, baseZ], 0.1);
    }
    sphere(Math.sin(level) * 2, Math.cos(level * 0.8) * 1.4, baseZ - 13, 6.8, 0.095, 9);
  }

  // A central helical rail gives the scroll path continuous forward motion.
  var lastA = null, lastB = null;
  for (var step = 0; step <= 1700; step++) {
    var t = step / 1700;
    var zRail = 8 - t * 620;
    var angleRail = t * Math.PI * 2 * 8;
    var radiusRail = 3.2 + 1.25 * Math.sin(t * Math.PI * 8);
    var aRail = [Math.cos(angleRail) * radiusRail, Math.sin(angleRail) * radiusRail, zRail];
    var bRail = [Math.cos(angleRail + Math.PI) * radiusRail, Math.sin(angleRail + Math.PI) * radiusRail, zRail];
    if (lastA) {
      line(lastA, aRail, 0.12);
      line(lastB, bRail, 0.12);
    }
    if (step % 18 === 0) line(aRail, bRail, 0.08);
    lastA = aRail;
    lastB = bRail;
  }

  // Sparse ground guides and floating dust add scale without covering the text.
  for (var gx = -5; gx <= 5; gx++) {
    line([gx * 5, -9, 10], [gx * 5, -9, -630], 0.075);
  }
  for (var gz = 0; gz < 90; gz++) {
    var gridZ = 8 - gz * 7.2;
    line([-26, -9, gridZ], [26, -9, gridZ], 0.065);
  }
  var seed = 17321;
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (var dust = 0; dust < 1850; dust++) {
    point((random() - 0.5) * 100, (random() - 0.5) * 64, 18 - random() * 670, 0.18 + random() * 0.35);
  }
  for (var node = 0; node < 120; node++) {
    var nz = -12 - node * 5.1;
    point(Math.sin(node * 1.73) * 12, Math.cos(node * 0.91) * 8, nz, 0.42);
  }

  var lineBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lineVertices), gl.STATIC_DRAW);
  var pointBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pointVertices), gl.STATIC_DRAW);

  function perspective(out, fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2);
    var nf = 1 / (near - far);
    out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
    return out;
  }
  function normalize(v) {
    var length = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / length, v[1] / length, v[2] / length];
  }
  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function lookAt(out, eye, center, up) {
    var zAxis = normalize([eye[0] - center[0], eye[1] - center[1], eye[2] - center[2]]);
    var xAxis = normalize(cross(up, zAxis));
    var yAxis = cross(zAxis, xAxis);
    out[0] = xAxis[0]; out[1] = yAxis[0]; out[2] = zAxis[0]; out[3] = 0;
    out[4] = xAxis[1]; out[5] = yAxis[1]; out[6] = zAxis[1]; out[7] = 0;
    out[8] = xAxis[2]; out[9] = yAxis[2]; out[10] = zAxis[2]; out[11] = 0;
    out[12] = -dot(xAxis, eye); out[13] = -dot(yAxis, eye); out[14] = -dot(zAxis, eye); out[15] = 1;
    return out;
  }

  var projection = new Float32Array(16);
  var view = new Float32Array(16);
  var viewWidth = 1, viewHeight = 1, pixelRatio = 1;
  var scrollProgress = 0, pointerX = 0, pointerY = 0, pointerTargetX = 0, pointerTargetY = 0;
  var frame = 0, startTime = performance.now(), lastFrame = 0;
  var chapterNode = document.getElementById('journeyChapter');
  var progressNode = document.getElementById('journeyProgress');
  var percentNode = document.getElementById('journeyPercent');
  var sections = Array.prototype.slice.call(document.querySelectorAll('[data-journey]'));
  var activeChapter = '';
  var frameInterval = window.innerWidth < 720 ? 1000 / 30 : 1000 / 60;

  function resize() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.25 : 1.6);
    viewWidth = Math.max(1, window.innerWidth);
    viewHeight = Math.max(1, window.innerHeight);
    canvas.width = Math.round(viewWidth * pixelRatio);
    canvas.height = Math.round(viewHeight * pixelRatio);
    canvas.style.width = viewWidth + 'px';
    canvas.style.height = viewHeight + 'px';
    gl.viewport(0, 0, canvas.width, canvas.height);
    perspective(projection, Math.PI / 3.2, viewWidth / viewHeight, 0.1, 900);
    drawOnce();
  }
  function updateScroll() {
    var root = document.documentElement;
    var maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
    scrollProgress = Math.max(0, Math.min(1, (window.scrollY || root.scrollTop || 0) / maxScroll));
    if (progressNode) progressNode.style.width = (scrollProgress * 100).toFixed(2) + '%';
    if (percentNode) percentNode.textContent = String(Math.round(scrollProgress * 100)).padStart(2, '0') + '%';
    drawOnce();
  }
  function updateChapter() {
    var middle = window.innerHeight * 0.52;
    var chosen = sections[0];
    var distance = Infinity;
    sections.forEach(function (section) {
      var rect = section.getBoundingClientRect();
      var d = Math.abs((rect.top + Math.min(rect.height, window.innerHeight) * 0.35) - middle);
      if (d < distance) { distance = d; chosen = section; }
    });
    if (!chosen) return;
    var label = chosen.getAttribute('data-journey') || 'JOURNEY';
    if (chapterNode && label !== activeChapter) {
      activeChapter = label;
      chapterNode.textContent = label;
    }
  }
  function bindAttributes(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(attributes.position);
    gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(attributes.alpha);
    gl.vertexAttribPointer(attributes.alpha, 1, gl.FLOAT, false, 16, 12);
  }
  function draw(now) {
    frame = 0;
    if (document.hidden) return;
    if (!reduced && now - lastFrame < frameInterval - 1) {
      frame = window.requestAnimationFrame(draw);
      return;
    }
    lastFrame = now;
    var elapsed = (now - startTime) / 1000;
    pointerX += (pointerTargetX - pointerX) * (reduced ? 0 : 0.045);
    pointerY += (pointerTargetY - pointerY) * (reduced ? 0 : 0.045);
    var travel = 10 - scrollProgress * 620;
    var sway = reduced ? 0 : Math.sin(elapsed * 0.18) * 0.85;
    var eye = [Math.sin(scrollProgress * Math.PI * 5.5) * 2.7 + pointerX * 1.8 + sway, Math.cos(scrollProgress * Math.PI * 2.7) * 1.1 + pointerY * 1.1, travel];
    var target = [Math.sin((scrollProgress + 0.025) * Math.PI * 5.5) * 2.7, Math.cos((scrollProgress + 0.025) * Math.PI * 2.7) * 0.45, travel - 32];
    lookAt(view, eye, target, [0, 1, 0]);

    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniforms.projection, false, projection);
    gl.uniformMatrix4fv(uniforms.view, false, view);
    gl.uniform1f(uniforms.time, reduced ? 0 : elapsed);
    gl.uniform1f(uniforms.pointScale, pixelRatio * 2.2);

    gl.uniform1f(uniforms.pointMode, 0);
    bindAttributes(lineBuffer);
    gl.drawArrays(gl.LINES, 0, lineVertices.length / 4);

    gl.uniform1f(uniforms.pointMode, 1);
    bindAttributes(pointBuffer);
    gl.drawArrays(gl.POINTS, 0, pointVertices.length / 4);
    gl.depthMask(true);
    updateChapter();

    if (!reduced) frame = window.requestAnimationFrame(draw);
  }
  function bindAttributes(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(attributes.position);
    gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(attributes.alpha);
    gl.vertexAttribPointer(attributes.alpha, 1, gl.FLOAT, false, 16, 12);
  }
  function drawOnce() {
    if (!frame && !document.hidden) frame = window.requestAnimationFrame(draw);
  }
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', function () {
    frameInterval = window.innerWidth < 720 ? 1000 / 30 : 1000 / 60;
    resize();
    updateScroll();
  }, { passive: true });
  window.addEventListener('pointermove', function (event) {
    if (reduced || event.pointerType === 'touch') return;
    pointerTargetX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerTargetY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * -2;
    drawOnce();
  }, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    drawOnce();
  });
  canvas.addEventListener('webglcontextlost', function (event) {
    event.preventDefault();
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    document.body.classList.add('journey-no-webgl');
  }, false);

  // Reveal content as each chapter enters the reading area.
  var revealNodes = Array.prototype.slice.call(document.querySelectorAll(
    '.unified-about-archive .about-section, .unified-licences .lic-section, .v3-project-card, .v3-index-card, .v3-approach-item'
  ));
  if ('IntersectionObserver' in window && !reduced) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-journey-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });
    revealNodes.forEach(function (node) {
      node.classList.add('journey-reveal');
      observer.observe(node);
    });
  } else {
    revealNodes.forEach(function (node) { node.classList.add('is-journey-visible'); });
  }

  // Project directory filtering stays local and works with keyboard or touch.
  var projectCards = Array.prototype.slice.call(document.querySelectorAll('.v3-index-card'));
  var searchInput = document.getElementById('piSearch');
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll('.v3-filters [data-filter]'));
  var result = document.getElementById('piResult');
  var empty = document.getElementById('piEmpty');
  var activeFilter = 'all';
  function drawProjects() {
    var term = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var visible = 0;
    projectCards.forEach(function (card) {
      var category = card.getAttribute('data-category') || '';
      var text = (card.getAttribute('data-search') || '') + ' ' + card.textContent;
      var matches = (activeFilter === 'all' || category === activeFilter) && (!term || text.toLowerCase().indexOf(term) !== -1);
      card.hidden = !matches;
      if (matches) visible++;
    });
    if (result) result.textContent = 'Showing ' + visible + ' of ' + projectCards.length + ' projects.';
    if (empty) empty.hidden = visible !== 0;
  }
  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      activeFilter = button.getAttribute('data-filter') || 'all';
      filterButtons.forEach(function (item) {
        var active = item === button;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      drawProjects();
    });
  });
  if (searchInput) {
    searchInput.addEventListener('input', drawProjects);
    searchInput.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        searchInput.value = '';
        activeFilter = 'all';
        filterButtons.forEach(function (button) {
          var active = button.getAttribute('data-filter') === 'all';
          button.classList.toggle('is-active', active);
          button.setAttribute('aria-pressed', String(active));
        });
        drawProjects();
      }
    });
  }
  updateScroll();
  resize();
  drawProjects();
  updateChapter();

  if (reducedQuery) {
    var onMotionChange = function (event) {
      reduced = event.matches;
      if (reduced) {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        drawOnce();
        revealNodes.forEach(function (node) { node.classList.add('is-journey-visible'); });
      } else {
        drawOnce();
      }
    };
    if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onMotionChange);
    else if (reducedQuery.addListener) reducedQuery.addListener(onMotionChange);
  }
})();
