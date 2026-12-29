import * as T from 'three';
import { createFlame } from './flame.js';

const v = (x, y, z) => new T.Vector3(x, y, z);
const { sin, cos, PI } = Math;
const { clamp, lerp, smoothstep } = T.MathUtils;
const up = v(0, 1, 0), front = v(0, 0, 1);
const gold = 0xffb948, light = 0xffe28d, ink = 0x32154f, violet = 0x8056ce;

// Model in millimetres. Each profile is [x, y, z, half-width, depth, colour].
// Batch the swept shapes by finish so the filigree adds very few draw calls.
function workshop(parent, flexible = false) {
  const finishes = {
    enamel: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x87639b, shininess: 28 }),
    satin: new T.MeshPhongMaterial({ vertexColors: true, specular: 0x302239, shininess: 13 }),
    metal: new T.MeshPhongMaterial({ vertexColors: true, specular: 0xfff0a0, shininess: 59 }),
    light: new T.MeshBasicMaterial({ vertexColors: true }),
  };
  const batches = {};

  function sweep(finish, tint, profile, sides = 10, subdivisions = 3) {
    const { positions, colors, indices } = batches[finish] ??= { positions: [], colors: [], indices: [] };
    const line = new T.CatmullRomCurve3(profile.map(([x, y, z]) => v(x, y, z)), false, 'catmullrom');
    const length = profile.length - 1;
    const start = positions.length / 3;
    for (let i = 0; i <= length * subdivisions; i++) {
      const t = i / subdivisions;
      const j = Math.min(Math.floor(t), length - 1);
      const a = profile[j], b = profile[j + 1];
      const w = lerp(a[3], b[3], t - j), d = lerp(a[4] ?? a[3], b[4] ?? b[3], t - j);
      const color = new T.Color(a[5] ?? tint).lerp(new T.Color(b[5] ?? tint), t - j);
      const p = line.getPoint(t / length), tangent = line.getTangent(t / length);
      const across = v().crossVectors(tangent, front).normalize();
      const normal = v().crossVectors(across, tangent);
      for (let k = 0; k < sides; k++) {
        const angle = k * 2 * PI / sides;
        const q = p.clone().addScaledVector(across, w * cos(angle)).addScaledVector(normal, d * sin(angle));
        positions.push(q.x, q.y, q.z);
        const band = finish === 'metal' ? [0.36, 0.96, 1.86, 1.25, 0.72, 0.46, 1.18, 1.72][k % 8] : 1;
        colors.push(color.r * band, color.g * band, color.b * band);
        if (i) {
          const x = start + sides * i + k, y = start + sides * i + (k + 1) % sides;
          indices.push(x - sides, x, y, x - sides, y, y - sides);
        }
      }
    }
    const end = start + length * subdivisions * sides;
    for (let i = 1; i < sides - 1; i++) {
      indices.push(start, start + i, start + i + 1, end, end + i + 1, end + i);
    }
  }

  const trim = (profile, tint = gold) => sweep('metal', tint, profile, 12);
  function gem(x, y, z, size) {
    const diamond = (r, lift) => [
      [x, y - r * 1.6, z, 0.03], [x, y, z + lift, r, r * 0.61], [x, y + r * 1.6, z, 0.03],
    ];
    trim(diamond(size, 3));
    sweep('enamel', 0x94244f, diamond(size * 0.91, size * 0.45), 6, 1);
    const inset = diamond(size * 0.73, size * 0.26);
    for (const pt of inset) pt[2] += size * 0.54;
    inset[0][5] = 0xffdbfb;
    inset[2][5] = 0xff88ff;
    sweep('light', 0xff3393, inset, 5, 1);
    sweep('light', 0xffe4fe, [[x, y - size * 0.82, z + size * 0.97, 0.1],
      [x + size * 0.2, y + size * 0.17, z + size * 1.25, size * 0.13],
      [x, y + size * 0.96, z + size * 0.88, 0.25]], 5);
  }

  function finish() {
    for (const [type, { positions, colors, indices }] of Object.entries(batches)) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      if (flexible) {
        const bent = g.attributes.position.clone();
        const p = v();
        for (let i = 0; i < bent.count; i++) {
          bend(p.fromBufferAttribute(bent, i), 1);
          bent.setXYZ(i, p.x, p.y, p.z);
        }
        g.morphAttributes.position = [bent];
      }
      parent.add(new T.Mesh(g, finishes[type]));
    }
  }
  return { sweep, trim, gem, finish };
}

