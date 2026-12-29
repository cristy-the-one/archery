import { Vector3 } from 'three'

// SI units. The arrow tip starts at eye height (the origin) looking down -Z.
export const STEP = 1 / 120
export const GROUND_Y = -1.60
const GRAVITY = 9.81
const CALM = new Vector3()
// Quadratic drag: ½ × air density × effective drag area / arrow mass.
const DRAG = 0.5 * 1.225 * 0.00012 / 0.020

/** Wind is the air velocity in world space. A tap still gets a partial draw. */
export function createShot(direction, draw, wind = CALM) {
  const axis = new Vector3().copy(direction).normalize()
  // With a linear spring, stored energy scales with draw length squared.
  const speed = 17 + 15 * Math.max(0, Math.min(1, draw))
  return {
    position: new Vector3(),
    velocity: axis.clone().multiplyScalar(speed),
    direction: axis,
    wind: new Vector3().copy(wind),
    time: 0,
    remainder: 0,
    impact: null,
    air: new Vector3(),
    midpoint: new Vector3(),
  }
}

// Midpoint integration. Sweep each segment to the first contact, including
// cases where the tip crosses both the target plane and ground in one step.
function step(shot, distance, floor) {
  const { position, velocity, wind, air, midpoint } = shot
  air.subVectors(velocity, wind)
  midpoint.copy(velocity).addScaledVector(air, -0.5 * STEP * DRAG * air.length())
  midpoint.y -= GRAVITY * STEP * 0.5

  const planeTime = midpoint.z < 0 ? (-distance - position.z) / midpoint.z : Infinity
  const floorTime = midpoint.y < 0 ? (floor - position.y) / midpoint.y : Infinity
  const dt = Math.min(STEP, planeTime, floorTime)
  position.addScaledVector(midpoint, dt)
  air.subVectors(midpoint, wind)
  velocity.addScaledVector(air, -dt * DRAG * air.length())
  velocity.y -= GRAVITY * dt
  shot.time += dt

  // Fletching turns the shaft toward the relative airflow with a short lag.
  shot.direction.lerp(air.normalize(), 1 - Math.exp(-dt / 0.045)).normalize()
  if (dt === floorTime) return 'ground'
  if (dt === planeTime) return 'plane'
  return null
}

/**
 * Advance a shot by frame seconds. The disk is at z = -target.distance.
 * target.centerAt(secondsSinceRelease) returns its {x, y} at impact.
 * Returns null in flight or a persistent {type, time, position, offset}.
 * Offset is distance from the center in metres, Infinity for ground contact.
 */
export function advanceShot(shot, dt, target) {
  if (shot.impact) return shot.impact
  const impact=advanceToPlane(shot,dt,target.distance)
  if(impact?.type==='plane'){
    const {x,y}=target.centerAt(impact.time)
    impact.offset=Math.hypot(impact.position.x-x,impact.position.y-y)
    impact.type=impact.offset<=target.radius?'hit':'miss'
  }
  return impact
}

// All disks and balloons at a range share one depth. For a volley, step to
// that plane first, then resolve the crossings in chronological order.
export function advanceToPlane(shot, dt, distance) {
  if(shot.impact)return shot.impact
  shot.remainder += dt
  while (shot.remainder + 1e-12 >= STEP) {
    shot.remainder -= STEP
    const contact = step(shot, distance, GROUND_Y)
    if (!contact) continue
    const { position, time } = shot
    shot.impact = { type:contact, time, position: position.clone(), offset:Infinity }
    return shot.impact
  }
  return null
}

// A miss crosses an imaginary plane. Let the arrow keep flying behind it
// while the next arrow is readied, without changing the recorded result.
export function coastAfterMiss(shot, dt) {
  if (shot.impact?.type !== 'miss' || shot.position.y <= GROUND_Y) return
  shot.remainder += dt
  while (shot.remainder + 1e-12 >= STEP) {
    shot.remainder -= STEP
    if (step(shot, Infinity, GROUND_Y) === 'ground') break
  }
}

/**
 * Trace the same flight to the target plane, even below ground. Returns
 * {position, time} or null for a direction that cannot reach the range.
 */
export function predictImpact(direction, draw, distance, wind = CALM) {
  if (direction.z >= 0) return null
  const shot = createShot(direction, draw, wind)
  while (shot.time < 10) {
    if (step(shot, distance, -Infinity)) return { position: shot.position, time: shot.time }
  }
  return null
}

/** Low-arc angle in radians to zero the bow at eye height in still air. */
export function sightElevation(distance, draw = 1) {
  const direction = new Vector3()
  let low = 0
  let high = Math.PI / 4
  // Bisect the low arc, saturating at 45° if the target is out of range.
  for (let i = 0; i < 18; i++) {
    const angle = (low + high) / 2
    direction.set(0, Math.sin(angle), -Math.cos(angle))
    const hit = predictImpact(direction, draw, distance)
    if (hit && hit.position.y > 0) high = angle
    else low = angle
  }
  return (low + high) / 2
}
