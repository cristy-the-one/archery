import { advanceShot, createShot } from './physics.js'

export const rapidInterval = .235
export const slowFactor = .3

// Keep the clock for each shot independent. The disk, however, has a single
// position at a given moment, even when several arrows are in the air.
export class Volley {
  arrows = []
  cooldown = 0
  missed = 0

  get flying() { return this.arrows.length > 0 }

  clear(){
    this.arrows.length=0
    this.cooldown=0
  }

  launch(plan, wind, rapid){
    if(this.cooldown>0 || this.arrows.length>=6 || (this.flying && !rapid))return false
    this.arrows.push(createShot(plan.direction, plan.power, wind))
    this.cooldown=rapid ? rapidInterval : 0
    return true
  }

  // centerAt takes seconds from the start of this frame. Account for the
  // fraction of a physics tick still in each arrow's accumulator.
  advance(dt, level, centerAt){
    this.missed=0
    this.cooldown=Math.max(0,this.cooldown-dt)
    let winner, lastMiss, count=0
    for(const arrow of this.arrows){
      const start=arrow.time+arrow.remainder
      const contact=advanceShot(arrow,dt,{
        distance:level.distance, radius:level.radius,
        centerAt:t=>centerAt(t-start)
      })
      if(!contact){
        this.arrows[count++]=arrow
        continue
      }
      const elapsed=contact.time-start
      if(contact.type==='hit'){
        if(!winner || elapsed<winner.elapsed)winner={arrow,elapsed}
      } else {
        this.missed++
        lastMiss={arrow,elapsed}
      }
    }
    // A volley can earn only one star. It's spent when the target breaks.
    if(winner)this.clear()
    else this.arrows.length=count
    return winner || (!count && lastMiss) || null
  }
}
