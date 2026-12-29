import * as T from 'three'
import { GROUND_Y } from './physics.js'

// Sun showers. A tapered droplet and its splash share the same landing point.
// All distances are in metres, so nearer streaks move faster across the view.
function waterTexture(splash) {
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const c=tile.getContext('2d')
  if(splash){
    c.strokeStyle='#e3faff'
    c.lineWidth=4
    c.beginPath()
    c.arc(64,64,59,0,Math.PI*2)
    c.stroke()
    c.strokeStyle='#a1f2ffaa'
    c.beginPath()
    c.arc(64,64,39,.2,Math.PI*1.72)
    c.stroke()
  } else {
    const grad=c.createLinearGradient(0,0,0,128)
    grad.addColorStop(0,'#83deff00')
    grad.addColorStop(.49,'#98eaffc5')
    grad.addColorStop(.84,'#f4ffff')
    grad.addColorStop(1,'#73dbea9c')
    c.fillStyle=grad
    c.beginPath()
    c.moveTo(64,0)
    c.quadraticCurveTo(13,93,13,112)
    c.bezierCurveTo(13,131,115,131,115,112)
    c.quadraticCurveTo(115,93,64,0)
    c.fill()
    c.beginPath()
    c.ellipse(39,108,14,9,0,0,Math.PI*2)
    c.fillStyle='#ffffff'
    c.fill()
  }
  const map=new T.CanvasTexture(tile)
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function createRain(scene){
  const count=390
  const stamp=new T.Object3D()
  const batch=splash=>{
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),
      new T.MeshBasicMaterial({
        transparent:true, depthWrite:false, map:waterTexture(splash),
        opacity:splash ? .85 : .81,
        blending:splash ? T.AdditiveBlending : T.NormalBlending
      }), count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.renderOrder=splash?1:2
    scene.add(mesh)
    return mesh
  }
  const drops=batch(false), ripples=batch(true)
  const seeds=Array.from({length:count},(_,i)=>({
    depth:3.4+19*((i*.75487766)%1),
    u:((i*.61803399)%1)-.5,
    offset:((i+1)*.4347451)%1,
    size:.67+.6*((i*.1283712)%1)
  }))
  return function updateRain({time,level,reduced}, aspect){
    drops.visible=ripples.visible=!!level.rain && !reduced
    if(!drops.visible)return
    let falling=0, splashing=0
    const drift=.65+level.wind.x*.37
    for(const {depth:d,u,offset,size} of seeds){
      const speed=7.8*size
      const fall=(.56*d-GROUND_Y)/speed
      const cycle=fall+.34
      const local=(time+offset*cycle)%cycle
      const landX=u*d*aspect*1.1
      if(local<fall){
        const y=GROUND_Y+(fall-local)*speed
        // Keep the center of the shooting lane clear.
        const x=landX-(fall-local)*drift
        if(Math.abs(x)<.14*d && Math.abs(y)<.17*d && size<1.14)continue
        stamp.rotation.set(0,0,Math.atan2(drift,speed))
        stamp.position.set(x,y,-d)
        stamp.scale.set(.016+.0021*d,.063+size*.134,1)
        stamp.updateMatrix()
        drops.setMatrixAt(falling++,stamp.matrix)
      } else {
        const f=(local-fall)/.34
        stamp.rotation.set(-Math.PI/2,0,0)
        stamp.position.set(landX,GROUND_Y,-d)
        stamp.scale.setScalar((.06+.35*f)*size)
        stamp.updateMatrix()
        ripples.setMatrixAt(splashing,stamp.matrix)
        ripples.setColorAt(splashing++,color.setScalar(1-f**4))
      }
    }
    drops.count=falling
    ripples.count=splashing
    drops.instanceMatrix.needsUpdate=ripples.instanceMatrix.needsUpdate=true
    if(splashing)ripples.instanceColor.needsUpdate=true
  }
}

const color = new T.Color()
