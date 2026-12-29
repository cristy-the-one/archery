import { advanceToPlane, createShot } from './physics.js'

export const rapidInterval = .235
export const slowFactor = .3

export class Volley {
  arrows = []
  cooldown = 0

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

  // Events are sorted by crossing time, not launch order. Removing a popped
  // balloon or shattered disk never cancels arrows flying to another target.
  advance(dt, distance){
    this.cooldown=Math.max(0,this.cooldown-dt)
    const crossings=[]
    let count=0
    for(const arrow of this.arrows){
      const start=arrow.time+arrow.remainder
      const contact=advanceToPlane(arrow,dt,distance)
      if(contact)crossings.push({arrow,elapsed:contact.time-start})
      else this.arrows[count++]=arrow
    }
    this.arrows.length=count
    return crossings.sort((a,b)=>a.elapsed-b.elapsed)
  }
}
