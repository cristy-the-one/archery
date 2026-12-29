import * as T from 'three'
import { makeButterfly } from './butterflies.js'

const { sin, cos, PI } = Math
const { smoothstep } = T.MathUtils

// Each wedge has its own cut surfaces. The front UVs form a continuous
// bullseye at rest, then the same pieces tumble independently under gravity.
export function createCrystal(parent, map) {
  const vertices=[], colors=[], uv=[], pieces=[]
  const p=(x,y,z=0)=>new T.Vector3(x,y,z)
  function facet(a,b,c,tint) {
    const color=new T.Color(tint ?? 0xffffff)
    for (const point of [a,b,c]) {
      vertices.push(point.x,point.y,point.z)
      colors.push(color.r,color.g,color.b)
      // The white corner of the texture gives the cut edges pure vertex colour.
      if (tint) uv.push(.01,.99)
      else uv.push(.5+.5*point.x,.5+.5*point.y)
    }
  }
  function register(center) {
    const i=pieces.length
    const speed=2.3+sin(i*7.7)
    pieces.push({
      first:pieces.at(-1)?.end ?? 0, end:vertices.length/3, center,
      velocity:p(center.x*speed+.54*sin(i*3),center.y*speed+1.6,.6+1.7*cos(i*4.4)),
      spin:p(7*sin(i*3.1),9*cos(i*2.7),4*sin(i*1.1)),
    })
  }
  function wedge(a,b,c) {
    const center=p().add(a).add(b).add(c).multiplyScalar(1/3)
    const back=center.clone()
    back.z=-.19
    facet(a,b,c)
    // Recess the cut surfaces slightly to avoid flickering at grazing angles.
    const [u,v,w]=[a,b,c].map(({x,y})=>p(x,y,-.012))
    facet(u,w,back,0x459cef)
    facet(w,v,back,0x98feff)
    facet(v,u,back,0xf2ffff)
    register(center)
  }
  const outer=[], inner=[]
  for(let i=0;i<24;i++){
    const angle=i*PI/12
    const point=p(cos(angle),sin(angle))
    outer.push(point)
    if(i%2===0) inner.push(point.clone().multiplyScalar(.4+.14*sin(i*5)))
  }
  for(let i=0;i<12;i++){
    const a=inner[i], b=inner[(i+1)%12], mid=outer[2*i+1]
    wedge(a,b,p(.09,-.05))
    wedge(a,outer[2*i],mid)
    wedge(a,mid,b)
    wedge(b,mid,outer[(2*i+2)%24])
  }
  // Crown of ice crystals and a fringe of tapering icicles.
  function spike(x,y,dx,dy,w) {
    const tip=p(x+dx,y+dy,-.03), gem=p(x+dx*.39,y+dy*.39,.04)
    const a=p(x-w,y,-.04), b=p(x+w,y,-.04)
    const l=p(x+.58*dx-w*.76,y+.58*dy,-.08)
    const r=p(x+.52*dx+w*.76,y+.52*dy,-.08)
    facet(l,gem,tip,0xf5ffff)
    facet(l,gem,a,0x8beefc)
    facet(r,tip,gem,0x5bcdf7)
    facet(r,gem,b,0x5388ed)
    facet(a,b,gem,0x405ec4)
    facet(a,b,tip,0x8edfff)
    register(gem)
  }
  for(let i=-2;i<=2;i++) spike(.208*i,.94-.032*i*i,.118*i,.52-.092*Math.abs(i),.139)
  for(let i=-4;i<=4;i++) spike(.18*i,-Math.sqrt(1-(i*.18)**2)+.04,0,-.22-.085*cos(4*i+1),.1)

  const geometry=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  const crystal=new T.Mesh(geometry,new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide}))
  crystal.frustumCulled=false
  parent.add(crystal)
  const point=p(), rotation=new T.Euler(), matrix=new T.Matrix4()
  let last=0
  return function update(enabled, age, radius) {
    crystal.visible=enabled && age<.87
    const t=Math.max(0,age)
    if(!crystal.visible || t===last)return
    last=t
    const size=1-smoothstep(t,.23,.87)
    for(const {first,end,center,velocity,spin} of pieces){
      rotation.set(spin.x*t,spin.y*t,spin.z*t)
      matrix.makeRotationFromEuler(rotation)
      for(let i=first;i<end;i++){
        point.fromArray(vertices,i*3).sub(center).multiplyScalar(size)
          .applyMatrix4(matrix).add(center).addScaledVector(velocity,t)
        point.y-=4.905*t*t/radius
        position.setXYZ(i,point.x,point.y,point.z)
      }
    }
    position.needsUpdate=true
  }
}

function silk(c) {
  // A fan of anchored threads, with curved connectors that sag toward the hub.
  c.translate(355,297)
  const anchors=[[-302,32],[-254,-129],[-157,-231],[12,-258],[151,-191],
    [241,-65],[254,90],[137,180],[53,285],[-114,279],[-202,165]]
  const lines=new Path2D()
  const drops=[]
  for(let i=0;i<anchors.length;i++) {
    const [x,y]=anchors[i], [u,v]=anchors[(i+1)%anchors.length]
    lines.moveTo(0,0)
    lines.lineTo(x,y)
    for(let j=1;j<=4;j++){
      const r=j/4
      lines.moveTo(x*r,y*r)
      lines.quadraticCurveTo(.4*(x+u)*r,.4*(y+v)*r,u*r,v*r)
      if((j+2*i)%3===0)drops.push([x*r,y*r])
    }
  }
  for(const [color,width] of [['#291555a0',11],['#a8e7ff',5],['#ffffff',3]]){
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke(lines)
  }
  drops.forEach(([x,y],i)=>{
    const radius=7+4*(i%3)
    const pearl=c.createRadialGradient(x-.35*radius,y-.3*radius,0,x,y,radius)
    pearl.addColorStop(0,'white')
    pearl.addColorStop(.55,'#8eeeff')
    pearl.addColorStop(.94,'#735edb')
    c.fillStyle=pearl
    c.beginPath()
    c.arc(x,y,radius,0,PI*2)
    c.fill()
    c.stroke()
  })
}

export function createWeb(parent,texture) {
  const material=new T.MeshBasicMaterial({
    map:texture(640,640,silk),transparent:true,depthWrite:false,side:T.DoubleSide,
  })
  const right=new T.Mesh(new T.PlaneGeometry(1.95,1.95),material)
  const left=right.clone()
  left.scale.set(-.83,.77,1)
  left.rotation.z=.53
  const {group:friend,flap}=makeButterfly('aqua')
  parent.add(right,left,friend)
  return function update(enabled,time,age,scale,reduced) {
    const t=Math.max(0,age)
    right.visible=left.visible=enabled && t<.34 && !(reduced && age>=0)
    friend.visible=enabled && t<.89 && !(reduced && age>=0)
    if(!enabled)return
    material.opacity=1-smoothstep(t,.015,.34)
    right.position.set(1.185+t,.46-4*t*t,.06)
    left.position.set(-1.24-t,-.19-3*t*t,.055)
    // Keep the freed butterfly aloft when the target itself shrinks away.
    const fly=t>0?1/Math.max(.05,scale):1
    friend.position.set((1.36+1.75*t)*fly,(.6+1.42*t+.24*sin(t*9))*fly,.22)
    friend.scale.setScalar(.38*fly*(1-smoothstep(t,.52,.89)))
    friend.rotation.z=.32-.83*smoothstep(t,0,.4)
    flap(age<0?.03*sin(time*4):time)
  }
}
