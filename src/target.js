import * as T from 'three'

function texture(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function gradient(ctx, colors, coords) {
  const grad = ctx.createLinearGradient(...coords)
  colors.forEach((c,i) => grad.addColorStop(i / (colors.length-1), c))
  return grad
}

function disk(c, radius, colors) {
  c.beginPath()
  c.arc(0,0,radius,0,Math.PI*2)
  c.fillStyle = Array.isArray(colors) ? gradient(c,colors,[-radius * .25,-radius,radius * .25,radius]) : colors
  c.fill()
}

const gold = ['#fff8be','#ffcc57','#fff398','#ef902d','#ffd460']
const pink = ['#ff96ad','#ff547a','#ee325f','#ce1d59']
const white = ['#fffef1','#fff9ed','#ffe0d2']

function star(c, x,y,r,points=5) {
  c.save()
  c.translate(x,y)
  c.beginPath()
  for (let i=0;i<points*2;i++) {
    const a = i * Math.PI / points
    const l = r * (i % 2 === 0 ? 1 : (points===5 ? .55 : .32))
    c.lineTo(Math.sin(a)*l,-Math.cos(a)*l)
  }
  c.closePath()
  c.lineJoin = 'round'
  c.lineWidth = r * .18
  c.strokeStyle = '#cf6b24'
  c.stroke()
  c.fillStyle = gradient(c,['#ffffff','#fffde0','#ffed82'],[0,-r,0,r])
  c.fill()
  c.restore()
}

function face(c) {
  c.translate(512,512)
  disk(c,512,'#682942')
  disk(c,505,gold)
  disk(c,488,'#c16a3b')
  disk(c,480,['#794188','#471b54'])
  disk(c,450,gold)
  disk(c,443,'#b14b4c')
  for (let i=0;i<24;i++) {
    c.save()
    c.rotate(i*Math.PI/12)
    c.translate(0,-465)
    if(i%3===0) star(c,0,0,16,4)
    else disk(c,5.5,'#ffdea0')
    c.restore()
  }
  for(const [r, colors] of [[437,pink],[346,white],[261,pink],[177,white]]) {
    c.save()
    c.shadowBlur=12
    c.shadowColor='#90225088'
    c.shadowOffsetY=6
    disk(c,r,colors)
    c.restore()
    c.beginPath()
    c.arc(0,0,r-3,Math.PI,Math.PI*1.9)
    c.lineWidth=5
    c.strokeStyle='#ffffff75'
    c.stroke()
  }
  // Faint circular brush marks in the painted rings.
  for(let i=122;i<437;i+=2.7){
    const a = Math.sin(i)*Math.PI
    c.beginPath()
    c.arc(0,0,i,a,a+3)
    c.lineWidth=1.1
    c.strokeStyle=i%2>1 ? '#ffffff22' : '#4404300b'
    c.stroke()
  }
  disk(c,112,'#c83a5c')
  disk(c,103,gold)
  disk(c,91,['#ffb216','#ff8525'])
  star(c,0,0,78)
}

// Feather vanes share a single hand-drawn atlas on the two hinged wings.
function wing(c) {
  c.scale(2,2)
  const shapes = [
    'M18 146 Q87 148 132 188 Q118 230 27 198 Q5 194 18 146Z',
    'M14 125 Q84 133 198 127 C183 198 64 193 30 180Z',
    'M18 119 Q139 111 227 76 C223 141 134 165 44 156Z',
    'M12 122 C92 57 138 92 244 14 Q252 119 35 143Z'
  ]
  c.lineJoin='round'
  for(const [i,d] of shapes.entries()) {
    const path=new Path2D(d)
    c.strokeStyle='#934356'
    c.lineWidth=15
    c.stroke(path)
    c.strokeStyle=gradient(c,gold,[30,60,130,214])
    c.lineWidth=10
    c.stroke(path)
    c.fillStyle=gradient(c,['#bd8be8','#fad0f1','#fff8ee','#fffffe'],[45,171,126+i*16,112-i*20])
    c.fill(path)
  }
  c.save()
  c.translate(46,145)
  disk(c,39,'#b9554a')
  disk(c,35,gold)
  disk(c,26,['#ffc9df','#ff68a0','#b22069'])
  disk(c,21,['#e43186','#ff86ab'])
  star(c,-3,-5,14,4)
  c.restore()
}

export function radialMap() {
  return texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fff')
    g.addColorStop(.4,'#ffffffaa')
    g.addColorStop(.8,'#ffffff21')
    g.addColorStop(1,'#ffffff00')
    c.fillStyle=g
    c.fillRect(0,0,128,128)
  })
}

export function shadow(map) {
  const m = new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0x321042, map, transparent:true, depthWrite:false, opacity:.44
  }))
  m.rotation.x = -Math.PI/2
  return m
}

export function createTarget(scene, soft) {
  const group = new T.Group()
  scene.add(group)
  const shade=shadow(soft)
  scene.add(shade)
  const side=new T.Mesh(new T.CylinderGeometry(.98,.96,.19,80),new T.MeshStandardMaterial({color:0xb15b3c}))
  side.rotation.x=Math.PI/2
  side.position.z=-.106
  group.add(side)
  const plate=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({map:texture(1024,1024,face)}))
  group.add(plate)
  const edge=new T.Mesh(new T.TorusGeometry(.973,.026,10,96),new T.MeshStandardMaterial({
    color:0xffbc40,roughness:.29,metalness:.26
  }))
  edge.position.z=-.02
  group.add(edge)
  const vanes = []
  const material = new T.MeshBasicMaterial({
    map:texture(512,512,wing),transparent:true,side:T.DoubleSide,depthWrite:false,alphaTest:.02
  })
  const geometry=new T.PlaneGeometry(1.09,1.09)
  for(const sign of [-1,1]){
    const hinge=new T.Group()
    hinge.position.set(.9*sign,.04,-.11)
    const vane=new T.Mesh(geometry,material)
    vane.position.set(.47,.1,0)
    hinge.scale.x=sign
    hinge.add(vane)
    group.add(hinge)
    vanes.push(hinge)
  }

  return function updateTarget({x,y},level,time,scale,hitAge) {
    const {distance:d,radius:r} = level
    group.position.set(x,y,-d)
    group.scale.setScalar(r*scale)
    group.rotation.x=hitAge>=0 ? Math.sin(hitAge*20)*Math.exp(-5*hitAge)*.4 : 0
    shade.position.set(x,-1.6,-d)
    shade.scale.set(3.2*r*scale,2*r*scale,1)
    for (const hinge of vanes){
      hinge.rotation.z=.08+.21*Math.sin(time*4.3)
      hinge.rotation.y=.19+.14*Math.cos(time*4.3)
    }
  }
}