// Both string end points follow the same deformation as the limbs.
function bend(p, draw) {
  const flex = draw * smoothstep(Math.abs(p.y), 175, 580);
  p.z += 90 * flex;
  p.x += 21 * flex;
  p.y -= Math.sign(p.y) * 67 * flex;
  return p;
}

function makeBow(bow) {
  const { sweep, trim, gem, finish } = workshop(bow, true);
  sweep('satin', ink, [[0, -126, 0, 27], [0, -35, 0, 19], [0, 70, 0, 23], [0, 104, 0, 29]], 16);
  for (let y = -100; y < 80; y += 14) {
    sweep('satin', 0x6a326c, [[0, y, 0, 22], [0, y + 6, 0, 25], [0, y + 13, 0, 23]], 14, 1);
  }
  for (const sign of [-1, 1]) {
    const limb = rows => rows.map(([x, y, ...rest]) => [x, sign * y, ...rest]);
    // Indigo heartwood, lilac enamel and a burnished edge.
    const shape = [
      [0, 76, 0, 22, 24], [0, 107, 0, 28, 29], [-10, 136, -4, 33, 31],
      [-31, 175, -11, 37, 34], [-37, 212, -16, 36, 31], [-27, 256, -16, 30, 25],
      [-19, 300, -8, 24, 21], [-8, 364, 10, 21, 17], [6, 443, 48, 17, 15],
      [19, 504, 89, 15, 13], [14, 546, 110, 14, 13], [-4, 574, 113, 12, 10],
      [-28, 595, 109, 1, 1],
    ];
    sweep('enamel', ink, limb(shape), 16);
    const colors = [ink, 0x834bbb, 0x573391, 0x6d42ac, 0x9672e4, 0x623caf, 0x583497,
      0x865bdf, 0xab86ff, 0x9362d8, 0x5c28a4, 0x552469, ink];
    sweep('enamel', violet, limb(shape.map(([x, y, z, w, d], i) =>
      [x, y, z + 0.61 * d, w * 0.84, 0.64 * d, colors[i]])), 14);
    for (const side of [-1, 1]) {
      trim(limb(shape.map(([x, y, z, w, d]) => [x + side * w * 0.86, y, z + 0.48 * d, w * 0.145])));
      sweep('light', 0xffbaff, limb(shape.slice(5, 12).map(([x, y, z, w, d], i) =>
        [x + side * w * 0.52, y, z + 1.13 * d, i === 0 || i === 6 ? 0.1 : 1.15])));
    }
    trim(limb([[0, 76, 0, 26, 26], [0, 81, 0, 32, 30], [0, 94, 0, 31, 30],
      [0, 103, 0, 34, 33], [-3, 113, 0, 28, 28]]));
    trim(limb([[0, 88, 0, 33, 32], [0, 94, 0, 33, 32]]), light);
    trim(limb([[-5, 108, 25, 2], [-3, 130, 32, 9], [-15, 169, 33, 3], [-40, 210, 24, 0.1]]));
    // A crown of gold-edged petals grows from the central stone.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const blade = [
          [-33, 175 + i * 5, 18 + i * 4, 1],
          [-34 + side * (26 - i * 4), 214 + i * 6, 14 + i * 5, 13 - i],
          [-32 + side * (48 - i * 12), 237 + i * 21, 10 + i * 7, 9],
          [-28 + side * (63 - i * 19), 266 + i * 34, 8 + i * 6, 0.2],
        ];
        trim(limb(blade));
        sweep('enamel', [0x9d69df, 0xe9b9ff, 0xa176ff][i],
          limb(blade.map(([x, y, z, r]) => [x, y - 4, z + r * 0.59, r * 0.59])));
      }
      trim(limb([[-35, 137, 13, 1], [-34 + side * 26, 169, 19, 5],
        [-34 + side * 30, 193, 21, 4], [-34, 240, 26, 1]]), light);
    }
    gem(-35, sign * 196, 30, 28);
    gem(-24, sign * 274, 23, 9);
    trim(limb([[-26, 279, 23, 0.1], [-27, 303, 20, 2.4], [-17, 332, 26, 1.8],
      [-5, 358, 34, 1], [-4, 366, 37, 0.2]]), light);
    trim(limb([[-6, 389, 49, 0.1], [-6, 415, 57, 2], [12, 453, 73, 1.7],
      [18, 486, 94, 0.1]]), light);
    // Swept hook, nocking groove and the little crystal at the tip.
    trim(limb([[20, 473, 74, 3], [18, 507, 95, 16], [15, 541, 110, 16],
      [-1, 573, 116, 17], [-36, 605, 109, 0.2]]));
    trim(limb([[25, 502, 91, 1], [41, 535, 107, 7], [47, 573, 117, 0.1]]));
    sweep('satin', ink, limb([[19, 515, 104, 18], [17, 528, 109, 18]]));
    gem(3, sign * 563, 129, 12);
    gem(-6, sign * 378, 39, 8);
  }
  trim([[15, 95, 15, 8], [49, 98, 12, 7], [72, 108, 12, 6], [84, 121, 7, 1]]);
  makeGlove({ sweep, trim, gem });
  finish();
}

