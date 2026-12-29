import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { predictImpact } from '../src/physics.js'
import { levels } from '../src/levels.js'
import { Volley, rapidInterval, slowFactor } from '../src/volley.js'

const straight={direction:new Vector3(0, .1, -1), power:1}
const offToSide={direction:new Vector3(-.2,.1,-1), power:1}
const level=levels.at(-1)
const target=()=>({x:0,y:0})

test('normal fire waits for the arrow, rapid fire reloads on the shared world clock',()=>{
  const v=new Volley()
  assert.ok(v.launch(straight,level.wind,false))
  assert.equal(v.launch(straight,level.wind,false),false)
  v.clear()
  assert.ok(v.launch(straight,level.wind,true))
  v.advance(rapidInterval-.001,level,target)
  assert.equal(v.launch(straight,level.wind,true),false)
  v.advance(.002,level,target)
  assert.ok(v.launch(straight,level.wind,true))
  assert.equal(v.arrows.length,2)
  assert.ok(v.arrows[0].time>v.arrows[1].time)
})

test('one target struck by several arrows awards only the earliest contact',()=>{
  const v=new Volley()
  for(let i=0;i<3;i++){
    assert.ok(v.launch(straight,level.wind,true))
    assert.equal(v.advance(rapidInterval,level,target),null)
  }
  const first=v.arrows[0]
  const outcome=v.advance(1,level,target)
  assert.equal(outcome.arrow,first)
  assert.equal(outcome.arrow.impact.type,'hit')
  assert.equal(v.flying,false)
  assert.equal(v.advance(1,level,target),null)
})

test('a later arrow can rescue a missed shot, even in slow motion',()=>{
  const impact=predictImpact(straight.direction,straight.power,level.distance,level.wind)
  const disk={distance:level.distance,radius:.00001}
  for(const speed of [1,slowFactor]){
    const v=new Volley()
    v.launch(offToSide,level.wind,true)
    let gameTime=0
    const dt=speed/60
    while(gameTime<rapidInterval){
      v.advance(dt,disk,target)
      gameTime+=dt
    }
    assert.ok(v.launch(straight,level.wind,true))
    const expected=gameTime+impact.time
    let result
    while(!result && gameTime<2){
      result=v.advance(dt,disk,t=>({
        x:impact.position.x+2*(gameTime+t-expected),
        y:impact.position.y
      }))
      gameTime+=dt
    }
    assert.equal(result.arrow.impact.type,'hit')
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
