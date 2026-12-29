import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { predictImpact } from '../src/physics.js'
import { Field } from '../src/field.js'
import { levels, prepareShot } from '../src/levels.js'
import { Volley, rapidInterval, slowFactor } from '../src/volley.js'

const straight={direction:new Vector3(0, .1, -1), power:1}
const offToSide={direction:new Vector3(-.2,.1,-1), power:1}
const level=levels.at(-1)

test('normal fire waits for the arrow, rapid fire reloads on the shared world clock',()=>{
  const v=new Volley()
  assert.ok(v.launch(straight,level.wind,false))
  assert.equal(v.launch(straight,level.wind,false),false)
  v.clear()
  assert.ok(v.launch(straight,level.wind,true))
  v.advance(rapidInterval-.001,level.distance)
  assert.equal(v.launch(straight,level.wind,true),false)
  v.advance(.002,level.distance)
  assert.ok(v.launch(straight,level.wind,true))
  assert.equal(v.arrows.length,2)
  assert.ok(v.arrows[0].time>v.arrows[1].time)
})

test('a rapid sweep hits separate moving targets without cancelling the other arrows',()=>{
  const field=new Field(level)
  const v=new Volley()
  field.view(1.7,false,level.speed)
  for(const id of [1,0,2]){
    const {x,y}=field.center(id)
    const aim={x:2*x/level.distance/1.7,y:2*y/level.distance}
    const shot=prepareShot(aim,1,level,1.7,3,(t,p)=>field.nearest(p,t).center)
    assert.ok(v.launch(shot,level.wind,true))
    assert.deepEqual(v.advance(rapidInterval,level.distance),[])
    field.advance(rapidInterval,rapidInterval)
  }
  const results=[]
  function sweep(dt){
    let now=0
    for(const {arrow,elapsed} of v.advance(dt,level.distance)){
      field.advance(elapsed-now,elapsed-now)
      now=elapsed
      results.push(field.resolve(arrow).id)
    }
    field.advance(dt-now,dt-now)
  }
  sweep(.14)
  assert.deepEqual(results,[1])
  assert.equal(v.arrows.length,2)
  sweep(1)
  assert.deepEqual(results,[1,0,2])
  assert.ok(field.complete)
  assert.equal(v.flying,false)
  assert.deepEqual(v.advance(1,level.distance),[])
})

test('crossings are ordered by contact even when a faster shot overtakes the first',()=>{
  const v=new Volley()
  v.launch({direction:new Vector3(0,.35,-1),power:0},level.wind,true)
  v.advance(rapidInterval,level.distance)
  const first=v.arrows[0]
  assert.ok(v.launch(straight,level.wind,true))
  const [a,b]=v.advance(2,level.distance)
  assert.equal(b.arrow,first)
  assert.ok(a.elapsed<b.elapsed)
})

test('a later arrow crosses at its predicted time and position, even in slow motion',()=>{
  const impact=predictImpact(straight.direction,straight.power,level.distance,level.wind)
  for(const speed of [1,slowFactor]){
    const v=new Volley()
    v.launch(offToSide,level.wind,true)
    let gameTime=0
    const dt=speed/60
    while(gameTime<rapidInterval){
      v.advance(dt,level.distance)
      gameTime+=dt
    }
    assert.ok(v.launch(straight,level.wind,true))
    const expected=gameTime+impact.time
    const second=v.arrows[1]
    let result
    while(!result && gameTime<2){
      result=v.advance(dt,level.distance).find(c=>c.arrow===second)
      gameTime+=dt
    }
    assert.equal(result.arrow.impact.type,'plane')
    assert.ok(Math.abs(gameTime-dt+result.elapsed-expected)<1e-8)
    assert.deepEqual(result.arrow.impact.position,impact.position)
  }
})

test('webs, rain and ice are introduced after the calm first level',()=>{
  for(const feature of ['web','ice','fire','rain']){
    assert.equal(levels[0][feature],false)
    assert.ok(levels.some(l=>l[feature]))
    assert.ok(levels.every(l=>typeof l[feature]==='boolean'))
  }
  assert.ok(levels.every(l=>!(l.ice && l.web)))
})
