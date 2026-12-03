/*
 * BNC Agro Care — metre-authored Brassica juncea specimen.
 * Geometry is authored in metres. The presentation scene applies its own
 * 1 / 0.32 scale adapter; do not bake website scale into this module.
 */

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const gaussian = (value, center, spread) =>
  Math.exp(-Math.pow((value - center) / spread, 2) * 0.5);

function taperedTubeGeometry(THREE, curve, startRadius, endRadius, segments = 24, radialSegments = 7) {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [];
  const indices = [];
  const uvs = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const radius = endRadius + (startRadius - endRadius) * Math.pow(1 - t, .82);
    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments * Math.PI * 2;
      const normal = frames.normals[i].clone().multiplyScalar(Math.cos(v));
      const binormal = frames.binormals[i].clone().multiplyScalar(Math.sin(v));
      const point = center.clone()
        .addScaledVector(normal, radius)
        .addScaledVector(binormal, radius);
      positions.push(point.x, point.y, point.z);
      uvs.push(t, j / radialSegments);
      if (i < segments && j < radialSegments) {
        const a = i * (radialSegments + 1) + j;
        const b = a + radialSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function makeLeafGeometry(THREE, length, width, family = "lower", seed = 0, lod = "high") {
  const rows = lod === "low" ? 6 : lod === "field" ?
    (family === "lower" ? 12 : family === "middle" ? 10 : 8) :
    family === "lower" ? 46 : family === "middle" ? 36 : 28;
  const columns = lod === "low" ? 4 : lod === "field" ? 6 : 18;
  const positions = [], colors = [], uvs = [], indices = [];
  const base = new THREE.Color(family === "lower" ? 0x47723a : 0x527a3d);
  const highlight = new THREE.Color(0x8b9b50);
  const underside = new THREE.Color(0x66844a);

  const halfWidthAt = t => {
    const envelope = Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .58);
    if (family === "upper") {
      return width * .5 * envelope * (.86 + .14 * Math.sin(t * Math.PI));
    }
    const lobeCount = family === "lower" ? 4 : 2;
    const wave = .74 + .15 * Math.cos(t * Math.PI * lobeCount * 2 + .35);
    const terminalLobe = family === "lower" ? .28 * gaussian(t, .82, .12) : .12 * gaussian(t, .82, .15);
    const basalLobes = family === "lower"
      ? .09 * gaussian(t, .23, .075) + .08 * gaussian(t, .43, .085) + .06 * gaussian(t, .62, .085)
      : .05 * gaussian(t, .38, .12);
    return width * .5 * envelope * clamp(wave + terminalLobe + basalLobes, .38, 1.13);
  };

  const surfaceY = (t, side) =>
    Math.sin(t * Math.PI) * .012 + (1 - Math.abs(side)) * .0055 + side * side * .004;

  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const x = t * length;
    const halfWidth = halfWidthAt(t);
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const y = surfaceY(t, side);
      const z = side * halfWidth;
      positions.push(x, y, z);
      const edge = Math.abs(side);
      const vein = Math.max(0, 1 - edge * 7.5);
      const mottling = .035 * Math.sin(t * 49 + seed * 3.7) * Math.sin(side * 12 + seed);
      const colour = base.clone()
        .lerp(highlight, clamp(.12 + vein * .18 + (1 - t) * .08 + mottling, 0, .5))
        .lerp(underside, edge * .08);
      colors.push(colour.r, colour.g, colour.b);
      uvs.push(t, column / columns);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData.dimensions = { length, width, family };
  return geometry;
}

function makeLeafVeins(THREE, length, width, family, seed) {
  const positions = [];
  const steps = family === "lower" ? [ .19, .34, .49, .64, .76 ] : family === "middle" ? [ .28, .5, .7 ] : [ .42, .7 ];
  const halfWidthAt = t => {
    const envelope = Math.pow(Math.sin(Math.PI * Math.pow(t, .86)), .58);
    if (family === "upper") return width * .5 * envelope * .92;
    const wave = .74 + .15 * Math.cos(t * Math.PI * (family === "lower" ? 8 : 4) + .35);
    const terminal = (family === "lower" ? .28 : .12) * gaussian(t, .82, .13);
    return width * .5 * envelope * clamp(wave + terminal, .38, 1.13);
  };
  const yAt = (t, side) => Math.sin(t * Math.PI) * .012 + (1 - Math.abs(side)) * .0055 + side * side * .004;
  for (const t of steps) {
    for (const side of [-1, 1]) {
      const start = new THREE.Vector3(t * length, yAt(t, 0) + .001, 0);
      const endT = Math.min(.96, t + (family === "lower" ? .14 : .12));
      const end = new THREE.Vector3(endT * length, yAt(endT, side * .82) + .001, side * halfWidthAt(endT) * .84);
      const middle = start.clone().lerp(end, .56);
      middle.y += .0025;
      positions.push(start.x, start.y, start.z, middle.x, middle.y, middle.z);
      positions.push(middle.x, middle.y, middle.z, end.x, end.y, end.z);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function makePetalGeometry(THREE, rows = 24, columns = 12) {
  // 10 mm clawed petal: narrow basal claw, broad rounded limb and a
  // gently cupped surface. Dimensions are metres.
  const length = .010, maximumWidth = .0058, bladeStart = .27;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(0xe5c94f);
  const limb = new THREE.Color(0xf3dc72);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const u = clamp((t - bladeStart) / (1 - bladeStart), 0, 1);
    const claw = .00042 * (1 - smoothstep(.16, .34, t));
    const envelope = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, .82))), .42);
    const tip = t > .94 ? Math.sqrt(Math.max(.05, 1 - Math.pow((t - .94) / .06, 2))) : 1;
    const half = Math.max(.00013, claw + maximumWidth * .5 * envelope * tip);
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      const cup = (1 - side * side) * .00072;
      const arch = Math.sin(Math.PI * t) * .00085;
      const twist = side * Math.sin(t * Math.PI * 1.15) * .00016;
      positions.push(t * length, arch + cup + twist, side * half);
      const shade = clamp(.10 + (1 - Math.abs(side)) * .12 + Math.sin(t * Math.PI) * .05, 0, .28);
      const colour = base.clone().lerp(limb, shade);
      colors.push(colour.r, colour.g, colour.b);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData.dimensions = { length, maximumWidth, clawLength: length * bladeStart };
  return geometry;
}