function makeGlove({ sweep, trim, gem }) {
  const leather = (profile, color = 0x492260) => sweep('satin', color, profile, 14);
  leather([[-42, -63, 66, 42, 34], [-43, -30, 37, 55, 42], [-40, 25, 19, 46, 40],
    [-39, 51, 9, 36, 29], [-33, 63, 8, 19, 18]]);
  for (let i = 0; i < 4; i++) {
    const y = 44 - i * 29, w = [14, 15, 14, 12][i];
    leather([[-50, y - 8, 23, w], [-62, y, -9, w + 3], [-40, y + 8, -39, w + 1],
      [2, y + 5, -42, w], [33, y - 2, -17, w], [32, y - 6, 9, w - 1], [26, y - 8, 16, 4]]);
  }
  leather([[-51, -54, 53, 27], [-31, -14, 59, 39, 30], [9, 21, 47, 28, 24],
    [35, 49, 37, 21, 19], [44, 75, 22, 16, 14], [43, 82, 15, 6, 6]], 0x602f75);
  trim([[-65, -44, 81, 1], [-29, -7, 89, 2], [6, 17, 73, 1.7], [29, 43, 60, 0.4]], 0xcb819b);
  trim([[27, 38, 42, 24], [33, 45, 37, 24]], light);
  leather([[-384, -515, 477, 78], [-257, -202, 272, 64], [-157, -115, 169, 57],
    [-91, -70, 105, 52], [-43, -37, 55, 45]]);
  const cuff = (a, b, color, type) => {
    const rim = (t, r) => [-86 - t, -64 - t * 0.68, 96 + t, r];
    sweep(type, color, [rim(a, 65), rim((a + b) / 2, 67), rim(b, 65)], 24);
  };
  cuff(-5, 6, light, 'metal');
  cuff(5, 45, 0x8547ae, 'satin');
  cuff(44, 54, gold, 'metal');
  trim([[-145, -135, 231, 0.1], [-119, -103, 217, 14], [-102, -75, 181, 24], [-87, -48, 147, 1]]);
  gem(-102, -77, 204, 20);
}

