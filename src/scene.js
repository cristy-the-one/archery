import * as T from 'three'
import { createTrees } from './trees.js'
import { createTargets, radialMap, shadow } from './target.js'
import { createBow } from './bow.js'
import { arrowMesh, createEffects } from './effects.js'
import { createBalloons } from './balloons.js'
import { createButterflies } from './butterflies.js'
import { createRain } from './rain.js'

function plantGrove(scene, map) {
  const forest = createTrees()
  const plantings = [
    // seed, style, distance, x offset (fraction of height), relative size
    [9,'blossom',24,-.53,.252],
    [38,'blossom',26,.518,.207],
    [5,'shrub',22,-.55,.059],
    [13,'shrub',24,.533,.048],
    [19,'shrub',18,-.639,.087],
    [21,'shrub',19,.625,.077],
  ].map(([seed,type,d,x,s])=>{
    const tree = forest.makeTree(type, seed)
    const contact = shadow(map)
    const size = d*s
    tree.position.set(x*d,-1.62,-d)
    tree.scale.setScalar(size)
    contact.position.set(x*d,-1.6,-d)
    contact.material.opacity=.61
    contact.scale.set((type==='blossom'?1.5:3.1)*size,2.1*size,1)
    scene.add(contact,tree)
    return {tree,contact,x,d}
  })
  let lastWorld
  return (time,aspect,world) => {
    forest.update(time)
    for (const {tree,contact,x,d} of plantings) {
      tree.position.x=contact.position.x=x*d*Math.max(.76, Math.min(1.16,aspect/1.73))
      if (world!==lastWorld) {
        for(const mesh of tree.children){
          mesh.material.color.set([0xffffff,0xffdfae,0x9b9eff][world])
        }
      }
    }
    lastWorld=world
  }
}

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.autoClear=false
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(.5)),1,.03,100)
  const sun=new T.DirectionalLight(0xfff0ce,2.1)
  sun.position.set(-5,8,6)
  scene.add(sun,new T.HemisphereLight(0xffeeff,0xd990e5,1.65))
  const map=radialMap()
  const grove=plantGrove(scene,map)
  const arrow=arrowMesh(map)
  const targets=createTargets(scene,map,arrow)
  const balloons=createBalloons(scene,map)
  const butterflies=createButterflies(scene,map)
  const rain=createRain(scene)
  const effects=createEffects(scene,map,arrow)
  const bow=createBow()
  let aspect
  function resize(){
    aspect=innerWidth/innerHeight
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75, 2000 / Math.max(innerWidth,innerHeight)))
    renderer.setSize(innerWidth,innerHeight,false)
  }
  resize()
  window.addEventListener('resize',resize)
  return {
    burst:effects.burst,
    pop:balloons.pop,
    reset() {
      effects.reset()
      balloons.reset()
      targets([])
    },
    render(state) {
      const {time,level,reduced,draw,recoil,nocked,aim} = state
      const breeze=reduced ? 0 : time
      grove(breeze,aspect,level.world)
      targets(state.targets,level,breeze,reduced)
      balloons.update(state,aspect)
      rain(state,aspect)
      butterflies(state,aspect)
      effects.update(state,aspect)
      bow.update({dt:state.dt,time,draw,recoil,aimX:aim.x,aimY:aim.y,aspect,nocked,reduced,
        world:level.world,fire:level.fire,multi:level.concurrent>1})
      renderer.clear()
      renderer.render(scene,camera)
      renderer.clearDepth()
      renderer.render(bow.scene,bow.camera)
    }
  }
}