function makeSepalGeometry(THREE) {
  const rows = 8, columns = 5, length = .0054, width = .00115;
  const positions = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const half = width * .5 * Math.pow(Math.sin(Math.PI * (t * .82 + .08)), .8) * (1 - .25 * t);
    for (let column = 0; column <= columns; column++) {
      const side = column / columns * 2 - 1;
      positions.push(t * length, -.0004 + Math.sin(t * Math.PI) * .0005, side * half);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mergeTransformed(THREE, entries) {
  const positions = [], colors = [], indices = [];
  const hasColors = entries.length > 0 && entries.every(entry => entry.geometry.getAttribute("color"));
  let vertexOffset = 0;
  for (const entry of entries) {
    const geometry = entry.geometry.clone();
    geometry.applyMatrix4(entry.matrix);
    const position = geometry.getAttribute("position");
    const color = geometry.getAttribute("color");
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      if (hasColors && color) colors.push(color.getX(i), color.getY(i), color.getZ(i));
    }
    if (geometry.index) {
      for (const index of geometry.index.array) indices.push(index + vertexOffset);
    } else {
      for (let i = 0; i < position.count; i++) indices.push(i + vertexOffset);
    }
    vertexOffset += position.count;
    geometry.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  if (hasColors) merged.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  merged.setIndex(indices);
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

function buildFlowerGeometrySet(THREE) {
  const petal = makePetalGeometry(THREE);
  const sepal = makeSepalGeometry(THREE);
  const up = new THREE.Vector3(0, 1, 0);
  const petalEntries = [], sepalEntries = [], filamentEntries = [], antherEntries = [];
  const nectaryEntries = [], pistilEntries = [];

  // Four cruciform petals and four sepals in two alternating pairs.
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI * .5 + Math.PI * .25;
    petalEntries.push({ geometry: petal, matrix: new THREE.Matrix4().makeRotationY(angle) });
    const sepalMatrix = new THREE.Matrix4().makeRotationY(angle + Math.PI * .25);
    sepalMatrix.multiply(new THREE.Matrix4().makeRotationZ(.18));
    sepalEntries.push({ geometry: sepal, matrix: sepalMatrix });
  }

  // Tetradynamous androecium: four longer stamens paired around the centre,
  // and two shorter lateral stamens. Each carries a distinct ovoid anther.
  const layout = [
    { x: -.00062, z: -.00048, length: .0058 },
    { x:  .00062, z: -.00048, length: .0058 },
    { x: -.00062, z:  .00048, length: .0058 },
    { x:  .00062, z:  .00048, length: .0058 },
    { x: 0, z: -.00125, length: .0041 },
    { x: 0, z:  .00125, length: .0041 }
  ];
  for (const stamen of layout) {
    const filament = new THREE.CylinderGeometry(.00017, .00023, 1, 6, 2);
    const direction = new THREE.Vector3(stamen.x * 18, 1, stamen.z * 18).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, direction);
    const filamentMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(stamen.x, stamen.length * .5, stamen.z),
      quaternion, new THREE.Vector3(1, stamen.length, 1)
    );
    filamentEntries.push({ geometry: filament, matrix: filamentMatrix });
    // Typical Brassica anthers are elongated, approximately 1.5–2 mm.
    const anther = new THREE.SphereGeometry(.0005, 12, 8);
    const antherMatrix = new THREE.Matrix4().compose(
      new THREE.Vector3(
        stamen.x + direction.x * stamen.length,
        stamen.length + .00012,
        stamen.z + direction.z * stamen.length
      ),
      quaternion, new THREE.Vector3(.9, 1.8, .75)
    );
    antherEntries.push({ geometry: anther, matrix: antherMatrix });
  }

  // Superior bicarpellate ovary, short style and two-lobed stigma.
  const ovary = new THREE.SphereGeometry(.00068, 12, 9);
  pistilEntries.push({ geometry: ovary, matrix: new THREE.Matrix4().compose(
    new THREE.Vector3(0, .00055, 0), new THREE.Quaternion(), new THREE.Vector3(.88, 1.22, .88)
  ) });
  const style = new THREE.CylinderGeometry(.00016, .00025, .00365, 7, 2);
  pistilEntries.push({ geometry: style, matrix: new THREE.Matrix4().makeTranslation(0, .00215, 0) });
  const stigma = new THREE.SphereGeometry(.00029, 9, 7);
  for (const side of [-1, 1]) {
    pistilEntries.push({ geometry: stigma, matrix: new THREE.Matrix4().compose(
      new THREE.Vector3(side * .00022, .00403, 0),
      new THREE.Quaternion().setFromAxisAngle(up, side * .18),
      new THREE.Vector3(1.05, .72, .82)
    ) });
  }

  // Four basal nectaries: a larger functional lateral pair and two smaller
  // less-developed glands at the remaining stamen bases.
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI * .5;
    const radius = index % 2 === 0 ? .00117 : .00092;
    const geometry = new THREE.SphereGeometry(1, 8, 6);
    const scale = index % 2 === 0 ? .00038 : .00026;
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(Math.cos(angle) * radius, .00018, Math.sin(angle) * radius),
      new THREE.Quaternion(),
      new THREE.Vector3(scale * .82, scale * .62, scale)
    );
    nectaryEntries.push({ geometry, matrix });
  }

  const result = {
    petals: mergeTransformed(THREE, petalEntries),
    sepals: mergeTransformed(THREE, sepalEntries),
    filaments: mergeTransformed(THREE, filamentEntries),
    anthers: mergeTransformed(THREE, antherEntries),
    gynoecium: mergeTransformed(THREE, pistilEntries),
    nectaries: mergeTransformed(THREE, nectaryEntries)
  };
  for (const entry of [...filamentEntries, ...antherEntries, ...petalEntries, ...sepalEntries,
    ...pistilEntries, ...nectaryEntries]) entry.geometry.dispose();
  petal.dispose();
  sepal.dispose();
  return result;
}

