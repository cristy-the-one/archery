import test from 'node:test'
import assert from 'node:assert/strict'
import { centerAt, prepareShot, assistLevel, pointsFor, levels, goal } from '../src/levels.js'
import { createShot, advanceShot, GROUND_Y } from '../src/physics.js'

test('each range gets farther, the apparent disk gets smaller, and wind follows motion', () => {
  for (let i=1; i<levels.length; i++) {
    const a=levels[i-1], b=levels[i]
    assert.ok(b.distance>a.distance)
    assert.ok(b.radius/b.distance<a.radius/a.distance)
    if (b.wind.x) assert.ok(a.sway)
  }
  assert.equal(levels[0].sway+levels[1].sway,0)
})

test('all 27 target centers stay reachable on wide and narrow screens', () => {
  for(const level of levels) for(const aspect of [2.4,1.3,.46]){
    for(let i=0;i<goal;i++) for(let phase=0;phase<12;phase+=.1){
      const {x,y}=centerAt(level,i,phase,aspect)
      assert.ok(Math.abs(x)<.46*aspect*level.distance)
      assert.ok(y-level.radius>GROUND_Y)
      assert.ok(y+level.radius<level.distance*.32)
    }
  }
})

test('a keyboard tap lands on the first target, holding Space hits the gold',()=>{
  const level=levels[0]
  const at=t=>centerAt(level,0,t,1.7)
  for(const draw of [0,1]){
    const {direction}=prepareShot({x:0,y:.092},draw,level,1.7,0,at)
    const result=advanceShot(createShot(direction,draw),1,{...level,centerAt:at})
    assert.equal(result.type,'hit')
    if(draw===1)assert.equal(pointsFor(result.offset/level.radius),100)
  }
})

test('extra help guides a centered tap into moving targets without changing in-flight physics',()=>{
  assert.deepEqual([0,1,2,4,8].map(n=>assistLevel(n,false)),[0,0,1,2,3])
  for(const level of levels) for(let phase=0;phase<6;phase+=.3){
    const at=t=>centerAt(level,1,phase+t*level.speed*.5,1.77)
    const {x,y}=at(0)
    const aim={x:x*2/level.distance/1.77,y:y*2/level.distance}
    const {direction,power,impact}=prepareShot(aim,0,level,1.77,assistLevel(0,true),at)
    const shot=createShot(direction,power,level.wind)
    const contact=advanceShot(shot,2,{...level,centerAt:at})
    assert.equal(contact.type,'hit',level.name)
    assert.deepEqual(contact.position,impact.position)
  }
})
