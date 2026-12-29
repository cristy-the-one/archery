import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos } = Math
const colors = {
  aqua:   ['#201b62', '#3869e9', '#1eeee8', '#befff3'],
  amber:  ['#682253', '#ff5635', '#ffb10c', '#fff999'],
  violet: ['#391b62', '#9344ea', '#ff74ec', '#ffe1fd'],
}

// Draw a right wing, with a different colour gradient across each lobe.
function paintWing([ink, base, mid, light]) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 384
  const ctx = c.getContext('2d')
  ctx.lineJoin = ctx.lineCap = 'round'
  function draw(d, fill, stroke, width) {
    const path = new Path2D(d)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill(path)
    }
    if (stroke) {
      ctx.lineWidth = width
      ctx.strokeStyle = stroke
      ctx.stroke(path)
    }
  }
  function spot(x, y, radius, fill) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }

  const lower = 'M5 184 C84 143 185 157 192 221 Q196 247 170 260 Q169 293 140 297 Q133 317 111 314 Q99 353 75 361 Q84 336 78 318 Q34 318 16 256Z'
  const upper = 'M4 197 C22 99 133 25 230 13 Q264 52 218 115 Q223 155 189 167 Q179 201 138 201 Q78 219 4 197Z'
  for (const [shape, y] of [[lower, 300], [upper, 42]]) {
    const g = ctx.createLinearGradient(22, 185, 166, y)
    g.addColorStop(0, ink)
    g.addColorStop(.24, base)
    g.addColorStop(.63, mid)
    g.addColorStop(1, light)
    draw(shape, g, '#fff3a2', 17)
    draw(shape, null, ink, 12)
    if (shape === lower) {
      draw('M9 199 Q131 187 179 221 M9 206 Q97 204 155 273 M9 213 Q87 246 100 304', null, ink+'98', 6)
      spot(101, 265, 26, ink)
      spot(101, 265, 19, '#ffd365')
      spot(101, 265, 12, base)
      spot(106, 259, 6, '#fff')
    }
  }
  draw('M7 192 Q135 88 228 33 M14 191 Q109 123 206 106 M10 195 Q144 146 183 158 M112 117 Q118 82 169 44', null, ink+'aa', 6)
  const tip = ctx.createLinearGradient(98,132,215,34)
  tip.addColorStop(0, ink)
  tip.addColorStop(.63, base)
  tip.addColorStop(1, ink)
  draw('M18 157 Q128 16 229 17 Q251 43 219 113 Q197 162 169 178 Q177 79 18 157', tip)
  for (const [x,y,r] of [[99,91,5],[124,75,7],[155,58,8],[198,46,15],[208,88,9],[192,116,7],[181,141,5],[150,178,8],[128,185,5],[161,232,7],[143,246,5],[65,288,6]]) {
    spot(x, y, r, light)
  }
  draw('M95 97 Q50 127 21 165 M26 225 Q38 274 64 302', null, '#fff7b5', 5)
  draw('M110 101 Q115 126 134 132 Q115 136 110 159 Q107 137 88 132 Q106 126 110 101', '#fffef3')
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, side:T.DoubleSide, alphaTest:.23, alphaToCoverage:true })
}

function sculptWing() {
  // With the root at x=0 the whole wing can fold against the body.
  const g = new T.PlaneGeometry(1,1.5,9,10).translate(0.5,0,0)
  const p = g.attributes.position
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    p.setZ(i, x * (.24 * (1-x) + .28 * y + .04 * sin(y * 10)))
  }
  return g
}

function sculptBody() {
  const parts = []
  function part(geometry, tint) {
    const rgb = new T.Color(tint)
    const color = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3),3)
    for (let i=0; i<color.count; i++) color.setXYZ(i,rgb.r,rgb.g,rgb.b)
    geometry.setAttribute('color', color)
    parts.push(geometry)
  }
  const plum = 0x32134e
  part(new T.SphereGeometry(.082,8,6).scale(1,3.8,1).translate(0,-.074,.042),plum)
  part(new T.SphereGeometry(.096,8,5).translate(0,.177,.045),plum)
  part(new T.SphereGeometry(.049,8,5).scale(1,2.2,1).translate(0,.033,.112),0xffcf5f)
  for(const s of [-1,1]) {
    const tip = new T.Vector3(s*.23,.456,.06)
    const curve = new T.QuadraticBezierCurve3(
      new T.Vector3(0,.19,.04),new T.Vector3(s*.08,.45,.06),tip)
    part(new T.TubeGeometry(curve,6,.019,4),plum)
    part(new T.SphereGeometry(.033,6,4).translate(tip.x,tip.y,tip.z),0xffd669)
  }
  return mergeGeometries(parts)
}

const bodyMaterial = new T.MeshBasicMaterial({vertexColors:true})
const paint = {}
let wingShape, bodyShape