function makeSiliqueGeometry(THREE) {
  const bodyLength = .034, beakLength = .0085, totalLength = bodyLength + beakLength;
  const rings = 36, radial = 14, positions = [], colors = [], indices = [], uvs = [];
  const bodyBase = new THREE.Color(0x718b4d);
  const ridgeLight = new THREE.Color(0xa6b16a);
  const waxBloom = new THREE.Color(0xc1bf7d);
  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings, y = t * totalLength;
    let radius;
    if (y <= bodyLength) {
      const bodyT = y / bodyLength;
      const seedLobes = .975 + .024 * Math.cos(bodyT * Math.PI * 10);
      radius = .00018 + .00178 * Math.pow(Math.sin(Math.PI * bodyT), .48) * seedLobes;
    } else {
      const beakT = (y - bodyLength) / beakLength;
      radius = .00105 * (1 - smoothstep(0, 1, beakT)) + .00008;
    }
    for (let side = 0; side <= radial; side++) {
      const angle = side / radial * Math.PI * 2;
      const longitudinalRidge = Math.pow(Math.max(0, Math.cos(angle * 2)), 12);
      const fineRidge = .012 * Math.cos(angle * 6);
      const ridge = 1 + .045 * Math.cos(angle * 2) + fineRidge;
      positions.push(Math.cos(angle) * radius * ridge, y, Math.sin(angle) * radius * .78 * ridge);
      uvs.push(side / radial, t);
      const colour = bodyBase.clone()
        .lerp(ridgeLight, longitudinalRidge * .22)
        .lerp(waxBloom, .035 + .025 * Math.sin(t * 41 + angle * 3));
      colors.push(colour.r, colour.g, colour.b);
      if (ring < rings && side < radial) {
        const a = ring * (radial + 1) + side, b = a + radial + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.userData.dimensions = { bodyLength, beakLength, totalLength, bodyWidth: .004 };
  return geometry;
}

function addInstanced(THREE, parent, geometry, material, transforms, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  const dummy = new THREE.Object3D();
  for (let index = 0; index < transforms.length; index++) {
    const transform = transforms[index];
    dummy.position.copy(transform.position);
    dummy.quaternion.copy(transform.quaternion);
    dummy.scale.copy(transform.scale || new THREE.Vector3(1, 1, 1));
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    if (transform.color && mesh.setColorAt) mesh.setColorAt(index, transform.color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (typeof mesh.computeBoundingBox === "function") mesh.computeBoundingBox();
  parent.add(mesh);
  return mesh;
}

function createRaceme(THREE, random, options) {
  const {
    name, length, podCount, flowerCount, budCount,
    stemMaterial, petalMaterial, sepalMaterial, filamentMaterial, reproductiveMaterial,
    gynoeciumMaterial, nectaryMaterial, budMaterial,
    podGeometry, podMaterial, pedicelGeometry, pedicelMaterial
  } = options;
  const group = new THREE.Group();
  group.name = name;
  group.userData.baseZ = 0;
  group.userData.phase = random() * Math.PI * 2;
  group.userData.windWeight = .45 + random() * .2;

  const axisCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.003, length * .32, 0),
    new THREE.Vector3(-.002, length * .68, .002),
    new THREE.Vector3(0, length, 0)
  ]);
  group.add(new THREE.Mesh(taperedTubeGeometry(THREE, axisCurve, .0022, .00075, 24, 6), stemMaterial));

  const up = new THREE.Vector3(0, 1, 0);
  const podTransforms = [], pedicelTransforms = [];
  for (let index = 0; index < podCount; index++) {
    const t = .10 + (index / Math.max(1, podCount - 1)) * .50 + (random() - .5) * .025;
    const y = clamp(t * length, .018, length * .68);
    const angle = index * 2.399 + random() * .28;
    const radial = .004 + random() * .006;
    const base = new THREE.Vector3(Math.cos(angle) * radial, y, Math.sin(angle) * radial);
    const direction = new THREE.Vector3(Math.cos(angle) * (.72 + random() * .2),
      .35 + random() * .35, Math.sin(angle) * (.72 + random() * .2)).normalize();
    const pedicelLength = .006 + random() * .004;
    const podPosition = base.clone().addScaledVector(direction, pedicelLength * .5);
    const podQuaternion = new THREE.Quaternion().setFromUnitVectors(up, direction);
    podTransforms.push({ position: podPosition, quaternion: podQuaternion, scale: new THREE.Vector3(1, 1, 1) });
    const attachment = base.clone().addScaledVector(direction, pedicelLength);
    const pedicelDirection = attachment.clone().sub(new THREE.Vector3(0, y, 0));
    const lengthOfPedicel = pedicelDirection.length();
    pedicelTransforms.push({
      position: new THREE.Vector3(0, y, 0).add(attachment).multiplyScalar(.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(up, pedicelDirection.normalize()),
      scale: new THREE.Vector3(1, lengthOfPedicel, 1)
    });
  }
  if (podTransforms.length) {
    addInstanced(THREE, group, podGeometry, podMaterial, podTransforms, name + " / Siliques");
    addInstanced(THREE, group, pedicelGeometry, pedicelMaterial, pedicelTransforms, name + " / Fruit Pedicels");
  }

  const flowerSet = options.flowerSet;
  const flowerTransforms = [];
  const flowerPedicelTransforms = [];
  for (let index = 0; index < flowerCount; index++) {
    // Raceme flowers progress upward; spacing and orientation remain irregular,
    // while each flower is supported by a real slender pedicel.
    const t = .57 + index / Math.max(1, flowerCount - 1) * .31 + (random() - .5) * .018;
    const angle = index * 2.399 + random() * .42;
    const radial = .006 + random() * .007;
    const position = new THREE.Vector3(Math.cos(angle) * radial, t * length, Math.sin(angle) * radial);
    const attachment = new THREE.Vector3(0, position.y - .002, 0);
    const pedicelVector = position.clone().sub(attachment);
    const pedicelLength = pedicelVector.length();
    flowerPedicelTransforms.push({
      position: attachment.clone().add(position).multiplyScalar(.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(up, pedicelVector.normalize()),
      scale: new THREE.Vector3(1, pedicelLength, 1)
    });
    const face = new THREE.Vector3(Math.cos(angle) * (.65 + random() * .22), .68 + random() * .22,
      Math.sin(angle) * (.65 + random() * .22)).normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, face);
    quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(up, random() * Math.PI * 2));
    const size = .78 + random() * .34;
    const warmVariation = random() * .12;
    const flowerColor = new THREE.Color(0xf4d34c).lerp(new THREE.Color(0xffe58a), warmVariation);
    flowerTransforms.push({
      position, quaternion, color: flowerColor,
      scale: new THREE.Vector3(size, size, size)
    });
  }
  if (flowerTransforms.length) {
    addInstanced(THREE, group, pedicelGeometry, pedicelMaterial, flowerPedicelTransforms, name + " / Flower Pedicels");
    addInstanced(THREE, group, flowerSet.petals, petalMaterial, flowerTransforms, name + " / Four Petals");
    addInstanced(THREE, group, flowerSet.sepals, sepalMaterial, flowerTransforms, name + " / Four Sepals");
    addInstanced(THREE, group, flowerSet.filaments, filamentMaterial || reproductiveMaterial, flowerTransforms, name + " / Six Pale Filaments");
    addInstanced(THREE, group, flowerSet.anthers, reproductiveMaterial, flowerTransforms, name + " / Six Yellow Anthers");
    addInstanced(THREE, group, flowerSet.gynoecium, gynoeciumMaterial || reproductiveMaterial, flowerTransforms, name + " / Superior Ovary and Bifid Stigma");
    addInstanced(THREE, group, flowerSet.nectaries, nectaryMaterial || budMaterial, flowerTransforms, name + " / Four Basal Nectaries");
  }

  if (budCount > 0) {
    const budGeometry = options.budGeometry;
    const transforms = [];
    for (let index = 0; index < budCount; index++) {
      const t = .88 + index / Math.max(1, budCount - 1) * .105 + (random() - .5) * .012;
      const angle = index * 2.399 + random();
      const position = new THREE.Vector3(Math.cos(angle) * (.003 + random() * .005), t * length,
        Math.sin(angle) * (.003 + random() * .005));
      const quaternion = new THREE.Quaternion().setFromAxisAngle(up, angle);
      const size = .8 + random() * .35;
      transforms.push({ position, quaternion, scale: new THREE.Vector3(size, 1.25 * size, size) });
    }
    addInstanced(THREE, group, budGeometry, budMaterial, transforms, name + " / Green Buds");
  }
  return group;
}

function createRootSystem(THREE, random, materials) {
  const roots = new THREE.Group();
  roots.name = "BNC / Optional Mustard Taproot and Lateral Roots";
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -.008, 0),
    new THREE.Vector3(-.004, -.18, .006),
    new THREE.Vector3(.009, -.42, -.006),
    new THREE.Vector3(.018, -.67, .012)
  ]);
  roots.add(new THREE.Mesh(taperedTubeGeometry(THREE, trunkCurve, .0042, .00065, 46, 7), materials.root));
  for (let index = 0; index < 18; index++) {
    const depth = .10 + (index % 6) * .085;
    const angle = index * 2.399;
    const reach = .10 + random() * .20;
    const start = new THREE.Vector3(0, -depth, 0);
    const end = new THREE.Vector3(Math.cos(angle) * reach, -depth - .035 - random() * .075,
      Math.sin(angle) * reach);
    const curve = new THREE.CatmullRomCurve3([
      start,
      start.clone().lerp(end, .48).add(new THREE.Vector3(0, -.015, 0)),
      end
    ]);
    roots.add(new THREE.Mesh(taperedTubeGeometry(THREE, curve, .0017, .00022, 14, 5), materials.root));
  }
  roots.visible = false;
  return roots;
}

