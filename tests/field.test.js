import test from 'node:test'
import assert from 'node:assert/strict'
import { Field, clearedIds } from '../src/field.js'
import { levels, festival, prepareShot } from '../src/levels.js'
import { advanceToPlane, createShot } from '../src/physics.js'

function range(level=festival,cleared=[]){
  const field=new Field(level,cleared)
  field.view(1.7,false,level.speed)
  return field
}
const tick=(f,t)=>f.advance(t,t)
const hit=(f,{x,y},type='plane')=>f.resolve({
  impact:{type,position:{x,y,z:-f.level.distance}}
})
const active=f=>f.snapshot().targets.filter(t=>!t.hit).map(t=>t.id)

test('choose either disk first, never score the same disk twice, and reload in any order',()=>{
  assert.deepEqual(levels.map(l=>l.concurrent),[1,1,2,2,2,3,3,3,3])
  const f=range(levels[2])
  assert.deepEqual(active(f),[0,1])
  const center=f.center(1)
  assert.equal(hit(f,center,'ground').type,'miss')
  assert.equal(hit(f,center).id,1)
  assert.equal(hit(f,center).type,'miss')
  assert.equal(f.hits,1)
  tick(f,.4)
  assert.deepEqual(active(f),[0,2])
  assert.equal(hit(f,f.center(2)).id,2)
  const restored=range(f.level,clearedIds(f.hits,f.cleared))
  assert.deepEqual(active(restored),[0])
  hit(restored,restored.center(0))
  assert.ok(restored.complete)
  assert.deepEqual(restored.snapshot().balloons,[])
  assert.deepEqual(clearedIds(2),[0,1])
  assert.deepEqual(clearedIds(2,[1,1]),[0,1])
})

test('independent paths keep the rings and rising balloons apart',()=>{
  for(const level of [...levels,festival])for(const aspect of [.44,.65,1,1.26,1.42,1.52,1.7,2.4]){
    const f=range(level)
    f.view(aspect,false,level.speed)
    const shifts=new Set()
    for(const disk of f.disks)shifts.add(f.center(disk.id,1).x-f.center(disk.id).x)
    if(level.speed)assert.equal(shifts.size,3)
    for(let i=0;i<460;i++){
      const bodies=f.disks.map(({id})=>({...f.center(id),radius:f.range.radius}))
      bodies.push(...f.snapshot().balloons)
      for(const [index,b] of bodies.entries()){
        assert.ok(Math.abs(b.x)+b.radius<aspect*level.distance/2)
        for(const a of bodies.slice(0,index)){
          if(!level.speed && !b.kind)continue
          assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.radius+b.radius,level.name+' at '+aspect)
        }
      }
      tick(f,.1)
    }
  }
})

test('balloons grant separate timed powers and points without adding stars',()=>{
  const f=range()
  const [rainbow,frost]=f.snapshot().balloons
  assert.equal(hit(f,rainbow).points,50)
  assert.equal(hit(f,rainbow).type,'miss')
  assert.equal(hit(f,frost).center.kind,'frost')
  assert.deepEqual(f.bonuses,{rainbow:1,frost:1,sparkle:0})
  const frozen=f.center(2)
  f.advance(.3,1)
  assert.ok(Math.abs(f.bonuses.frost-.95)<1e-12)
  tick(f,4)
  assert.deepEqual(f.center(2),frozen)
  const star=f.snapshot().balloons.find(b=>b.kind==='sparkle')
  assert.equal(hit(f,star).points,50)
  assert.equal(f.hits,0)
  assert.equal(hit(f,frozen).points,200)
  const future=f.center(0,2)
  tick(f,2)
  assert.deepEqual(f.center(0),future)
  assert.notDeepEqual(f.center(2),frozen)
  tick(f,10)
  assert.deepEqual(f.bonuses,{rainbow:0,frost:0,sparkle:0})
  assert.equal(hit(f,f.center(2)).points,100)
})

test('a centered full draw can reach an outer balloon in a crosswind with no mid-air correction',()=>{
  const f=range(levels.at(-1))
  f.view(2.4,false,f.level.speed)
  const {x,y,distance}=f.snapshot().balloons[0]
  const aim={x:x*2/distance/f.aspect,y:y*2/distance}
  const help=f.sightHelp(aim,0)
  assert.equal(help,1)
  assert.equal(f.sightHelp({x:0,y:0},0),0)
  const plan=prepareShot(aim,1,f.range,f.aspect,help,(t,p)=>f.nearest(p,t).center)
  const arrow=createShot(plan.direction,plan.power,f.level.wind)
  const crossing=advanceToPlane(arrow,2,distance)
  assert.deepEqual(crossing.position,plan.impact.position)
  tick(f,crossing.time)
  assert.equal(f.resolve(arrow).type,'balloon')
  assert.equal(f.sightHelp({x:0,y:0},0),3)
})

test('a balloon can float away harmlessly, and less motion keeps the next one still',()=>{
  const f=range(levels[0])
  const balloon=()=>f.snapshot().balloons[0]
  const start=balloon()
  tick(f,2)
  assert.ok(balloon().y>start.y)
  tick(f,5.5)
  assert.equal(balloon(),undefined)
  tick(f,2)
  assert.equal(balloon().kind,'sparkle')
  assert.equal(f.hits,0)
  assert.deepEqual(f.bonuses,{rainbow:0,frost:0,sparkle:0})
  f.view(.6,true,0)
  const still=balloon()
  tick(f,20)
  assert.deepEqual(balloon(),still)
  hit(f,still)
  tick(f,3)
  assert.equal(balloon().kind,'rainbow')
})

test('the festival replaces each hit independently and keeps counting past three',()=>{
  const f=range()
  for(let i=0;i<9;i++){
    const id=i%3
    assert.equal(hit(f,f.center(id)).id,id)
    tick(f,.58)
    assert.ok(!active(f).includes(id))
    assert.ok(active(f).includes((id+1)%3))
    assert.equal(f.complete,false)
  }
  assert.equal(f.hits,9)
  tick(f,2)
  assert.deepEqual(active(f),[0,1,2])
})
