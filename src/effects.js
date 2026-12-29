import * as T from 'three'
import { createFlame } from './flame.js'
import { STEP } from './physics.js'

const up = new T.Vector3(0,1,0)
const maxShots=6, trailLength=20, sparksPerHit=44

export function arrowMesh(soft) {
  const mesh = new T.Group()
  function part(geometry,material,y) {
    const m = new T.Mesh(geometry,material)
    m.position.y=y
    mesh.add(m)
    return m
  }
  const gold = new T.MeshBasicMaterial({color:0xffdd71})
  const purple = new T.MeshStandardMaterial({color:0x68286f})
  const pink = new T.MeshBasicMaterial({color:0xff77c7})
  part(new T.CylinderGeometry(.013,.013,.73,10),purple,-.395)
  part(new T.ConeGeometry(.049,.1,6),gold,-.05)
  for(const y of [-.11,-.54,-.74]) part(new T.CylinderGeometry(.016,.016,.03,8),gold,y)
  for(const s of [-1,1]){
    const f=part(new T.OctahedronGeometry(.05),pink,-.666)
    f.position.x=.03*s
    f.scale.set(1,2.4,.28)
    f.rotation.z=.38*s
  }
  const halo=new T.Sprite(new T.SpriteMaterial({
    map:soft,transparent:true,opacity:.75,color:0xffd24b,blending:T.AdditiveBlending,depthWrite:false
  }))
  halo.scale.setScalar(.32)
  mesh.add(halo)
  return mesh
}

function sparkGeometry() {
  const path = new T.Shape()
  path.moveTo(0,1)
  path.quadraticCurveTo(.12,.13,.8,0)
  path.quadraticCurveTo(.12,-.13,0,-1)
  path.quadraticCurveTo(-.12,-.13,-.8,0)
  path.quadraticCurveTo(-.12,.13,0,1)
  return new T.ShapeGeometry(path,4)
}

function petalGeometry() {
  const path=new T.Shape()
  path.moveTo(0,-1)
  path.bezierCurveTo(-1.75,0,-.55,1.66,0,.84)
  path.bezierCurveTo(.55,1.66,1.75,0,0,-1)
  const g=new T.ShapeGeometry(path,6)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++) p.setZ(i,.42*p.getX(i)**2+.32*p.getY(i)**2)
  g.computeVertexNormals()
  return g
}