function makeSiliqueValveGeometry(THREE, side) {
  const rows = 42, columns = 20;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(0x78934c);
  const ridge = new THREE.Color(0xa6ae62);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const taper = Math.pow(Math.max(.025, Math.sin(Math.PI * t)), .44);
    const radiusX = .00118 * taper;
    const radiusZ = .00142 * taper;
    const y = t * .034;
    for (let column = 0; column <= columns; column++) {
      const angle = -Math.PI * .5 + column / columns * Math.PI;
      const x = side * (.00076 + radiusX * Math.cos(angle));
      const z = radiusZ * Math.sin(angle);
      positions.push(x, y, z);
      const vein = Math.pow(Math.max(0, Math.cos(angle * 2)), 12);
      const colour = base.clone().lerp(ridge, vein * .22 + .025 * Math.sin(t * 17 + column * .6));
      colors.push(colour.r, colour.g, colour.b);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

function makeMustardSeedGeometry(THREE) {
  const geometry = new THREE.SphereGeometry(1, 16, 12);
  const position = geometry.getAttribute("position");
  const colors = [];
  const dark = new THREE.Color(0x68462f);
  const light = new THREE.Color(0xa27a4e);
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index), y = position.getY(index), z = position.getZ(index);
    const longitude = Math.atan2(z, x);
    const latitude = Math.asin(clamp(y, -1, 1));
    const reticulation = Math.sin(longitude * 13 + Math.sin(latitude * 9) * 2.2) *
      Math.sin(latitude * 17 + longitude * 3);
    const colour = dark.clone().lerp(light, .28 + .15 * reticulation);
    colors.push(colour.r, colour.g, colour.b);
    const relief = 1 + .018 * reticulation;
    position.setXYZ(index, x * relief, y * (1 + .012 * Math.cos(longitude * 7)), z * relief);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createMustardSiliqueCutaway(THREE) {
  const cutaway = new THREE.Group();
  cutaway.name = "BNC / Mustard Silique Anatomy Cutaway";
  const bodyLength = .034;
  const valveMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: .72,
    clearcoat: .12, clearcoatRoughness: .55, side: THREE.DoubleSide
  });
  const septumMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8cfa8, roughness: .95, side: THREE.DoubleSide
  });
  const replumMaterial = new THREE.MeshStandardMaterial({ color: 0xb2a47b, roughness: .9 });
  const funiculusMaterial = new THREE.MeshStandardMaterial({ color: 0xc2af7c, roughness: .94 });
  const seedMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .88 });

  // Two valves are parted slightly to reveal the two seed chambers.
  for (const side of [-1, 1]) {
    const valve = new THREE.Mesh(makeSiliqueValveGeometry(THREE, side), valveMaterial);
    valve.name = side < 0 ? "BNC / Left Silique Valve" : "BNC / Right Silique Valve";
    valve.position.x = side * .00055;
    valve.rotation.z = -side * .035;
    valve.castShadow = true;
    cutaway.add(valve);
  }

  // The false septum forms the partition; the two marginal rails represent
  // the persistent replum frame to which the seeds are attached.
  const septum = new THREE.Mesh(new THREE.PlaneGeometry(.00215, bodyLength, 1, 28), septumMaterial);
  septum.name = "BNC / False Septum Between Two Locules";
  septum.rotation.y = Math.PI * .5;
  septum.position.y = bodyLength * .5;
  cutaway.add(septum);

  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, .0015, side * .00112),
      new THREE.Vector3(0, .011, side * .00112),
      new THREE.Vector3(0, .023, side * .00112),
      new THREE.Vector3(0, .034, side * .00112)
    ]);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .00022, 6, false), replumMaterial);
    rail.name = "BNC / Persistent Replum Margin";
    cutaway.add(rail);
  }

  // Seven seeds per locule preserve the two rows in the 34 mm silique body.
  const seedGeometry = makeMustardSeedGeometry(THREE);
  const seedCount = 14;
  const seeds = new THREE.InstancedMesh(seedGeometry, seedMaterial, seedCount);
  seeds.name = "BNC / Fourteen Mustard Seeds in Two Locules";
  const dummy = new THREE.Object3D();
  let seedIndex = 0;
  for (const side of [-1, 1]) {
    for (let index = 0; index < 7; index++) {
      const y = .0032 + index * .00458;
      dummy.position.set(side * .00078, y, index % 2 ? .00008 : -.00008);
      dummy.quaternion.setFromEuler(new THREE.Euler(.12 * (index % 3), .18 * side, .08 * (index % 2)));
      dummy.scale.set(.00058, .00069, .00052);
      dummy.updateMatrix();
      seeds.setMatrixAt(seedIndex++, dummy.matrix);
    }
  }
  seeds.instanceMatrix.needsUpdate = true;
  seeds.computeBoundingSphere();
  cutaway.add(seeds);

  // Fine funiculi connect each seed back toward the placental/replum axis.
  const funiculusGeometry = new THREE.CylinderGeometry(.000055, .000075, 1, 4, 1);
  const funiculi = new THREE.InstancedMesh(funiculusGeometry, funiculusMaterial, seedCount);
  funiculi.name = "BNC / Seed Funiculi";
  for (let index = 0; index < seedCount; index++) {
    const side = index < 7 ? -1 : 1;
    const local = index % 7;
    const y = .0032 + local * .00458;
    const start = new THREE.Vector3(0, y, 0);
    const end = new THREE.Vector3(side * .00078, y, local % 2 ? .00008 : -.00008);
    const direction = end.clone().sub(start);
    const length = direction.length();
    dummy.position.copy(start).add(end).multiplyScalar(.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    dummy.scale.set(1, length, 1);
    dummy.updateMatrix();
    funiculi.setMatrixAt(index, dummy.matrix);
  }
  funiculi.instanceMatrix.needsUpdate = true;
  cutaway.add(funiculi);

  const beakMaterial = new THREE.MeshStandardMaterial({ color: 0x829950, roughness: .86 });
  const beak = new THREE.Mesh(new THREE.CylinderGeometry(.00008, .00072, .0085, 9, 4), beakMaterial);
  beak.name = "BNC / Persistent Silique Beak";
  beak.position.y = bodyLength + .00425;
  cutaway.add(beak);

  cutaway.userData.dimensions = {
    bodyLength, beakLength: .0085, totalLength: .0425,
    seedCount, seedsPerLocule: 7, locules: 2, valves: 2,
    falseSeptum: true, replumRails: 2, funiculi: seedCount
  };
  cutaway.userData.cutaway = "Two valves parted to expose two locules, a false septum, the persistent replum margins, funiculi and paired seed rows.";
  return cutaway;
}

