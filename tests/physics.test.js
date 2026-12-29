import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import {
  GROUND_Y, STEP, advanceShot, coastAfterMiss, createShot, predictImpact, sightElevation,
} from '../src/physics.js'

const forward = new Vector3(0, 0, -1)
const centered = () => ({ x: 0, y: 0 })

function near(actual, expected, tolerance = 1e-9) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`)
}

test('draw controls speed and the release snapshots aim and wind', () => {
  const aim = new Vector3(0, 0, -3)
  const wind = new Vector3(3, 0, 0)
  for (const [draw, speed] of [[-1, 17], [0, 17], [0.5, 24.5], [1, 32], [2, 32]]) {
    near(createShot(aim, draw).velocity.length(), speed)
  }
  const shot = createShot(aim, 1, wind)
  aim.set(1, 0, 0)
  wind.set(0, 0, 0)
  assert.deepEqual(shot.direction, forward)
  near(shot.wind.x, 3)
})

test('gravity bends the path, drag slows it, and fletching turns the shaft', () => {
  const shot = createShot(forward, 1)
  assert.equal(advanceShot(shot, 0.5, { distance: 25 }), null)
  near(shot.time, 0.5)
  // Compare to the no-drag trajectory, allowing the slight loss of speed.
  near(shot.position.y, -0.5 * 9.81 * 0.5 ** 2, 0.03)
  assert.ok(shot.position.z > -16 && shot.position.z < -15)
  assert.ok(shot.velocity.z > -32)
  assert.ok(shot.direction.y < 0 && shot.direction.y > shot.velocity.clone().normalize().y)
  near(shot.direction.length(), 1)
})

test('sight elevation compensates drop at multiple distances and draws', () => {
  for (const [distance, draw] of [[6, 0], [15, 0.4], [20, 1], [35, 1]]) {
    const angle = sightElevation(distance, draw)
    const aim = new Vector3(0, Math.sin(angle), -Math.cos(angle))
    const shot = createShot(aim, draw)
    const hit = advanceShot(shot, 3, { distance, radius: 0.001, centerAt: centered })
    assert.equal(hit.type, 'hit')
    near(hit.position.z, -distance)
    near(hit.offset, 0, 0.001)
  }
})

test('guide and release agree across frame rates, crosswind and moving targets', () => {
  const distance = 24
  const wind = new Vector3(6, 0, 0)
  const aim = new Vector3(0, 0.15, -1)
  const guide = predictImpact(aim, 0.85, distance, wind)
  assert.ok(guide.position.x > 0.15)
  const target = {
    distance, radius: 0.0001,
    centerAt: t => ({ x: guide.position.x + (t - guide.time), y: guide.position.y }),
  }
  for (const dt of [1 / 144, STEP, 1 / 30, 2]) {
    const shot = createShot(aim, 0.85, wind)
    for (let frame = 0; frame < Math.ceil(2 / dt) && !shot.impact; frame++) {
      advanceShot(shot, dt, target)
    }
    assert.equal(shot.impact.type, 'hit')
    assert.deepEqual(shot.impact.position, guide.position)
    near(shot.impact.time, guide.time)
    assert.equal(advanceShot(shot, dt, target), shot.impact)
  }
})

test('the rim counts as a hit but the plane outside the disk is a miss', () => {
  const distance = 7
  const { position } = predictImpact(forward, 1, distance)
  for (const [x, type] of [[1, 'hit'], [1.001, 'miss']]) {
    const target = { distance, radius: 1, centerAt: () => ({ x, y: position.y }) }
    const result = advanceShot(createShot(forward, 1), 1, target)
    assert.equal(result.type, type)
    near(result.offset, x)
  }
})

test('a miss continues past the disk and stops on the grass without changing the score', () => {
  const arrow=createShot(forward,0)
  const result=advanceShot(arrow,.32,{ distance:5, radius:.1, centerAt:centered })
  assert.equal(result.type,'miss')
  coastAfterMiss(arrow,1)
  assert.ok(arrow.position.z < -5)
  near(arrow.position.y, GROUND_Y)
  near(result.position.z, -5)
  assert.equal(arrow.impact,result)
})

test('the first surface wins even if the plane and ground are millimetres apart', () => {
  const launch = () => createShot(forward, 0)
  const landing = advanceShot(launch(), 2, { distance: 25, radius: 1, centerAt: centered })
  assert.equal(landing.type, 'ground')
  near(landing.position.y, GROUND_Y)
  for (const [delta, type] of [[-0.001, 'hit'], [0.001, 'ground']]) {
    const target = {
      distance: -landing.position.z + delta,
      radius: 0.01,
      centerAt: () => ({ x: 0, y: GROUND_Y }),
    }
    assert.equal(advanceShot(launch(), 2, target).type, type)
  }
})
