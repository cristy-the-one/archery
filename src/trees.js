import { Billboard, Tree } from '@dgreenheck/ez-tree'
import * as THREE from 'three'

// Each EZ Tree leaf carries a whole spray of petals or leaves. Paint the
// two cutouts once, then share them across all the trees in the glade.
function paintSpray(blossom) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  let seed = 7521
  const sample = () => (seed = seed * 16807 % 2147483647) / 2147483647

  if (blossom) {
    // Buds and overlapping five-petalled flowers.
    for (let i = 0; i < 80; i++) {
      const angle = i * 2.4
      const radius = Math.sqrt(sample()) * 98
      const x = 128 + radius * Math.cos(angle)
      const y = 131 + radius * Math.sin(angle)
      const size = 5 + sample() * 12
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
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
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
    children: [12, 6],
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
    count: blossom ? 3 : 7,
    start: .1,
    size: blossom ? 3.45 : 3.8,
    sizeVariance: .42,
    angle: 54,
  })
  tree.generate()
  faceClearing(tree.leavesMesh.geometry.attributes.position)
  return tree
}

// Keep each generated spray's center and span, but angle it toward the
// shooting line (+Z) so thin, edge-on petals don't flicker during play.
function faceClearing(points) {
  const p = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const center = new THREE.Vector3()
  for (let i = 0; i < points.count; i += 4) {
    center.set(0, 0, 0)
    for (let k = 0; k < 4; k++) center.addScaledVector(p.fromBufferAttribute(points, i + k), .25)
    const s = p.fromBufferAttribute(points, i).distanceTo(side.fromBufferAttribute(points, i + 1)) * .5
    const a = Math.sin(i * 12.3) * .65
    side.set(Math.cos(a), -Math.sin(a), Math.sin(i * 1.3) * .67).multiplyScalar(s)
    up.set(Math.sin(a), Math.cos(a), Math.sin(i * 3.1) * .52).multiplyScalar(s)
    for (let k = 0; k < 4; k++) {
      p.copy(center).addScaledVector(side, k < 2 ? -1 : 1).addScaledVector(up, k === 0 || k === 3 ? 1 : -1)
      points.setXYZ(i + k, p.x, p.y, p.z)
    }
  }
}

const petals = [0x923379, 0xd9539e, 0xff9ed5, 0xffdae2, 0xfffff2].map(n => new THREE.Color(n))
const leaves = [0x173a58, 0x11666a, 0x3f9984, 0x9aca66, 0xfff880].map(n => new THREE.Color(n))
const bark = [0x312243, 0x5d4154, 0x945761, 0xe48664, 0xffd88b].map(n => new THREE.Color(n))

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
      height += (foliage ? .43 : .15) * (.61 - y) * Math.min(y / .3, 1)
    } else if (!blossom && y < .24) {
      height = .24 * Math.max(0, (y + .18) / .42) ** 2
      if (!foliage && y === 0) height = 0
    }
    let light
    if (foliage) {
      position.setXYZ(i, x + bend, height, z)
      light = y * (blossom ? 1.30 : .84) - (blossom ? .5 : .04)
        + uv.getY(i) * .25 - x * .36
        + .12 * Math.sin(24 * x + 17 * z) + .07 * Math.cos(41 * y)
    } else {
      const flare = blossom ? 1 + Math.exp(-height * 26) * (.9 + .5 * Math.sin(8 * Math.PI * uv.getX(i) + y * 4)) : 1
      position.setXYZ(i, x * flare + bend, height, z * flare)
      uv.setY(i, y * 2.7)
      light = .30 - .49 * normal.getX(i) + .31 * normal.getY(i)
        + .18 * Math.sin(25 * uv.getX(i) + 17 * y) - .16 * y
    }
    const stop = THREE.MathUtils.clamp(light, 0, .999) * (ramp.length - 1)
    const k = Math.floor(stop)
    color.lerpColors(ramp[k], ramp[k + 1], stop - k)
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

export function createTrees() {
  const clock = { value: 0 }
  const trunk = new THREE.MeshBasicMaterial({ vertexColors: true, map: paintBark() })

  function canopy(blossom) {
    const material = new THREE.MeshBasicMaterial({
      map: paintSpray(blossom),
      alphaTest: .48,
      vertexColors: true,
      side: THREE.DoubleSide,
    })
    material.onBeforeCompile = shader => {
      shader.uniforms.uBreeze = clock
      // Restore edge color lost to transparent pixels in smaller mipmaps.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        diffuseColor.rgb /= max(diffuseColor.a, .48);`,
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
      const width = (blossom ? 1.58 : 1.33) / max.y
      g.scale(width, 1 / max.y, width)
      shade(g, blossom, foliage, seed)
      mesh.material.dispose()
      mesh.material = foliage ? (blossom ? pink : green) : trunk
      mesh.castShadow = mesh.receiveShadow = false
      group.add(mesh)
    }
    return group
  }

  return { makeTree, update(time) { clock.value = time } }
}