export function createMustardFlowerAnatomy(THREE) {
  const set = buildFlowerGeometrySet(THREE);
  const group = new THREE.Group();
  group.name = "BNC / Brassica juncea Flower Anatomy";
  const parts = [
    ["Four Clawed Petals", set.petals,
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: .54, clearcoat: .12, clearcoatRoughness: .48, side: THREE.DoubleSide })],
    ["Four Sepals in Two Whorls", set.sepals,
      new THREE.MeshStandardMaterial({ color: 0x82954b, roughness: .9, side: THREE.DoubleSide })],
    ["Six Pale Filaments", set.filaments,
      new THREE.MeshStandardMaterial({ color: 0xb7aa70, roughness: .78 })],
    ["Six Yellow Anthers", set.anthers,
      new THREE.MeshStandardMaterial({ color: 0xe1bd4b, roughness: .68 })],
    ["Superior Ovary and Bifid Stigma", set.gynoecium,
      new THREE.MeshStandardMaterial({ color: 0x78964e, roughness: .78 })],
    ["Four Basal Nectaries", set.nectaries,
      new THREE.MeshPhysicalMaterial({ color: 0x94a84f, roughness: .62, clearcoat: .14 })]
  ];
  for (const [name, geometry, material] of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "BNC / " + name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const receptacle = new THREE.Mesh(
    new THREE.SphereGeometry(.00105, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x7f914a, roughness: .9 })
  );
  receptacle.scale.set(.9, .52, .9);
  receptacle.position.y = -.00025;
  group.add(receptacle);
  const pedicelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -.0004, 0),
    new THREE.Vector3(0, -.0024, 0),
    new THREE.Vector3(.0002, -.005, 0)
  ]);
  group.add(new THREE.Mesh(
    taperedTubeGeometry(THREE, pedicelCurve, .00072, .00046, 14, 6),
    new THREE.MeshStandardMaterial({ color: 0x738b4b, roughness: .92 })
  ));
  group.userData.dimensions = {
    petalCount: 4, petalLength: .010, petalMaximumWidth: .0058,
    sepalCount: 4, stamenCount: 6, longStamens: 4, shortStamens: 2,
    nectaryCount: 4, gynoeciumCarpels: 2, ovaryPosition: "superior",
    filamentLength: [.0041, .0058], antherLength: .0018,
    flowerDiameterApprox: .018
  };
  return group;
}

