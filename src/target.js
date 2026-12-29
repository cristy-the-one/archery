import * as T from 'three'
import { createCrystal, createWeb } from './target-art.js'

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

const ice=['#f9ffff','#74faff','#fff','#417deb','#9bffff']
function snowFace(c) {
  c.fillStyle='#fff'
  c.fillRect(0,0,1024,1024)
  c.translate(512,512)
  const lake=['#2273dc','#29caee','#1959ca']
  const frost=['#fff','#e5fffe','#adebff']
  for(const [r,colors] of [[512,'#223987'],[504,ice],[483,'#3654b8'],[442,ice],
      [429,lake],[346,frost],[261,lake],[177,frost]])disk(c,r,colors)
  for(let i=0;i<24;i++){
    c.rotate(Math.PI/12)
    c.beginPath()
    c.moveTo(-2,-498)
    c.lineTo(129,-481)
    c.lineTo(4,-135)
    c.fillStyle=i%2?'#ffffff4d':'#3568ce3a'
    c.fill()
    if(i%3===0) {
      c.beginPath()
      for(let arm=0;arm<6;arm++){
        c.save()
        c.translate(0,-441)
        c.rotate(arm*Math.PI/3)
        c.moveTo(0,0); c.lineTo(0,-61)
        c.moveTo(-18,-45); c.lineTo(0,-29); c.lineTo(18,-45)
        c.restore()
      }
      c.lineCap='round'
      c.strokeStyle='#e7ffff'
      c.lineWidth=10
      c.stroke()
    }else{
      c.save()
      c.translate(0,-461)
      disk(c,12,'#b4ffff')
      c.restore()
    }
  }
  disk(c,114,'#2252b0')
  disk(c,105,gold)
  disk(c,91,['#ffbd12','#ff7427'])
  star(c,0,0,78)
}

// Feather vanes share a single hand-drawn atlas on the two hinged wings.
function wing(c,frozen=false) {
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
    c.strokeStyle=frozen?'#24468d':'#934356'
    c.lineWidth=15
    c.stroke(path)
    c.strokeStyle=gradient(c,frozen?ice:gold,[30,60,130,214])
    c.lineWidth=10
    c.stroke(path)
    c.fillStyle=gradient(c,frozen?['#756bdb','#70dcfa','#cbffff','#fff']:['#bd8be8','#fad0f1','#fff8ee','#fffffe'],[45,171,126+i*16,112-i*20])
    c.fill(path)
  }
  c.save()
  c.translate(46,145)
  disk(c,39,frozen?'#334bba':'#b9554a')
  disk(c,35,frozen?ice:gold)
  disk(c,26,frozen?['#c8ffff','#456cec','#362996']:['#ffc9df','#ff68a0','#b22069'])
  disk(c,21,frozen?['#404edf','#5aefff']:['#e43186','#ff86ab'])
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

const up=new T.Vector3(0,1,0)

// Each target keeps its own hinges, embedded arrow and breakable parts.
// The painted faces and static meshes are shared across the whole range.
export function createTargets(scene,soft,arrow){
  const shared={
    arrow, shade:shadow(soft),
    side:new T.Mesh(new T.CylinderGeometry(.98,.96,.19,80),new T.MeshStandardMaterial({color:0xb15b3c})),
    plate:new T.Mesh(new T.CircleGeometry(1,96),new T.MeshBasicMaterial({map:texture(1024,1024,face)})),
    edge:new T.Mesh(new T.TorusGeometry(.973,.026,10,96),new T.MeshStandardMaterial({
      color:0xffbc40,roughness:.29,metalness:.26
    })),
    wing:new T.PlaneGeometry(1.09,1.09),
    feathers:texture(512,512,wing),
  }
  const slots=[]
  return function updateTargets(targets,level,time,reduced){
    for(const slot of slots)if(slot)slot.root.visible=false
    for(const target of targets){
      const slot=slots[target.id]??=createSlot(scene,shared)
      slot.root.visible=true
      slot.update(target,level,time,reduced)
    }
  }
}

function createSlot(scene,shared){
  const root=new T.Group()
  const group=new T.Group()
  const shade=shared.shade.clone()
  shade.material=shared.shade.material.clone()
  root.add(group,shade)
  scene.add(root)
  const arrow=shared.arrow.clone()
  const side=shared.side.clone()
  side.rotation.x=Math.PI/2
  side.position.z=-.106
  const plate=shared.plate.clone()
  const edge=shared.edge.clone()
  edge.position.z=-.02
  group.add(side,plate,edge,arrow)
  const vanes = []
  const material = new T.MeshBasicMaterial({
    map:shared.feathers,transparent:true,side:T.DoubleSide,depthWrite:false,alphaTest:.02
  })
  for(const sign of [-1,1]){
    const hinge=new T.Group()
    hinge.position.set(.9*sign,.04,-.11)
    const vane=new T.Mesh(shared.wing,material)
    vane.position.set(.47,.1,0)
    hinge.scale.x=sign
    hinge.add(vane)
    group.add(hinge)
    vanes.push(hinge)
  }

  let web,crystal
  function update({id,center:{x,y},scale,age,hit,arrow:shot},level,time,reduced) {
    const hitAge=hit ? age : -1
    const wingTime=time+id*.43
    const {distance:d,radius:r} = level
    const breaking=level.ice && hitAge>=0 && !reduced
    if(level.ice && !crystal){
      shared.frozenFace??=texture(1024,1024,snowFace)
      shared.frozenWings??=texture(512,512,c=>wing(c,true))
      crystal=createCrystal(group,shared.frozenFace)
    }
    if(level.web && !web)web=createWeb(group,(...args)=>shared.silk??=texture(...args))
    web?.(!!level.web,wingTime,hitAge,scale,reduced)
    crystal?.(!!level.ice,reduced?-1:hitAge,r)
    plate.visible=side.visible=edge.visible=!level.ice
    material.map=level.ice?shared.frozenWings:shared.feathers
    material.opacity=breaking?1-T.MathUtils.smoothstep(hitAge,0,.32):1
    group.position.set(x,y,-d)
    group.scale.setScalar(r*(breaking?1:scale))
    group.rotation.x=hitAge>=0 && !breaking && !reduced ? Math.sin(hitAge*20)*Math.exp(-5*hitAge)*.4 : 0
    // The local contact point follows both the recoil and the shrinking disk.
    arrow.visible=hit && !!shot && (!breaking || age<.2)
    if(arrow.visible){
      arrow.position.set(shot.relative.x/r,shot.relative.y/r,0)
      arrow.scale.setScalar((breaking?1-T.MathUtils.smoothstep(age,.1,.2):1)/r)
      arrow.quaternion.setFromUnitVectors(up,shot.direction)
    }
    shade.position.set(x,-1.6,-d)
    shade.material.opacity=.44*material.opacity
    shade.scale.set(3.2*r*scale,2*r*scale,1)
    for (const hinge of vanes){
      hinge.rotation.z=.08+(level.web ? .065 : .21)*Math.sin(wingTime*4.3)
      // Sweep both wings back so neither can pass over a nearby bullseye.
      hinge.rotation.y=hinge.scale.x*(.19+.14*Math.cos(wingTime*4.3))
    }
  }
  return {root,update}
}
