// What this does: Runs a lightweight 3D camera through the single-page site.
// The background mesh uses local perspective projection; section and card depth follows scroll.

(function () {
  'use strict';

  var doc = document;
  var win = window;
  var root = doc.documentElement;
  var body = doc.body;

  if (!body || !body.classList.contains('home-v2')) return;

  var canvas = doc.getElementById('depthCanvas');
  var context = null;
  try {
    context = canvas && canvas.getContext ? canvas.getContext('2d', { alpha: true }) : null;
  } catch (error) {
    context = null;
  }

  var hudValue = doc.getElementById('depthReadout');
  var reduceQuery = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var fineQuery = win.matchMedia ? win.matchMedia('(pointer: fine)') : null;
  var reducedMotion = !!(reduceQuery && reduceQuery.matches);
  var finePointer = !!(fineQuery && fineQuery.matches);

  var TAU = Math.PI * 2;
  var GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
  var frameInterval = 1000 / 30;
  var viewWidth = Math.max(1, win.innerWidth);
  var viewHeight = Math.max(1, win.innerHeight);
  var pixelRatio = 1;
  var targetProgress = 0;
  var currentProgress = 0;
  var pointerX = 0;
  var pointerY = 0;
  var targetPointerX = 0;
  var targetPointerY = 0;
  var frameId = 0;
  var lastFrame = 0;
  var lastTime = 0;
  var running = false;

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function damp(current, target, amount) {
    return current + (target - current) * amount;
  }

  function measureProgress() {
    var maxScroll = Math.max(1, doc.documentElement.scrollHeight - win.innerHeight);
    var scrollTop = win.scrollY || doc.documentElement.scrollTop || 0;
    targetProgress = clamp(scrollTop / maxScroll, 0, 1);
  }

  var panelSelector = [
    '#top',
    '#work',
    '#about',
    '#approach',
    '#elsewhere',
    '#contact',
    '#project-directory .v3-index-hero',
    '#project-directory .v3-index-controls',
    '#project-directory .v3-index-grid',
    '#about-details .about-section',
    '#licences .lic-hero',
    '#licences .lic-section'
  ].join(',');

  var panelNodes = Array.prototype.slice.call(doc.querySelectorAll(panelSelector));
  var panels = panelNodes.map(function (element, index) {
    var strength = element.matches('.lic-section, .lic-hero, .v3-index-grid') ? 0.58 :
      element.matches('.about-section') ? 1.05 :
      element.id === 'top' ? 1.55 : 1.1;
    element.setAttribute('data-depth-panel', '');
    return {
      element: element,
      strength: strength,
      index: index,
      tilt: 0,
      yaw: 0,
      z: 0,
      y: 0
    };
  });

  var cardSelector = [
    '#work .v3-project-card',
    '#project-directory .v3-index-card',
    '#about-details .about-tile',
    '#approach .v3-approach-item',
    '#elsewhere .v3-social-links a',
    '#licences .lic-card',
    '#licences .lic-list article',
    '#licences .lic-contact'
  ].join(',');

  var cardNodes = Array.prototype.slice.call(doc.querySelectorAll(cardSelector));
  var cards = cardNodes.map(function (element, index) {
    var record = {
      element: element,
      index: index,
      pointerX: 0,
      pointerY: 0,
      targetPointerX: 0,
      targetPointerY: 0,
      x: 0,
      y: 0,
      z: 10,
      lift: 0
    };

    element.classList.add('depth-card');

    if (finePointer && !reducedMotion) {
      element.addEventListener('pointermove', function (event) {
        var rect = element.getBoundingClientRect();
        var nx = clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
        var ny = clamp((event.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
        record.targetPointerX = (0.5 - ny) * 4.2;
        record.targetPointerY = (nx - 0.5) * 5.4;
      }, { passive: true });

      element.addEventListener('pointerleave', function () {
        record.targetPointerX = 0;
        record.targetPointerY = 0;
      }, { passive: true });
    }

    return record;
  });

  function resizeCanvas() {
    viewWidth = Math.max(1, win.innerWidth);
    viewHeight = Math.max(1, win.innerHeight);
    pixelRatio = Math.min(viewWidth < 600 ? 1.12 : 1.42, win.devicePixelRatio || 1);

    if (context && canvas) {
      canvas.width = Math.max(1, Math.round(viewWidth * pixelRatio));
      canvas.height = Math.max(1, Math.round(viewHeight * pixelRatio));
      canvas.style.width = viewWidth + 'px';
      canvas.style.height = viewHeight + 'px';
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }

    measureProgress();
    if (reducedMotion) drawScene(0);
  }

  function rotatePoint(point, rx, ry, rz) {
    var sx = Math.sin(rx);
    var cx = Math.cos(rx);
    var sy = Math.sin(ry);
    var cy = Math.cos(ry);
    var sz = Math.sin(rz);
    var cz = Math.cos(rz);

    var y1 = point.y * cx - point.z * sx;
    var z1 = point.y * sx + point.z * cx;
    var x2 = point.x * cy + z1 * sy;
    var z2 = -point.x * sy + z1 * cy;

    return {
      x: x2 * cz - y1 * sz,
      y: x2 * sz + y1 * cz,
      z: z2
    };
  }

  function projectPoint(point, world, camera, focal, centerX, centerY) {
    var rotated = rotatePoint(point, world.rx, world.ry, world.rz);
    var depth = Math.max(0.65, camera - rotated.z);
    var scale = focal / depth;

    return {
      x: centerX + rotated.x * scale,
      y: centerY + rotated.y * scale,
      z: rotated.z,
      scale: scale
    };
  }

  var particles = [];
  var particleCount = viewWidth < 600 ? 92 : 178;

  for (var particleIndex = 0; particleIndex < particleCount; particleIndex++) {
    var unitY = 1 - 2 * ((particleIndex + 0.5) / particleCount);
    var horizontalRadius = Math.sqrt(Math.max(0, 1 - unitY * unitY));
    var theta = particleIndex * GOLDEN_ANGLE;
    var shellRadius = 1.72 + 0.28 * Math.sin(particleIndex * 2.37);

    particles.push({
      x: Math.cos(theta) * horizontalRadius * shellRadius,
      y: unitY * shellRadius,
      z: Math.sin(theta) * horizontalRadius * shellRadius,
      size: 0.65 + ((particleIndex % 5) * 0.16)
    });
  }

  function drawCurve(points, alpha, width, closePath) {
    if (!context || points.length < 2) return;

    context.beginPath();
    var started = false;

    points.forEach(function (point) {
      if (!point || point.z < -3.8) return;
      if (!started) {
        context.moveTo(point.x, point.y);
        started = true;
      } else {
        context.lineTo(point.x, point.y);
      }
    });

    if (closePath) context.closePath();
    context.strokeStyle = 'rgba(239,239,234,' + alpha + ')';
    context.lineWidth = width;
    context.stroke();
  }

  function makeRing(radius, ringRotation, world, camera, focal, centerX, centerY, alpha, segments) {
    var projected = [];

    for (var i = 0; i < segments; i++) {
      var angle = (i / segments) * TAU;
      var local = rotatePoint({
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        z: 0
      }, ringRotation.x, ringRotation.y, ringRotation.z);

      projected.push(projectPoint(local, world, camera, focal, centerX, centerY));
    }

    drawCurve(projected, alpha, 0.72, true);
  }

  function drawScene(time) {
    if (!context || !canvas) return;

    context.clearRect(0, 0, viewWidth, viewHeight);
    context.save();
    context.globalCompositeOperation = 'screen';

    var progress = currentProgress;
    var smallScreen = viewWidth < 700;
    var phase = progress * TAU;
    var centerX = viewWidth * (smallScreen ? (0.72 - progress * 0.12) : (0.76 - progress * 0.24));
    var centerY = viewHeight * (0.47 + Math.sin(phase - 0.72) * 0.095);
    var focal = Math.min(viewWidth, viewHeight) * 0.74;
    var camera = 4.8 - Math.sin(phase) * 0.22;
    var seconds = time * 0.001;

    var world = {
      rx: 0.22 + seconds * 0.045 + pointerY * 0.25 + progress * 0.64,
      ry: seconds * 0.058 + phase * 1.18 + pointerX * 0.28,
      rz: -0.16 + progress * 1.42
    };

    var halo = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, Math.min(viewWidth, viewHeight) * 0.35);
    halo.addColorStop(0, 'rgba(255,255,255,.035)');
    halo.addColorStop(0.38, 'rgba(255,255,255,.012)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, viewWidth, viewHeight);

    makeRing(1.10, { x: 0.92, y: -0.42, z: 0.12 }, world, camera, focal, centerX, centerY, 0.22, 128);
    makeRing(1.42, { x: -0.56, y: 0.22, z: -0.52 }, world, camera, focal, centerX, centerY, 0.13, 144);
    makeRing(1.72, { x: 0.36, y: 0.92, z: 0.38 }, world, camera, focal, centerX, centerY, 0.095, 156);
    makeRing(2.03, { x: 1.18, y: 0.15, z: -0.82 }, world, camera, focal, centerX, centerY, 0.06, 168);

    // Latitude and longitude lines give the orbit a visible spherical surface.
    for (var latitude = -1.04; latitude <= 1.05; latitude += 0.35) {
      var latitudePoints = [];
      for (var longitudeStep = 0; longitudeStep < 84; longitudeStep++) {
        var longitude = (longitudeStep / 84) * TAU;
        var latitudeRadius = Math.cos(latitude);
        latitudePoints.push(projectPoint({
          x: Math.cos(longitude) * latitudeRadius * 1.02,
          y: Math.sin(latitude) * 1.02,
          z: Math.sin(longitude) * latitudeRadius * 1.02
        }, world, camera, focal, centerX, centerY));
      }
      drawCurve(latitudePoints, 0.075, 0.62, true);
    }

    for (var meridian = 0; meridian < 12; meridian++) {
      var longitudeAngle = (meridian / 12) * Math.PI;
      var meridianPoints = [];
      for (var latitudeStep = 0; latitudeStep < 72; latitudeStep++) {
        var latitudeAngle = -Math.PI / 2 + (latitudeStep / 71) * Math.PI;
        var longitudeRadius = Math.cos(latitudeAngle);
        meridianPoints.push(projectPoint({
          x: Math.cos(longitudeAngle) * longitudeRadius * 1.02,
          y: Math.sin(latitudeAngle) * 1.02,
          z: Math.sin(longitudeAngle) * longitudeRadius * 1.02
        }, world, camera, focal, centerX, centerY));
      }
      drawCurve(meridianPoints, 0.055, 0.58, false);
    }

    var projectedParticles = particles.map(function (particle) {
      return projectPoint(particle, world, camera, focal, centerX, centerY);
    });

    projectedParticles.forEach(function (point, index) {
      var neighbors = [index + 1, index + 9, index + 23];
      neighbors.forEach(function (neighborIndex) {
        var other = projectedParticles[neighborIndex % projectedParticles.length];
        var distance = Math.hypot(other.x - point.x, other.y - point.y);
        if (distance < (smallScreen ? 100 : 150)) {
          var opacity = (1 - distance / (smallScreen ? 100 : 150)) * 0.085;
          context.beginPath();
          context.moveTo(point.x, point.y);
          context.lineTo(other.x, other.y);
          context.strokeStyle = 'rgba(244,244,239,' + opacity + ')';
          context.lineWidth = 0.55;
          context.stroke();
        }
      });

      var depthOpacity = clamp(0.095 + (point.z + 2) * 0.025, 0.035, 0.16);
      context.beginPath();
      context.arc(point.x, point.y, particleSize(point.scale, particles[index].size), 0, TAU);
      context.fillStyle = 'rgba(245,245,240,' + depthOpacity + ')';
      context.fill();
    });

    var core = projectPoint({ x: 0, y: 0, z: 0 }, world, camera, focal, centerX, centerY);
    var coreRadius = 0.25 * core.scale;
    var coreGlow = context.createRadialGradient(core.x, core.y, coreRadius * 0.1, core.x, core.y, coreRadius * 2.7);
    coreGlow.addColorStop(0, 'rgba(255,255,255,.075)');
    coreGlow.addColorStop(0.26, 'rgba(255,255,255,.022)');
    coreGlow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = coreGlow;
    context.beginPath();
    context.arc(core.x, core.y, coreRadius * 2.7, 0, TAU);
    context.fill();

    context.beginPath();
    context.arc(core.x, core.y, coreRadius * 0.68, 0, TAU);
    context.fillStyle = 'rgba(3,3,3,.92)';
    context.fill();
    context.strokeStyle = 'rgba(245,245,240,.28)';
    context.lineWidth = 0.85;
    context.stroke();

    context.beginPath();
    context.ellipse(core.x, core.y, coreRadius * 1.42, coreRadius * 0.44, world.ry * 0.45, 0, TAU);
    context.strokeStyle = 'rgba(245,245,240,.18)';
    context.lineWidth = 0.8;
    context.stroke();

    context.restore();
  }

  function particleSize(scale, base) {
    return clamp(base * scale * 0.009, 0.65, 2.05);
  }

  function updatePanels() {
    var viewport = Math.max(1, win.innerHeight);

    panels.forEach(function (record) {
      var rect = record.element.getBoundingClientRect();
      var center = rect.top + rect.height * 0.5;
      var focus = clamp((center - viewport * 0.5) / (viewport * 0.95), -1.8, 1.8);
      var proximity = 1 - Math.min(1, Math.abs(focus) / 1.7);
      var targetTilt = clamp(focus * record.strength, -1.75, 1.75);
      var targetYaw = Math.sin(currentProgress * TAU + record.index * 0.64) * 0.13;
      var targetZ = proximity * 19 - 7;
      var targetY = clamp(-focus * 2.4, -5, 5);

      record.tilt = damp(record.tilt, targetTilt, 0.12);
      record.yaw = damp(record.yaw, targetYaw, 0.1);
      record.z = damp(record.z, targetZ, 0.12);
      record.y = damp(record.y, targetY, 0.12);

      record.element.style.setProperty('--depth-tilt', record.tilt.toFixed(3) + 'deg');
      record.element.style.setProperty('--depth-yaw', record.yaw.toFixed(3) + 'deg');
      record.element.style.setProperty('--depth-z', record.z.toFixed(2) + 'px');
      record.element.style.setProperty('--depth-y', record.y.toFixed(2) + 'px');
    });

    cards.forEach(function (record) {
      var rect = record.element.getBoundingClientRect();
      var center = rect.top + rect.height * 0.5;
      var focus = clamp((center - viewport * 0.5) / (viewport * 0.82), -1.7, 1.7);
      var proximity = 1 - Math.min(1, Math.abs(focus) / 1.7);
      var targetX = clamp(focus * 0.68, -1.4, 1.4) + record.targetPointerX;
      var targetY = record.targetPointerY;
      var targetZ = 7 + proximity * 17;
      var targetLift = proximity * -2.4;

      record.pointerX = damp(record.pointerX, record.targetPointerX, 0.16);
      record.pointerY = damp(record.pointerY, record.targetPointerY, 0.16);
      record.x = damp(record.x, clamp(focus * 0.68, -1.4, 1.4) + record.pointerX, 0.13);
      record.y = damp(record.y, record.pointerY, 0.13);
      record.z = damp(record.z, targetZ, 0.13);
      record.lift = damp(record.lift, targetLift, 0.13);

      record.element.style.setProperty('--depth-card-x', record.x.toFixed(3) + 'deg');
      record.element.style.setProperty('--depth-card-y', record.y.toFixed(3) + 'deg');
      record.element.style.setProperty('--depth-card-z', record.z.toFixed(2) + 'px');
      record.element.style.setProperty('--depth-card-lift', record.lift.toFixed(2) + 'px');
    });
  }

  function updateCameraReadout() {
    root.style.setProperty('--depth-progress', currentProgress.toFixed(4));
    root.style.setProperty('--depth-floor-shift', (-currentProgress * 92).toFixed(2) + 'px');
    root.style.setProperty('--depth-floor-rotation', (-currentProgress * 7).toFixed(2) + 'deg');
    root.style.setProperty('--depth-perspective-shift', (Math.sin(currentProgress * TAU) * 80).toFixed(2) + 'px');
    root.style.setProperty('--depth-orbit-roll', (currentProgress * 22).toFixed(2) + 'deg');

    if (hudValue) {
      hudValue.textContent = String(Math.round(currentProgress * 100)).padStart(3, '0') + ' / 100';
    }
  }

  function frame(time) {
    frameId = 0;
    if (!running || doc.hidden) return;

    if (!lastFrame || time - lastFrame >= frameInterval) {
      lastFrame = time;
      var delta = lastTime ? Math.min(64, time - lastTime) : frameInterval;
      lastTime = time;

      currentProgress = damp(currentProgress, targetProgress, 1 - Math.exp(-delta * 0.006));
      pointerX = damp(pointerX, targetPointerX, 0.075);
      pointerY = damp(pointerY, targetPointerY, 0.075);

      updateCameraReadout();
      updatePanels();
      drawScene(time);
    }

    frameId = win.requestAnimationFrame(frame);
  }

  function start() {
    if (reducedMotion || running || doc.hidden) return;
    running = true;
    lastFrame = 0;
    lastTime = 0;
    frameId = win.requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    if (frameId) win.cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrame = 0;
    lastTime = 0;
  }

  function resetDepth() {
    panels.forEach(function (record) {
      record.element.style.setProperty('--depth-tilt', '0deg');
      record.element.style.setProperty('--depth-yaw', '0deg');
      record.element.style.setProperty('--depth-z', '0px');
      record.element.style.setProperty('--depth-y', '0px');
    });

    cards.forEach(function (record) {
      record.element.style.setProperty('--depth-card-x', '0deg');
      record.element.style.setProperty('--depth-card-y', '0deg');
      record.element.style.setProperty('--depth-card-z', '0px');
      record.element.style.setProperty('--depth-card-lift', '0px');
    });

    root.style.setProperty('--depth-progress', '0');
    root.style.setProperty('--depth-floor-shift', '0px');
    root.style.setProperty('--depth-floor-rotation', '0deg');
    root.style.setProperty('--depth-perspective-shift', '0px');
    root.style.setProperty('--depth-orbit-roll', '0deg');
  }

  function syncMotionPreference() {
    reducedMotion = !!(reduceQuery && reduceQuery.matches);
    if (reducedMotion) {
      stop();
      resetDepth();
      if (context) drawScene(0);
      body.classList.add('depth-world-static');
    } else {
      body.classList.remove('depth-world-static');
      measureProgress();
      start();
    }
  }

  win.addEventListener('scroll', measureProgress, { passive: true });
  win.addEventListener('resize', resizeCanvas, { passive: true });
  win.addEventListener('pageshow', function () {
    measureProgress();
    if (!reducedMotion) start();
  });

  if (finePointer && !reducedMotion) {
    win.addEventListener('pointermove', function (event) {
      targetPointerX = clamp((event.clientX / Math.max(1, viewWidth) - 0.5) * 2, -1, 1);
      targetPointerY = clamp((event.clientY / Math.max(1, viewHeight) - 0.5) * 2, -1, 1);
    }, { passive: true });

    doc.addEventListener('pointerleave', function () {
      targetPointerX = 0;
      targetPointerY = 0;
    }, { passive: true });
  }

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) {
      stop();
    } else if (!reducedMotion) {
      measureProgress();
      start();
    }
  });

  if (reduceQuery && reduceQuery.addEventListener) {
    reduceQuery.addEventListener('change', syncMotionPreference);
  } else if (reduceQuery && reduceQuery.addListener) {
    reduceQuery.addListener(syncMotionPreference);
  }

  resizeCanvas();
  measureProgress();

  if (reducedMotion) {
    drawScene(0);
    resetDepth();
    body.classList.add('depth-world-static');
  } else {
    body.classList.add('depth-world-ready');
    start();
  }
})();