function makeFourPetalFieldGeometry(THREE, rows, columns) {
  const petal = makePetalGeometry(THREE, rows, columns);
  const entries = [];
  for (let index = 0; index < 4; index++) {
    const matrix = new THREE.Matrix4().makeRotationY(index * Math.PI * .5 + Math.PI * .25);
    entries.push({ geometry: petal, matrix });
  }
  const merged = mergeTransformed(THREE, entries);
  petal.dispose();
  return merged;
}

export function createMustardFieldAssets(THREE) {
  const baseWidth = .52;
  const leafFamilies = {};
  for (const family of ["lower", "middle", "upper"]) {
    leafFamilies[family] = {
      high: makeLeafGeometry(THREE, 1, baseWidth, family, family.length, "field"),
      low: makeLeafGeometry(THREE, 1, baseWidth, family, family.length, "low"),
      baseWidth,
      // Per-leaf blade ranges in metres. These are field modelling envelopes,
      // not cultivar-specific measurements for every leaf position.
      length: family === "lower" ? [.21, .245] : family === "middle" ? [.15, .185] : [.095, .10],
      width: family === "lower" ? [.105, .126] : family === "middle" ? [.067, .082] : [.040, .050]
    };
  }
  const petioleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.024, .002, 0),
    new THREE.Vector3(.058, -.004, 0)
  ]);
  return {
    leafFamilies,
    flowers: {
      high: makeFourPetalFieldGeometry(THREE, 6, 4),
      low: makeFourPetalFieldGeometry(THREE, 3, 2)
    },
    petiole: taperedTubeGeometry(THREE, petioleCurve, .0022, .00085, 10, 5),
    primaryBranch: new THREE.CylinderGeometry(.0018, .004, 1, 7, 2),
    secondaryBranch: new THREE.CylinderGeometry(.0011, .0026, 1, 6, 1),
    racemeAxis: new THREE.CylinderGeometry(.00065, .0012, 1, 5, 1),
    flowerPedicel: new THREE.CylinderGeometry(.00035, .0006, 1, 5, 1),
    stemNode: new THREE.SphereGeometry(.0025, 7, 5),
    branchNode: new THREE.SphereGeometry(.0035, 7, 5),
    silique: makeSiliqueGeometry(THREE),
    center: new THREE.SphereGeometry(.00105, 7, 5),
    bud: new THREE.SphereGeometry(.0026, 8, 6),
    worldUnitsPerMetre: 3.125
  };
}

