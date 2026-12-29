import { centerAt, goal, pointsFor } from './levels.js'

const kinds=['rainbow','frost','sparkle']
const stationaryKinds=['rainbow','sparkle']
const duration={rainbow:9,frost:6,sparkle:12}
const clamp=t=>Math.max(0,Math.min(1,t))

// Old saves only knew the number of stars, so map them onto the first
// disks. New saves also record which of the three were hit, in any order.
export function clearedIds(hits,ids){
  const valid=Array.isArray(ids) && ids.length===hits && new Set(ids).size===hits &&
    ids.every(i=>Number.isInteger(i) && i>=0 && i<goal)
  return valid ? ids.slice() : Array.from({length:hits},(_,i)=>i)
}

export class Field {
  phase=0
  charms={rainbow:0,frost:0,sparkle:0}
  hits=0
  finishAge=0

  constructor(level,cleared=[]){
    this.level=level
    this.disks=Array.from({length:goal},(_,id)=>({
      id, hit:cleared.includes(id), age:2, born:1, arrow:null
    }))
    this.hits=cleared.length
    this.balloons=Array.from({length:level.concurrent===1?1:2},(_,id)=>({
      id,clock:id ? 5.2 : 2.45, cycle:id, period:id ? 11.6 : 9.8
    }))
  }
  get cleared(){return this.disks.filter(item=>item.hit).map(item=>item.id)}
  get complete(){return !this.level.endless && this.hits===goal}
  get bonuses(){
    const {rainbow,frost,sparkle}=this.charms
    return {rainbow:rainbow/duration.rainbow,frost:frost/duration.frost,sparkle:sparkle/duration.sparkle}
  }
  get ready(){
    return this.level.endless || this.disks.some(disk=>this.active(disk))
  }
  active(disk){
    return !disk.hit && disk.id<this.level.concurrent+this.hits && disk.born>=0
  }

  // The renderer, bow sight and collision test sample these same paths.
  view(aspect, reduced, rate){
    this.aspect=aspect
    this.reduced=reduced
    this.rate=rate
    const single=this.level.concurrent===1
    const ratio=single ? Math.min(1,Math.max(.5,aspect/.83)) : Math.min(1,Math.max(.34,aspect/1.26))
    this.range=ratio===1?this.level:{...this.level,radius:this.level.radius*ratio}
  }
  center(id,after=0){
    const future=this.phase+this.rate*Math.max(0,after-this.charms.frost)
    return centerAt(this.level,id,future,this.aspect)
  }
  balloon(item,after=0){
    const {id,period,cycle}=item
    const d=this.level.distance
    const local=item.clock+after
    if(local<0 || local>=period || (this.aspect<1 && id===1))return null
    const u=this.reduced ? (id?.76:.52) : local/period
    const scale=this.reduced?1:clamp(Math.min(u,1-u)*13)
    if(scale<.1)return null
    const radius=d*.056*Math.min(1,Math.max(.41,this.aspect/1.06))
    const side=id?-1:1
    // Keep an outside lane clear of the disks even on a narrow screen.
    const wide=clamp((this.aspect-1.42)/.3)
    const lane=.392-(id?.004:.043)*wide
    const x=side*d*Math.min(this.aspect,1.8)*(lane+(.019+.008*wide)*Math.sin(u*8+cycle*.91))
    const start=Math.max(-1.6+radius*.42,-.15*d)
    const y=start+u*(.29*d-start)
    const available=this.level.speed ? kinds : stationaryKinds
    return {id,x,y,kind:available[cycle%available.length],distance:d,radius,scale}
  }
  snapshot(){
    const targets=[]
    for(const disk of this.disks){
      if(disk.hit){
        if(disk.age<1)targets.push(disk)
      } else if(this.active(disk)){
        disk.center=this.center(disk.id)
        disk.scale=this.reduced?1:clamp(disk.born*5)
        targets.push(disk)
      }
    }
    const balloons=this.complete?[]:this.balloons.map(item=>this.balloon(item)).filter(Boolean)
    return {targets,balloons}
  }

  // Select the closest silhouette for a shot. The ring faces have circular
  // hit areas. The body of a balloon is slightly taller than it is wide.
  nearest(position,after){
    let best
    const check=(item,center,radius,stretch=1)=>{
      const offset=Math.hypot(center.x-position.x,(center.y-position.y)/stretch)
      const ratio=offset/radius
      if(!best || ratio<best.ratio)best={item,center,offset,ratio}
    }
    for(const disk of this.disks){
      if(this.active(disk))check(disk,this.center(disk.id,after),this.range.radius)
    }
    for(const item of this.balloons){
      const b=this.balloon(item,after)
      if(b)check(item,b,b.radius*b.scale,1.14)
    }
    return best
  }

  // The longer diagonal trip out to the side lanes adds extra drop.
  // Give a small sight correction when the reticle is on a balloon.
  sightHelp(aim,base){
    if(this.charms.rainbow>0)return 3
    if(base)return base
    const half=this.level.distance/2
    const at=this.nearest({x:aim.x*this.aspect*half,y:aim.y*half},0)
    return at?.center.kind && at.ratio<=1 ? 1 : 0
  }

  resolve(arrow){
    if(this.complete)return null
    const contact=arrow.impact
    const body=this.nearest(contact.position,0)
    if(!body || body.ratio>1 || contact.type==='ground'){
      if(contact.type==='plane')contact.type='miss'
      return {type:'miss',arrow,center:body?.center}
    }
    const {item,center,offset,ratio}=body
    contact.type='hit'
    contact.offset=offset
    if(center.kind){
      // A missed balloon will simply loop back into view. Popping one
      // starts a fresh cycle after a short gap.
      item.clock=-2.7
      item.cycle+=this.balloons.length
      this.charms[center.kind]=duration[center.kind]
      return {type:'balloon',center,points:50}
    }
    item.hit=true
    item.age=0
    item.center=center
    item.scale=1
    item.arrow=arrow
    arrow.relative={x:contact.position.x-center.x,y:contact.position.y-center.y}
    const base=pointsFor(ratio)
    this.hits++
    // In the early ranges show another target only when there is room.
    const next=this.disks[this.level.concurrent+this.hits-1]
    if(next)next.born=this.level.concurrent===1 ? -.78 : -.15
    return {type:'disk',id:item.id,arrow,center,bullseye:base===100,
      points:base*(this.charms.sparkle>0?2:1)}
  }

  advance(step,dt){
    this.phase+=this.rate*Math.max(0,step-this.charms.frost)
    for(const kind of kinds)this.charms[kind]=Math.max(0,this.charms[kind]-step)
    if(this.complete)this.finishAge+=dt
    for(const disk of this.disks){
      if(!disk.hit){
        disk.born+=dt
        continue
      }
      disk.age+=dt
      disk.scale=this.reduced?1:clamp((.93-disk.age)/.36)
      if(this.level.endless && disk.age>=1.14){
        disk.hit=false
        disk.born=0
        disk.arrow=null
      }
    }
    for(const item of this.balloons){
      if(this.reduced && item.clock>=0)continue
      item.clock+=step
      if(item.clock>=item.period){
        item.clock=-.85
        item.cycle+=this.balloons.length
      }
    }
  }
}
