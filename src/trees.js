import { Billboard, Tree } from '@dgreenheck/ez-tree'
import * as THREE from 'three'

// Each EZ Tree leaf carries a whole spray of petals or leaves. Paint the
// textures once, then share them across all the trees in the glade.
function paintSpray(blossom) {
  const canvas = document.createElement('canvas')
  canvas.width = blossom ? 256 : 768
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  let seed = 7521
  const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647

  if (blossom) {
    // Buds and overlapping five-petalled flowers.
    for (let i = 0; i < 26; i++) {
      const angle = i * 2.4
      const radius = Math.sqrt(sample()) * 77
      const x = 128 + radius * Math.cos(angle)
      const y = 131 + radius * Math.sin(angle)
      const size = 12 + sample() * 18
      ctx.fillStyle = ['#ffb7dd', '#ffd6ea', '#ffeff8', '#fff4ea', '#fffdf9'][Math.floor(sample() * 5)]
      for (let k = 0; k < 5; k++) {
        const a = angle + k * 2 * Math.PI / 5
        ctx.beginPath()
        ctx.ellipse(x + Math.cos(a) * size * .72, y + Math.sin(a) * size * .72,
          size, size * (.5 + sample() * .28), a, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#ffae95'
      ctx.beginPath()
      ctx.arc(x, y, size * .37, 0, 2 * Math.PI)
      ctx.fill()
    }
  } else {
    // A fan of pointed leaves, with a bright crease facing the sky.
    for (let i = 0; i < 13; i++) {
      const a = 1.1 * (i % 2 ? -1 : 1) * (1 - i / 12)
      const x = 128 + (20 + sample() * 57) * Math.sin(a)
      const y = 190 - i * 6 + sample() * 28
      const h = 50 + sample() * 58
      const w = h * (.26 + sample() * .22)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a + sample() * .35 - .18)
      const tint = ctx.createLinearGradient(0, 0, 0, -h)
      tint.addColorStop(0, '#67a3c6')
      tint.addColorStop(1, '#ffffdc')
      ctx.fillStyle = tint
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-w, -h * .18, -w * .7, -h * .75, 0, -h)
      ctx.bezierCurveTo(w, -h * .6, w, -h * .14, 0, 0)
      ctx.fill()
      ctx.fillStyle = '#4269aa48'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(w * .24, -h * .4, 0, -h)
      ctx.bezierCurveTo(w, -h * .6, w, -h * .14, 0, 0)
      ctx.fill()
      ctx.restore()
    }
    // The other two cells of the atlas are pink and white flower sprays.
    ctx.translate(256, 0)
    wildflowers(ctx, true)
    ctx.translate(256, 0)
    wildflowers(ctx, false)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function wildflowers(ctx, pink) {
  for (let i = 0; i < 3; i++) {
    const x = 119 + Math.cos(i * 2.4) * i * 27
    const y = 116 + Math.sin(i * 2.4) * i * 22
    const s = 26 - i * 4
    const gradient = ctx.createLinearGradient(x, y - s, x, y + s)
    gradient.addColorStop(0, pink ? '#ffdfaf' : '#fffff4')
    gradient.addColorStop(.55, pink ? '#ff6896' : '#fffad8')
    gradient.addColorStop(1, pink ? '#d54385' : '#ffcda3')
    ctx.fillStyle = gradient
    for (let j = 0; j < 5; j++) {
      const a = i + j * 2 * Math.PI / 5
      ctx.beginPath()
      ctx.ellipse(x + Math.cos(a) * s * .79, y + Math.sin(a) * s * .7,
        s, s * .67, a, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#ffae27'
    ctx.beginPath()
    ctx.arc(x, y, s * .49, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff082'
    ctx.beginPath()
    ctx.arc(x - 3, y - 3, s * .31, 0, Math.PI * 2)
    ctx.fill()
  }
}

function grow(blossom, seed) {
  const tree = new Tree()
  tree.options.seed = seed
  tree.options.bark.textured = false
  Object.assign(tree.options.branch, blossom ? {
    levels: 3,
    children: [8, 5, 3],
    segments: [16, 7, 5, 3],
    sections: [15, 8, 5, 3],
    length: [14.5, 8.5, 5, 3],
    start: [0, .64, .54, .38],
    angle: [0, 55, 53, 42],
    radius: [1.58, .77, .77, .58],
    gnarliness: [.106, .153, .15, .12],
    taper: [.52, .6, .63, .8],
  } : {
    levels: 2,
    children: [9, 4],
    segments: [5, 4, 3],
    sections: [4, 5, 3],
    length: [.8, 4.7, 3.4],
    start: [0, .16, .08],
    angle: [0, 56, 49],
    radius: [.36, .55, .54],
    gnarliness: [.09, .11, .13],
    taper: [.3, .46, .7],
  })
  tree.options.branch.force.strength = blossom ? .025 : .029
  Object.assign(tree.options.leaves, {
    billboard: Billboard.Single,
    count: blossom ? 2 : 6,
    start: .1,
    size: blossom ? 3.8 : 4.7,
    sizeVariance: .42,
    angle: 54,
  })
  tree.generate()
  faceClearing(tree.leavesMesh.geometry.attributes.position, blossom)
  return tree
}

// Keep each generated spray's center and span, but angle it toward the
// shooting line (+Z) so thin, edge-on petals don't flicker during play.
function faceClearing(points, blossom) {
  const p = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const center = new THREE.Vector3()
  for (let i = 0; i < points.count; i += 4) {
    center.set(0, 0, 0)
    for (let k = 0; k < 4; k++) center.addScaledVector(p.fromBufferAttribute(points, i + k), .25)
    const s = p.fromBufferAttribute(points, i).distanceTo(side.fromBufferAttribute(points, i + 1)) * .5
    const a = Math.sin(i * 12.3) * .52
    side.set(Math.cos(a), -Math.sin(a), Math.sin(i * 1.3) * .32).multiplyScalar(s * (blossom ? .76 : 1))
    up.set(Math.sin(a), Math.cos(a), Math.sin(i * 3.1) * .29).multiplyScalar(s * (blossom ? 1.17 : 1))
    for (let k = 0; k < 4; k++) {
      p.copy(center).addScaledVector(side, k < 2 ? -1 : 1).addScaledVector(up, k === 0 || k === 3 ? 1 : -1)
      points.setXYZ(i + k, p.x, p.y, p.z)
    }
  }
}

const petals = [0xae4a89, 0xe36ca1, 0xff99c2, 0xffdae2, 0xffffe8].map(n => new THREE.Color(n))
const leaves = [0x286453, 0x288677, 0x71be86, 0xd5e95e, 0xfffb86].map(n => new THREE.Color(n))
const bark = [0x644660, 0x83556a, 0xb77771, 0xe4966a, 0xffe691].map(n => new THREE.Color(n))

// Bend the trunks inward, lift low blossoms to show the branches and
// bake the clearing's warm light from the upper left into both meshes.
function shade(g, blossom, foliage, seed) {
  const { position, normal, uv } = g.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  const ramp = blossom ? (foliage ? petals : bark) : leaves
  const color = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const bend = blossom ? .062 * Math.sin(y * 10) * Math.sin(y * 5 + 1) * (seed % 2 ? -1 : 1) : 0
    let height = y
    if (blossom && y < .61) {
      height += (foliage ? .36 : .15) * (.61 - y) * Math.min(y / .3, 1)
    } else if (!blossom && y < .24) {
      height = .24 * Math.max(0, (y + .18) / .42) ** 2
      if (!foliage && y === 0) height = 0
    }
    let light
    if (foliage) {
      position.setXYZ(i, x + bend, height, z)
      light = y * (blossom ? 1.46 : .84) - (blossom ? .56 : .17)
        + uv.getY(i) * .32 - x * .39
        + .15 * Math.sin(22 * x + 19 * z) + .08 * Math.cos(41 * y) + .04 * Math.sin(63 * x - 7 * z)
    } else {
      const flare = blossom ? 1 + Math.exp(-height * 14) * (.9 + .5 * Math.sin(8 * Math.PI * uv.getX(i) + y * 4)) : 1
      position.setXYZ(i, x * flare + bend, height, z * flare)
      uv.setY(i, y * 2.7)
      light = .36 - .56 * normal.getX(i) + .31 * normal.getY(i)
        + .18 * Math.sin(25 * uv.getX(i) + 17 * y) - .15 * y
    }
    const stop = THREE.MathUtils.clamp(light, 0, .999) * (ramp.length - 1)
    const k = Math.floor(stop)
    color.lerpColors(ramp[k], ramp[k + 1], stop - k)
    if (!blossom && foliage) {
      // Select one atlas cell for each EZ Tree quad. Bring flowers just
      // forward of their leaves so they catch the sun.
      const quad = Math.floor(i / 4)
      const cell = quad % 13 === 1 ? 1 : quad % 16 === 3 ? 2 : 0
      uv.setX(i, (uv.getX(i) + cell) / 3)
      if (cell) {
        color.setScalar(.91)
        position.setZ(i, z + .13)
      }
    }
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  g.setAttribute('color', colors)
  g.computeBoundingBox()
  g.computeBoundingSphere()
}

function paintBark() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ddc0d0'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 100; i++) {
    const x = i * 2.56
    const width = 6 + 5 * Math.sin(i * 1.34)
    ctx.fillStyle = i % 2 ? '#fff5ce80' : '#30054070'
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.bezierCurveTo(x + 10, -5, x - 30, 180, x, 256)
    ctx.bezierCurveTo(x - width - 30, 180, x + 10 - width, 2, x, 0)
    ctx.fill()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

// Short blades and dappled sun along the edge where the shrub meets the meadow.
function paintMeadow() {
  const tile = document.createElement('canvas')
  tile.width = 512
  tile.height = 96
  const ctx = tile.getContext('2d')
  let seed = 127
  const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647
  ctx.save()
  ctx.translate(256, 67)
  ctx.scale(1, .1)
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 239)
  shade.addColorStop(0, '#1f393ed0')
  shade.addColorStop(.67, '#29534786')
  shade.addColorStop(1, '#2c495600')
  ctx.fillStyle = shade
  ctx.fillRect(-256, -256, 512, 512)
  ctx.restore()
  const colors = ['#215049', '#407348', '#528e42', '#8fb243', '#c9de55']
  ctx.globalAlpha = .78
  for (let i = 0; i < 62; i++) {
    const cx = 23 + sample() * 466
    const cy = 70 + sample() * 17
    const rise = 11 + sample() * 39
    const index = Math.floor(sample() * 3)
    for (let k = 0; k < 8; k++) {
      const tilt = (sample() - .54) * 48
      const x = cx + tilt * .3
      const h = rise * (.27 + sample() * .73)
      const width = h * .115
      ctx.fillStyle = colors[index + Math.floor(sample() * 3)]
      ctx.beginPath()
      ctx.moveTo(x - width, cy)
      ctx.quadraticCurveTo(x, cy - h * .73, x + tilt, cy - h)
      ctx.quadraticCurveTo(x + width * 2, cy - h * .57, x + width, cy)
      ctx.fill()
    }
  }
  const map = new THREE.CanvasTexture(tile)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}

export function createTrees() {
  const tufts = paintMeadow()
  const clock = { value: 0 }
  const trunk = new THREE.MeshBasicMaterial({ vertexColors: true, map: paintBark() })

  function canopy(blossom) {
    const material = new THREE.MeshBasicMaterial({
      map: paintSpray(blossom),
      alphaToCoverage: true,
      alphaTest: .24,
      vertexColors: true,
      side: THREE.DoubleSide,
    })
    material.onBeforeCompile = shader => {
      shader.uniforms.uBreeze = clock
      // Restore edge color lost to transparent pixels in smaller mipmaps.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb /= max(diffuseColor.a, .46);`,
      )
      shader.vertexShader = 'uniform float uBreeze;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float ripple = sin(uBreeze * 1.3 + position.z * 8. + position.x * 11.);
        transformed.x += uv.y * (.005 * ripple + .003 * sin(uBreeze * 2. + position.y * 19.));
        transformed.y += uv.y * .002 * ripple;`,
      )
    }
    return material
  }
  const pink = canopy(true)
  const green = canopy(false)

  function makeTree(style, seed = 1) {
    const blossom = style === 'blossom'
    const tree = grow(blossom, seed)
    const group = new THREE.Group()
    const { max } = new THREE.Box3().setFromObject(tree)
    for (const mesh of [tree.branchesMesh, tree.leavesMesh]) {
      const foliage = mesh === tree.leavesMesh
      const g = mesh.geometry
      const width = (blossom ? 1.54 : 1.41) / max.y
      g.scale(width, 1 / max.y, width * .72)
      shade(g, blossom, foliage, seed)
      mesh.material.dispose()
      mesh.material = foliage ? (blossom ? pink : green) : trunk
      mesh.castShadow = mesh.receiveShadow = false
      group.add(mesh)
    }
    // Wrap the foreground grass around the base of each plant.
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 20), tufts)
    const pos = grass.geometry.attributes.position
    const scale = blossom ? .23 : 1
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) * 3.2
      pos.setXYZ(i, scale * Math.sin(a) * 1.12, scale * (.5 + pos.getY(i)) * .30, scale * Math.cos(a) * .89)
    }
    group.add(grass)
    return group
  }

  return { makeTree, update(time) { clock.value = time } }
}