export function createMustardSpecimen(THREE, random = Math.random, options = {}) {
  const profileName = options.profile || "bari-sarisha-11";
  const profile = profileName === "bari-sarisha-11-sylhet"
    ? { height: .8113, primaryBranches: 3, leaves: 12, pods: 27 }
    : { height: 1.25, primaryBranches: 4, leaves: 14, pods: 90 };
  const group = new THREE.Group();
  group.name = "BNC / 1:1 Brassica juncea — BARI Sarisha-11";
  group.userData.units = "metres";
  group.userData.profile = profileName;
  group.userData.leaves = [];
  group.userData.branches = [];
  group.userData.flowerClusters = [];

  const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x69864b, roughness: .91, metalness: 0 });
  const branchMaterial = new THREE.MeshStandardMaterial({ color: 0x718c4c, roughness: .93 });
  const petioleMaterial = new THREE.MeshStandardMaterial({ color: 0x78914e, roughness: .87 });
  const nodeMaterial = new THREE.MeshStandardMaterial({ color: 0x81914e, roughness: .9 });
  const leafMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .83, metalness: 0, side: THREE.DoubleSide });
  const veinMaterial = new THREE.LineBasicMaterial({ color: 0x385c35, transparent: true, opacity: .7 });
  const petalMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: .58, sheen: .12,
    sheenColor: new THREE.Color(0xe2c45a), side: THREE.DoubleSide
  });
  const sepalMaterial = new THREE.MeshStandardMaterial({ color: 0x758b45, roughness: .91, side: THREE.DoubleSide });
  const filamentMaterial = new THREE.MeshStandardMaterial({ color: 0xb7aa70, roughness: .78 });
  const reproductiveMaterial = new THREE.MeshStandardMaterial({ color: 0xe4bd45, roughness: .68 });
  const gynoeciumMaterial = new THREE.MeshStandardMaterial({ color: 0x78964e, roughness: .78 });
  const nectaryMaterial = new THREE.MeshPhysicalMaterial({ color: 0x94a84f, roughness: .62, clearcoat: .14 });
  const budMaterial = new THREE.MeshStandardMaterial({ color: 0x829950, roughness: .9 });
  const podMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, vertexColors: true, roughness: .68, clearcoat: .14, clearcoatRoughness: .52
  });
  const pedicelMaterial = new THREE.MeshStandardMaterial({ color: 0x748c4c, roughness: .92 });
  const materials = {
    root: new THREE.MeshStandardMaterial({ color: 0x88724e, roughness: 1 })
  };

  const stemTop = profile.height - .29;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(.003, stemTop * .22, -.003),
    new THREE.Vector3(-.006, stemTop * .48, .004),
    new THREE.Vector3(.012, stemTop * .74, .002),
    new THREE.Vector3(.016, stemTop, -.006)
  ]);
  const stem = new THREE.Mesh(taperedTubeGeometry(THREE, stemCurve, .0048, .00145, 70, 10), stemMaterial);
  stem.name = "BNC / Main Tapered Mustard Stem";
  stem.castShadow = true;
  stem.receiveShadow = true;
  group.add(stem);

  const nodeCount = 9;
  for (let index = 0; index < nodeCount; index++) {
    const t = .10 + index / (nodeCount - 1) * .78;
    const point = stemCurve.getPointAt(t);
    const node = new THREE.Mesh(new THREE.SphereGeometry(.0062 * (1 - t * .25), 8, 6), nodeMaterial);
    node.position.copy(point);
    node.scale.set(1, .78, 1);
    node.name = "BNC / Stem Node " + (index + 1);
    group.add(node);
  }

  const leafNodes = [];
  for (let index = 0; index < profile.leaves; index++) {
    const t = index / Math.max(1, profile.leaves - 1);
    const y = .085 + t * stemTop * .79;
    const point = stemCurve.getPointAt(clamp(y / stemTop, 0, 1));
    const family = t < .43 ? "lower" : t < .78 ? "middle" : "upper";
    const bladeLength = family === "lower" ? .245 - t * .035 :
      family === "middle" ? .185 - t * .035 : .095;
    const bladeWidth = family === "lower" ? .126 - t * .018 :
      family === "middle" ? .078 - t * .012 : .046;
    const angle = index * 2.399 + (index % 2 ? .12 : -.08);
    const pivot = new THREE.Group();
    pivot.position.copy(point);
    pivot.rotation.y = angle;
    pivot.rotation.z = family === "lower" ? -.34 - (index % 3) * .055 :
      family === "middle" ? -.2 : -.08;
    pivot.userData.baseZ = pivot.rotation.z;
    pivot.userData.baseY = pivot.rotation.y;
    pivot.userData.phase = random() * Math.PI * 2;
    pivot.userData.windWeight = .7 + random() * .42;
    pivot.name = "BNC / " + family + " Mustard Leaf " + (index + 1);

    const petioleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(.024, .002, 0),
      new THREE.Vector3(.058, -.004, 0)
    ]);
    pivot.add(new THREE.Mesh(taperedTubeGeometry(THREE, petioleCurve, .0025, .00105, 12, 5), petioleMaterial));

    const blade = new THREE.Mesh(makeLeafGeometry(THREE, bladeLength, bladeWidth, family, index), leafMaterial);
    blade.position.x = .056;
    blade.castShadow = true;
    blade.receiveShadow = true;
    blade.name = "BNC / " + family + " Leaf Lamina";
    pivot.add(blade);

    const midribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(.056, .0015, 0),
      new THREE.Vector3(.056 + bladeLength * .32, .012, 0),
      new THREE.Vector3(.056 + bladeLength * .68, .009, 0),
      new THREE.Vector3(.056 + bladeLength, .001, 0)
    ]);
    const midrib = new THREE.Mesh(taperedTubeGeometry(THREE, midribCurve, .0016, .00055, 24, 5), petioleMaterial);
    pivot.add(midrib);
    const veinGeometry = makeLeafVeins(THREE, bladeLength, bladeWidth, family, index);
    veinGeometry.translate(.056, 0, 0);
    veinGeometry.computeBoundingSphere();
    pivot.add(new THREE.LineSegments(veinGeometry, veinMaterial));

    group.add(pivot);
    group.userData.leaves.push(pivot);
    leafNodes.push(pivot);
  }

  const podGeometry = makeSiliqueGeometry(THREE);
  const pedicelGeometry = new THREE.CylinderGeometry(.00065, .001, 1, 5, 1);
  const flowerSet = buildFlowerGeometrySet(THREE);
  const budGeometry = new THREE.SphereGeometry(.00215, 12, 8);
  const terminalPods = profileName === "bari-sarisha-11-sylhet" ? 9 : 22;
  const secondaryBranchesPerPrimary = 2;
  const lateralRacemeCount = profile.primaryBranches * (secondaryBranchesPerPrimary + 1);
  const lateralPodTotal = Math.max(0, profile.pods - terminalPods);
  const podsPerLateralRaceme = Math.floor(lateralPodTotal / lateralRacemeCount);
  const extraLateralPods = lateralPodTotal % lateralRacemeCount;
  let lateralRacemeIndex = 0;
  const nextLateralPodCount = () => {
    const count = podsPerLateralRaceme + (lateralRacemeIndex < extraLateralPods ? 1 : 0);
    lateralRacemeIndex++;
    return count;
  };

  const branchBaseY = profile.height * .47;
  for (let index = 0; index < profile.primaryBranches; index++) {
    const t = index / Math.max(1, profile.primaryBranches - 1);
    const y = branchBaseY + t * profile.height * .15;
    const angle = index * (Math.PI * 2 / profile.primaryBranches) + .5;
    const branchPivot = new THREE.Group();
    branchPivot.position.copy(stemCurve.getPointAt(clamp(y / stemTop, 0, 1)));
    branchPivot.rotation.y = angle;
    branchPivot.rotation.z = -.18 - random() * .08;
    branchPivot.userData.baseZ = branchPivot.rotation.z;
    branchPivot.userData.phase = random() * Math.PI * 2;
    branchPivot.userData.windWeight = .62 + random() * .3;
    branchPivot.name = "BNC / Primary Flowering Branch " + (index + 1);

    const branchLength = .145 + random() * .045;
    const branchRise = .09 + random() * .035;
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(branchLength * .28, branchRise * .18, 0),
      new THREE.Vector3(branchLength * .66, branchRise * .62, .003),
      new THREE.Vector3(branchLength, branchRise, 0)
    ]);
    branchPivot.add(new THREE.Mesh(taperedTubeGeometry(THREE, branchCurve, .0028, .0009, 22, 6), branchMaterial));

    const branchJunction = new THREE.Mesh(new THREE.SphereGeometry(.0048, 8, 6), nodeMaterial);
    branchJunction.position.set(0, 0, 0);
    branchJunction.scale.set(1, 1.2, 1);
    branchPivot.add(branchJunction);

    const racemeOrigin = branchCurve.getPointAt(.76);
    const raceme = createRaceme(THREE, random, {
      name: "BNC / Primary Lateral Mustard Raceme " + (index + 1),
      length: .17 + random() * .025,
      podCount: nextLateralPodCount(),
      flowerCount: profileName === "bari-sarisha-11-sylhet" ? 7 : 14,
      budCount: 7,
      stemMaterial: branchMaterial,
      petalMaterial, sepalMaterial, filamentMaterial, reproductiveMaterial, gynoeciumMaterial, nectaryMaterial, budMaterial,
      podGeometry, podMaterial, pedicelGeometry, pedicelMaterial, budGeometry, flowerSet
    });
    raceme.position.copy(racemeOrigin);
    branchPivot.add(raceme);

    for (let secondary = 0; secondary < secondaryBranchesPerPrimary; secondary++) {
      const secondaryPivot = new THREE.Group();
      const attachmentT = secondary === 0 ? .46 : .76;
      secondaryPivot.position.copy(branchCurve.getPointAt(attachmentT));
      secondaryPivot.rotation.y = secondary === 0 ? -.82 : .82;
      secondaryPivot.rotation.z = -.12 - random() * .08;
      secondaryPivot.userData.baseZ = secondaryPivot.rotation.z;
      secondaryPivot.userData.phase = random() * Math.PI * 2;
      secondaryPivot.userData.windWeight = .72 + random() * .24;
      secondaryPivot.name = "BNC / Secondary Flowering Branch " + (index + 1) + "." + (secondary + 1);

      const secondaryLength = .075 + random() * .045;
      const secondaryRise = .035 + random() * .035;
      const secondaryCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(secondaryLength * .32, secondaryRise * .18, .002),
        new THREE.Vector3(secondaryLength * .68, secondaryRise * .62, -.002),
        new THREE.Vector3(secondaryLength, secondaryRise, 0)
      ]);
      secondaryPivot.add(new THREE.Mesh(
        taperedTubeGeometry(THREE, secondaryCurve, .0019, .00062, 16, 5),
        branchMaterial
      ));
      const secondaryJunction = new THREE.Mesh(new THREE.SphereGeometry(.0034, 7, 5), nodeMaterial);
      secondaryPivot.add(secondaryJunction);

      const secondaryRaceme = createRaceme(THREE, random, {
        name: "BNC / Secondary Mustard Raceme " + (index + 1) + "." + (secondary + 1),
        length: .115 + random() * .025,
        podCount: nextLateralPodCount(),
        flowerCount: profileName === "bari-sarisha-11-sylhet" ? 4 : 8,
        budCount: 4,
        stemMaterial: branchMaterial,
        petalMaterial, sepalMaterial, filamentMaterial, reproductiveMaterial, gynoeciumMaterial, nectaryMaterial, budMaterial,
        podGeometry, podMaterial, pedicelGeometry, pedicelMaterial, budGeometry, flowerSet
      });
      secondaryRaceme.position.copy(secondaryCurve.getPointAt(.74));
      secondaryPivot.add(secondaryRaceme);
      branchPivot.add(secondaryPivot);
      group.userData.branches.push(secondaryPivot);
      group.userData.flowerClusters.push(secondaryRaceme);
    }

    group.add(branchPivot);
    group.userData.branches.push(branchPivot);
    group.userData.flowerClusters.push(raceme);
  }

  const terminal = createRaceme(THREE, random, {
    name: "BNC / Terminal Mustard Raceme",
    length: .29,
    podCount: terminalPods,
    flowerCount: profileName === "bari-sarisha-11-sylhet" ? 12 : 24,
    budCount: 12,
    stemMaterial: branchMaterial,
    petalMaterial, sepalMaterial, filamentMaterial, reproductiveMaterial, gynoeciumMaterial, nectaryMaterial, budMaterial,
    podGeometry, podMaterial, pedicelGeometry, pedicelMaterial, budGeometry, flowerSet
  });
  terminal.position.copy(stemCurve.getPointAt(1));
  group.add(terminal);
  group.userData.flowerClusters.push(terminal);

  const rootSystem = createRootSystem(THREE, random, materials);
  rootSystem.visible = !!options.showRoots;
  group.add(rootSystem);

  group.userData.organs = {
    mainStem: 1,
    primaryBranches: profile.primaryBranches,
    secondaryBranches: profile.primaryBranches * secondaryBranchesPerPrimary,
    leaves: profile.leaves,
    siliques: terminalPods + lateralPodTotal,
    openFlowers: (profileName === "bari-sarisha-11-sylhet" ? 12 : 24) +
      profile.primaryBranches * (profileName === "bari-sarisha-11-sylhet" ? 7 : 14) +
      profile.primaryBranches * secondaryBranchesPerPrimary * (profileName === "bari-sarisha-11-sylhet" ? 4 : 8),
    racemes: 1 + profile.primaryBranches * (secondaryBranchesPerPrimary + 1),
    roots: 1,
    leafFamilies: ["lower", "middle", "upper"],
    petalCountPerFlower: 4,
    sepalCountPerFlower: 4,
    stamenCountPerFlower: 6
  };
  group.userData.dimensions = {
    units: "metres",
    nominalHeight: profile.height,
    stemHeight: stemTop,
    leafBladeLower: [ .21, .245 ],
    leafBladeUpper: [ .095, .10 ],
    flowerPetalLength: .010,
    flowerPetalWidth: .0058,
    siliqueBodyLength: .034,
    siliqueTotalLength: .0425,
    siliqueWidth: .004,
    rootDepth: .67,
    worldScaleAdapter: 3.125
  };
  group.userData.createSiliqueCutaway = () => createMustardSiliqueCutaway(THREE);
  group.userData.validation = {
    metreAuthored: true,
    identity: "Brassica juncea",
    cultivar: "BARI Sarisha-11",
    profile: profileName,
    nominalHeight: profile.height,
    organCounts: { ...group.userData.organs }
  };
  group.userData.leafNodes = leafNodes;
  group.userData.rootSystem = rootSystem;
  return group;
}