function makeArrow(arrow) {
  const { sweep, trim, gem, finish } = workshop(arrow);
  sweep('enamel', 0x4e266a, [[0, 0, 0, 5.5], [0, 711, 0, 6.5]], 12);
  trim([[0, 5, 5, 1.8], [0, 713, 6, 1.8]], light);
  for (const y of [5, 32, 175, 191, 643, 664, 687]) {
    trim([[0, y, 0, 7], [0, y + 3, 0, 8], [0, y + 8, 0, 7]]);
  }
  // Two broad plumes and a crown vane. The separate tips catch light in motion.
  for (const angle of [0.19, PI - 0.19, PI / 2]) {
    const plume = rows => rows.map(([r, y, ...rest]) => [cos(angle) * r, y, sin(angle) * r, ...rest]);
    sweep('satin', 0xe056b7, plume([[14, 18, 1], [20, 36, 17, 2, 0xb24ebe],
      [21, 76, 17, 2.4, 0xea67c6], [18, 115, 14, 2, 0xff9adc], [5, 176, 1]]));
    for (let i = 0; i < 10; i++) {
      const y = 55 + i * 12, radius = 39 - Math.max(0, i - 4) ** 2;
      sweep('satin', i % 2 ? 0xfe96de : 0xf476df, plume([[5, y, 2],
        [radius * 0.67, y - 17, 5, 3], [radius + (i % 3), y - 39, 0.1]]));
    }
    trim(plume([[6, 163, 0.1], [21, 111, 1], [38, 63, 1.2], [39, 16, 0.1]]), light);
  }
  trim([[0, 679, 0, 6], [0, 703, 0, 11], [0, 735, 0, 12], [0, 811, 0, 0.2]]);
  for (const s of [-1, 1]) {
    trim([[s * 26, 685, 0, 0.1], [s * 18, 716, 0, 7], [s * 7, 753, 0, 6], [0, 811, 0, 0.1]]);
  }
  gem(0, 717, 5, 16);
  finish();
}

function makeLights(scene, bow, arrow) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const glow = c.createRadialGradient(64, 64, 1, 64, 64, 64);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.25, '#ffa2db99');
  glow.addColorStop(1, '#ff41a700');
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = '#fff';
  c.fill(new Path2D('M64 8 Q65 62 103 64 Q65 66 64 120 Q63 66 25 64 Q63 62 64 8'));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const lights = [
    [bow, -32, 200, 66, 63], [bow, -6, 378, 53, 26], [bow, 4, 570, 146, 41],
    [arrow, 0, 718, 15, 46],
  ].map(([object, x, y, z, size]) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map, blending: T.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    scene.add(sprite);
    return { sprite, object, x, y, z, size };
  });
  return (time, draw, flex) => {
    arrow.updateMatrixWorld();
    for (let i = 0; i < lights.length; i++) {
      const { sprite, object, x, y, z, size } = lights[i];
      sprite.visible = object.visible;
      sprite.position.set(x, y, z);
      if (object === bow) bend(sprite.position, flex);
      sprite.position.applyMatrix4(object.matrixWorld);
      const pulse = sin(time * 3 + i * 4);
      sprite.material.opacity = 0.37 + 0.23 * pulse + 0.19 * draw;
      sprite.material.rotation = 0.15 * pulse;
      sprite.scale.setScalar(size * (0.86 + 0.18 * pulse + 0.47 * draw));
    }
  };
}