export function createEffects(scene,soft,prototype){
  const dummy=new T.Object3D()
  function batch(geometry,count,colors,map=null){
    const material=new T.MeshBasicMaterial({map, side:T.DoubleSide,transparent:!!map,depthWrite:!map})
    const list=new T.InstancedMesh(geometry,material,count)
    for(let i=0;i<count;i++) list.setColorAt(i,new T.Color(colors[i%colors.length]))
    list.frustumCulled=false
    list.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(list)
    return list
  }
  const twinkle=sparkGeometry()
  const burstColors=[
    [0xffd945,0xff89b6,0xfff8b6,0xffffff,0x83ffed],
    [0xff982e,0xffd040,0xfff587,0xffffff,0xff8653],
    [0xba98ff,0x87ffef,0xd4e7ff,0xffffff,0xff8aff],
  ]
  let world
  // Keep each hit alive for its full animation, even if a volley hits all
  // three targets in one frame. All sparks still use a single draw call.
  const bursts=Array.from({length:3},()=>({age:1,origin:new T.Vector3(),radius:1}))
  let nextBurst=0
  const confetti=batch(twinkle,sparksPerHit*bursts.length,burstColors[0])
  const petals=batch(petalGeometry(),64,[0xffdfdd,0xff8cb3,0xffafca])
  const fireflies=batch(twinkle,48,[0xfff1a3,0xffffea,0xfefacd])
  const glows=batch(new T.PlaneGeometry(1,1),48,[0xffa820,0xffe132],soft)
  glows.material.blending=T.AdditiveBlending
  glows.material.opacity=.85
  const capacity=maxShots*trailLength
  const trail=batch(new T.SphereGeometry(1,6,5),capacity,[0xffdf89,0xfffff1,0xff99db])
  const blaze=batch(new T.PlaneGeometry(1,1),capacity,[0xff531e,0xff4764],soft)
  blaze.material.blending=T.AdditiveBlending
  blaze.material.opacity=.25
  const embers=batch(twinkle,capacity,[0xffba39,0xfff8b6,0xff6a4f])
  // Pool the render objects. A shot keeps its trail if it moves between
  // state.shot and state.others as a new arrow leaves the bow.
  const slots=Array.from({length:maxShots},(_,index)=>{
    const arrow=prototype.clone()
    scene.add(arrow)
    return {
      arrow,flame:createFlame(scene),shot:null,
      path:Array.from({length:trailLength},()=>new T.Vector3()),
      count:0,sampleTime:0,offset:index*.46,
    }
  })
  let lastTime
  const seeds=Array.from({length:64},(_,i)=>({
    x:(i*.618033+.1)%1,y:(i*.37113+.51)%1,d:2+(i*3.393)%19
  }))
  function put(set,i,x,y,z,size){
    dummy.position.set(x,y,z)
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    set.setMatrixAt(i,dummy.matrix)
  }

  function drawShot(slot,state,t) {
    const {arrow,shot,flame,path}=slot
    const {level,reduced}=state
    const size=shot?.impact ? T.MathUtils.clamp((.38-(shot.age??state.age??0))*6,0,1) : 1
    arrow.visible=!!shot && shot.time>0 && size>0
    if(!arrow.visible){
      flame(null,0)
      return
    }
    const d=-shot.position.z
    // The physics origin is at the eye. Bound the near-field angular size so
    // the real-length shaft cannot clip the camera during the handoff.
    arrow.scale.setScalar(size*Math.min(1,d/2.7))
    arrow.position.copy(shot.position)
    arrow.quaternion.setFromUnitVectors(up,shot.direction)
    const airborne=!shot.impact || shot.impact.type==='miss'
    const burn=level.fire && airborne
    let angle=0
    if(airborne){
      // Ease the near-camera tip off the hand rest into the sight line.
      const ease=d*Math.exp(-d)
      arrow.position.y-=.245*ease
      arrow.position.x-=.18*ease
      if(burn && !reduced){
        // Stream against the projected tip velocity (including the derivative
        // of the near-camera offset). The wake naturally turns at the apex.
        const {x,y,z}=shot.velocity
        const dx=(shot.position.x/d-.18*ease)*-z-x
        const dy=(shot.position.y/d-.245*ease)*-z-y
        angle=Math.atan2(-dx,dy)
      }
    }
    // Let the hot core curl just in front of the metal cone.
    flame(arrow.position,burn?Math.min(.4,d*.055)*size:0,t+slot.offset,reduced,angle,.94)
    if(!airborne || reduced)return

    // Sample by simulation time, so slow motion keeps its luminous arc
    // and a repeated frame never creates extra sparks at the same spot.
    const steps=slot.count?Math.round((shot.time-slot.sampleTime)/STEP):1
    if(steps>0){
      slot.count=Math.min(trailLength,slot.count+steps)
      for(let j=slot.count-1;j>=steps;j--)path[j].copy(path[j-steps])
      for(let j=1;j<Math.min(steps,slot.count);j++)path[j].lerpVectors(arrow.position,path[0],j/steps)
      path[0].copy(arrow.position)
      slot.sampleTime=shot.time
    }
    for(let i=0;i<slot.count;i++){
      const {x,y,z}=path[i]
      const fade=1-i/trailLength
      const radius=Math.min(.005*-z,.031)*fade*size
      dummy.rotation.set(0,0,0)
      put(trail,trail.count++,x,y,z,radius)
      if(burn){
        const w=Math.min(.025*-z,.15)*size
        const a=i*2.39+t*5+slot.offset
        put(blaze,blaze.count++,x,y,z,w*fade*2.5)
        dummy.rotation.z=a
        put(embers,embers.count++,x+w*Math.sin(a),y+w*(Math.cos(a)+1.2-2*fade),z,radius*.69)
      }
    }
  }

  return {
    burst(hit,radius) {
      const burst=bursts[nextBurst]
      nextBurst=(nextBurst+1)%bursts.length
      burst.age=0
      burst.origin.copy(hit)
      burst.radius=radius
    },
    reset() {
      for(const burst of bursts)burst.age=1
      for(const slot of slots){
        slot.shot=null
        slot.arrow.visible=false
        slot.flame(null,0)
      }
      trail.visible=blaze.visible=embers.visible=confetti.visible=false
      lastTime=undefined
    },
    update(state, aspect) {
      const {time,dt,shot,others=[],level,reduced}=state
      if(world!==level.world){
        world=level.world
        const colors=burstColors[world]
        for(let i=0;i<confetti.instanceColor.count;i++){
          confetti.setColorAt(i,new T.Color(colors[i%colors.length]))
        }
        confetti.instanceColor.needsUpdate=true
        petals.material.color.set([0xffffff,0xffc553,0xb588ff][world])
      }
      const t=reduced ? 1 : time
      if(t!==lastTime){
        lastTime=t
        for(let i=0;i<petals.count;i++){
          const {x,y,d}=seeds[i]
          const u=((x*10 + t*(.022+level.wind.x*.008) + .041*Math.sin(t*.75+i))%1+1)%1
          const v=(y+t*(.055+.065*x))%1
          const size=(.003+.005*y)*d
          dummy.rotation.set(t*1.7+i,Math.cos(t*2+i),t*1.5+i*2)
          put(petals,i,(u-.5)*d*aspect*1.1,(.5-v)*d*1.08,-d,size)
        }
        petals.instanceMatrix.needsUpdate=true
        for(let i=0;i<fireflies.count;i++){
          const {x,y,d}=seeds[63-i]
          const px=(x-.5+.026*Math.sin(i+t*.56))*aspect*d
          const py=(.46-y*.9+.022*Math.sin(t*.74+i))*d
          const size=d*(.002+.004*x)*(.6+.4*Math.sin(i*3+t*2))
          dummy.rotation.set(0,0,.25*Math.sin(t*1.3+i))
          put(fireflies,i,px,py,-d,size)
          put(glows,i,px,py,-d,size*7)
        }
        glows.instanceMatrix.needsUpdate=fireflies.instanceMatrix.needsUpdate=true
      }

      confetti.count=0
      for(const burst of bursts){
        burst.age+=dt
        if(burst.age>=.85 || reduced)continue
        const {origin,radius}=burst
        const p=burst.age/.85
        for(let i=0;i<sparksPerHit;i++){
          const a=i*2.4
          const r=radius*(.4+seeds[i].y*2.5)*Math.sqrt(p)
          dummy.rotation.set(0,0,a+p*4)
          put(confetti,confetti.count++,origin.x+r*Math.cos(a),
            origin.y+r*Math.sin(a)+radius*(p-1.6*p*p),origin.z+r*.51+.1,
            radius*(.04+seeds[i].x*.115)*(1-p*p))
        }
      }
      confetti.visible=confetti.count>0
      if(confetti.visible)confetti.instanceMatrix.needsUpdate=true

      for(const slot of slots){
        if(slot.shot!==shot && !others.includes(slot.shot))slot.shot=null
      }
      for(const current of [shot,...others]){
        if(!current || slots.some(slot=>slot.shot===current))continue
        const slot=slots.find(item=>!item.shot)
        if(!slot)break
        slot.shot=current
        slot.count=0
      }
      trail.count=blaze.count=embers.count=0
      for(const slot of slots)drawShot(slot,state,t)
      for(const batch of [trail,blaze,embers]){
        batch.visible=batch.count>0
        if(batch.visible)batch.instanceMatrix.needsUpdate=true
      }
    }
  }
}