export function makeButterfly(palette='aqua') {
  const group = new T.Group()
  bodyShape ??= sculptBody()
  wingShape ??= sculptWing()
  paint[palette] ??= paintWing(colors[palette])
  const body = new T.Mesh(bodyShape, bodyMaterial)
  const right = new T.Mesh(wingShape, paint[palette])
  const left = right.clone()
  left.scale.x = -1
  group.add(left,right,body)
  function flap(time) {
    const beat = 18 * time + .9 * sin(4.5 * time)
    const fold = .44 + (.59 + .13 * sin(time*3)) * sin(beat)
    right.rotation.y = -fold
    left.rotation.y = fold
  }
  return { group, flap }
}

// Each lane is anchored to the meadow, away from the shooting line.
// Palette, horizontal position, height, distance, half wingspan, phase.
const lanes = [
  ['aqua',    .287, -.181, 3.20, .043, 1.01],
  ['amber',  -.369, -.223, 3.76, .036, 3.90],
  ['violet',  .361,  .088, 6.55, .028, 0.18],
  ['aqua',   -.390,  .021, 7.50, .022, 5.90],
  ['violet',  .188, -.263, 4.33, .021, 3.02],
]

export function createButterflies(scene, softMap) {
  const flock = lanes.map(([palette]) => makeButterfly(palette))
  for (const {group} of flock) scene.add(group)
  const light = new T.MeshBasicMaterial({
    map:softMap, transparent:true, depthWrite:false, blending:T.AdditiveBlending
  })
  const echoes = 6
  const dust = new T.InstancedMesh(new T.PlaneGeometry(1,1),light,lanes.length*echoes)
  dust.frustumCulled = false
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(dust)
  const dot = new T.Object3D()
  for (let i=0; i<lanes.length; i++) {
    const color = new T.Color(colors[lanes[i][0]][3])
    for (let j=0; j<echoes; j++) {
      dust.setColorAt(i*echoes+j,color)
    }
  }

  let startled = 5, previousHit = false
  return function update({time,dt,hit,reduced}, aspect) {
    if (hit && !previousHit) startled = 0
    previousHit = hit
    startled = reduced ? 5 : startled + dt
    const t = reduced ? 0 : time
    // A hit sends the butterflies up in a little rising arc, then back to the flowers.
    const rise = startled < 1.6 ? sin(Math.PI * Math.sqrt(startled/1.6)) : 0
    dust.visible = !reduced
    light.opacity = .46 + .12*rise
    const narrow = Math.min(1,aspect)
    const inset = T.MathUtils.smoothstep(aspect,1.05,1.55)
    const visibleCount = aspect > .88 ? lanes.length : aspect > .52 ? 3 : 2
    let active = 0
    for (let i=0; i<lanes.length; i++) {
      const [,x,y,d,r,offset] = lanes[i]
      const { group,flap } = flock[i]
      group.visible = i < visibleCount
      if (!group.visible) continue
      const cycle = offset + t*(.85 + .082*i)
      const depth = d*(1+.11*sin(cycle*.97))
      const side = Math.sign(x)
      const px = x*aspect + narrow*(.062*sin(cycle) + .022*cos(2.36*cycle) + .045*rise*side)
      // On narrow screens the target can reach the sides. Move the flight
      // paths above and below that area, keeping the wings clear of the rings.
      const laneY = T.MathUtils.lerp(y > 0 ? .235 : -.256,y,inset)
      const py = laneY + .043*cos(cycle*1.53) + .018*sin(cycle*5.1) + .006*sin(cycle*9)
        + rise*(.035 + .057*inset)
      const size = r*d*Math.max(.68, narrow)
      group.position.set(px*depth,py*depth,-depth)
      group.scale.setScalar(size)
      group.rotation.set(.15+.19*sin(cycle*3.1),-.27*side+.38*cos(cycle*2),
        .18*side-.53*cos(cycle)+.21*sin(cycle*2.36),'ZXY')
      flap(reduced ? 0 : cycle + .82*rise)
      if (reduced) continue
      // One soft aura at the body and a short wake of floating sparks.
      for (let j=0; j<echoes; j++) {
        const delay = j*.085
        const sparkle = .75+.25*cos(t*5.8+j*1.9)
        const u = cycle-delay
        dot.position.copy(group.position)
        dot.position.z -= size*.6
        if (j>0) {
          dot.position.x += narrow*depth*(.062*(sin(u)-sin(cycle))+.022*(cos(2.36*u)-cos(2.36*cycle)))
          dot.position.y += depth*(.043*(cos(u*1.53)-cos(cycle*1.53))-.009*j)
        }
        dot.scale.setScalar(size*(j===0 ? 2.95 : .49*(1-j/echoes)*sparkle))
        dot.updateMatrix()
        dust.setMatrixAt(active++,dot.matrix)
      }
    }
    dust.count = active
    dust.instanceMatrix.needsUpdate = true
  }
}