export function createBow() {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(53.13, 1, 10, 2200);
  const bow = new T.Group(), arrow = new T.Group();
  scene.add(bow, arrow, new T.HemisphereLight(0xffedff, 0xe497de, 1.5));
  const sun = new T.DirectionalLight(0xffedf0, 2.05);
  sun.position.set(-5, 8, 5);
  const rim = new T.DirectionalLight(0xa6beff, 2.2);
  rim.position.set(6, 3, -4);
  scene.add(sun, rim);
  makeBow(bow);
  makeArrow(arrow);
  const lights = makeLights(scene, bow, arrow);
  const flame = createFlame(scene);
  const tip = v();

  const stringMaterial = new T.MeshBasicMaterial({ color: 0xffe7b9 });
  const string = new T.CylinderGeometry(0.82, 0.82, 1, 6);
  const strings = [1, -1].map(() => new T.Mesh(string, stringMaterial));
  scene.add(...strings);
  const end = v(), direction = v(), horizontal = v(), vertical = v(), nock = v(), rest = v();
  const orientation = new T.Matrix4();
  const stringCenter = v();
  let pose = 0, reload = 1;

  function update({ dt = 1 / 60, time, draw, recoil, aimX, aimY, aspect, nocked, reduced, world = 0, fire = false, multi = false }) {
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    const breath = reduced ? 0 : 1;
    pose = reduced ? draw : Math.max(draw, pose * Math.exp(-dt * 9));
    reload = nocked ? Math.min(1, Math.max(reload + dt * 5, draw * 6, reduced ? 1 : 0)) : 0;
    const seating = smoothstep(reload, 0, 1);
    // On a busy range, keep the bow lower and start following the sight
    // before the draw, so the player can see the next disk in a sweep.
    const follow = multi ? 0.34 + 0.53 * pose : 0.16 + 0.71 * pose;
    // Keep the viewmodel inside arm's reach even when aiming near a corner.
    aimX = clamp(aimX * aspect, -0.62, 0.62);
    aimY = clamp(aimY, -0.36, 0.34);
    const kick = reduced ? 0 : recoil * sin((1 - recoil) * 8);
    const size = clamp(aspect / 1.18, 0.63, 1);
    sun.color.setHex([0xffedf0, 0xffd592, 0xb9cafe][world]);
    rim.color.setHex([0xa6beff, 0xffafa2, 0x7afff9][world]);
    rim.intensity = world === 2 ? 3.2 : 2.2;
    bow.scale.set(size, size * 0.9, size);
    bow.position.set(
      ((multi ? -264 : -215) + 54 * pose + 3 * breath * sin(time * 1.9)) * size + aimX * 445 * follow,
      (multi ? -312 : -243) + 12 * pose + aimY * 402 * follow + 3 * breath * sin(time * 2.4) + kick * 22,
      -920 + kick * 30,
    );
    bow.rotation.z = 0.37 + 0.09 * pose - 0.05 * aimX + kick * 0.07;
    bow.updateMatrixWorld();
    const flex = draw + kick * 0.25;
    for (const part of bow.children) part.morphTargetInfluences[0] = flex;
    // Intersect a ray below the camera with the sphere of possible nock
    // positions. This holds a fixed draw length for every direction of aim.
    rest.set(78, 123, 12).applyMatrix4(bow.matrixWorld);
    nock.set(-rest.x / rest.z + (0.48 - 0.1 * draw) * size, -0.625 - 0.24 * draw, -1);
    const length = 606 + 142 * draw;
    const dot = nock.dot(rest), len2 = nock.lengthSq();
    const delta = dot * dot - len2 * (rest.lengthSq() - length * length);
    nock.multiplyScalar((dot - Math.sqrt(Math.max(0, delta))) / len2);
    stringCenter.set(19, 108, 107 + kick * 90).applyMatrix4(bow.matrixWorld).lerp(nock, seating);
    for (let i = 0; i < 2; i++) {
      bend(end.set(20, i ? -522 : 522, 107), flex).applyMatrix4(bow.matrixWorld);
      const half = strings[i];
      half.position.lerpVectors(stringCenter, end, 0.5);
      direction.subVectors(end, stringCenter);
      half.scale.y = direction.length();
      half.quaternion.setFromUnitVectors(up, direction.normalize());
    }
    arrow.visible = nocked;
    direction.subVectors(rest, nock).normalize();
    horizontal.crossVectors(direction, front).normalize();
    vertical.crossVectors(horizontal, direction);
    arrow.quaternion.setFromRotationMatrix(orientation.makeBasis(horizontal, direction, vertical));
    arrow.position.copy(nock);
    arrow.position.y -= 560 * (1 - seating);
    lights(time * breath, draw, flex);
    // Keep the flame immediately behind the jewelled point in projection.
    tip.set(0, 743, 0).applyMatrix4(arrow.matrixWorld).multiplyScalar(1.09);
    flame(tip, fire && nocked ? (74 + 25 * draw) * seating : 0, time, reduced);
  }
  return { scene, camera, update };
}
