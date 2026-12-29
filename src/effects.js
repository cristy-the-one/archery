import * as T from 'three'

const up = new T.Vector3(0,1,0)

function arrowMesh(soft) {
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

export function createEffects(scene,soft){
  const arrow=arrowMesh(soft)
  scene.add(arrow)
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
  const confetti=batch(twinkle,44,burstColors[0])
  const petals=batch(petalGeometry(),64,[0xffdfdd,0xff8cb3,0xffafca])
  const fireflies=batch(twinkle,48,[0xfff1a3,0xffffea,0xfefacd])
  const glows=batch(new T.PlaneGeometry(1,1),48,[0xffa820,0xffe132],soft)
  glows.material.blending=T.AdditiveBlending
  glows.material.opacity=.85
  const trail=batch(new T.SphereGeometry(1,6,5),16,[0xffdf89,0xfffff1,0xff99db])
  const trailPoints=[]
  const origin=new T.Vector3()
  let burstAge=2
  let burstRadius=1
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

  return {
    burst(hit,r) {
      burstAge=0
      origin.copy(hit)
      burstRadius=r
    },
    update({time,dt,shot,hit,age,level,center,scale,reduced}, aspect) {
      if(world!==level.world){
        world=level.world
        const colors=burstColors[world]
        for(const particles of [confetti,trail]){
          for(let i=0;i<particles.instanceColor.count;i++){
            particles.setColorAt(i,new T.Color(colors[i%colors.length]))
          }
          particles.instanceColor.needsUpdate=true
        }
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

      burstAge+=dt
      confetti.visible=burstAge<.85 && !reduced
      if(confetti.visible){
        const p=burstAge/.85
        for(let i=0;i<confetti.count;i++){
          const a=i*2.4
          const r=burstRadius*(.4+seeds[i].y*2.5)*Math.sqrt(p)
          dummy.rotation.set(0,0,a+p*4)
          put(confetti,i,origin.x+r*Math.cos(a),
            origin.y+r*Math.sin(a)+burstRadius*(p-1.6*p*p),origin.z+r*.51+.1,
            burstRadius*(.04+seeds[i].x*.115)*(1-p*p))
        }
        confetti.instanceMatrix.needsUpdate=true
      }

      arrow.visible=!!shot && shot.time>0
      trail.visible=!!shot && (!shot.impact || shot.impact.type==='miss')
      if(!shot){ trailPoints.length=0; return }
      arrow.position.copy(shot.position)
      arrow.quaternion.setFromUnitVectors(up,shot.direction)
      arrow.scale.setScalar(!hit && shot.impact ? Math.min(1,(.38-age)*6) : scale)
      if(hit && shot.impact){
        arrow.position.x=center.x+shot.relative.x*scale
        arrow.position.y=center.y+shot.relative.y*scale
      }
      if(trail.visible){
        // Ease the near-camera tip off the hand rest into the sight line.
        const d=-shot.position.z
        const ease=Math.exp(-d*.8)
        arrow.position.y-=.13*ease
        arrow.position.x-=.065*ease
        trailPoints.unshift(arrow.position.clone())
        trailPoints.length=Math.min(trailPoints.length,16)
        dummy.rotation.set(0,0,0)
        trail.count=trailPoints.length
        trailPoints.forEach(({x,y,z},i)=>put(trail,i,x,y,z,.027*(1-i/16)))
        trail.instanceMatrix.needsUpdate=true
      }
    }
  }
}
