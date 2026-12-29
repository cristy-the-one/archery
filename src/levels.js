import { Vector3 } from 'three'
import { sightElevation, predictImpact } from './physics.js'

export const levels = [
  // Name, distance (m), radius (m), horizontal and vertical travel,
  // angular speed, crosswind (m/s), coaching for the next round.
  ['Blossom Glade', 8, 1.02, 0, 0, 0, 0, 'Hit three targets to light up the stars.'],
  ['Petal Path', 10, 1.06, 0, 0, 0, 0, 'A butterfly is tangled in silk! Hit the rings to set it free.', { web:true }],
  ['Breezy Brook', 11, 1.08, .74, 0, .98, 0, 'Watch the raindrops. Try Slow time to follow the moving target.', { rain:true }],
  ['Honey Falls', 13, 1.15, 1.15, .16, 1, 0, 'Your arrows have caught a spark! Turn on Rapid fire and hold to shoot.', { fire:true }],
  ['Sunbeam Spring', 15, 1.18, 1.45, .26, 1.05, 0, 'Break the ice with a flaming arrow. Aim a little ahead.', { fire:true, ice:true }],
  ['Amber Hollow', 16, 1.19, 1.7, .3, 1.07, 4, 'The breeze blows right. Follow the glowing dot through the sun shower.', { rain:true, fire:true }],
  ['Moonrise Garden', 18, 1.25, 2, .42, 1.05, -5, 'More tiny friends need your help. Aim a little to the right of the breeze.', { web:true }],
  ['Starlight Crossing', 20, 1.28, 2.45, .54, 1.12, 6, 'The ice is slippery! Wait for the target to slow down as it turns.', { rain:true, ice:true }],
  ['Aurora Castle', 22, 1.33, 2.85, .72, 1.18, -7, 'Three ice stars to go! Try Rapid fire and Slow time together.', { ice:true, fire:true }],
].map(([name,distance,radius,sway,bob,speed,windX,tip,magic],index) => ({
  ice:false, fire:false, web:false, rain:false, ...magic,
  name, distance, radius, sway, bob, speed, wind:new Vector3(windX,0,0), tip,
  world:Math.floor(index/3), elevation:Math.tan(sightElevation(distance))
}))

export const goal = 3

// Keep the full set of rings reachable with a keyboard on narrow screens.
export function centerAt(level, hits, phase, aspect) {
  const {distance:d, sway, bob} = level
  const side = Math.min(1, aspect / 1.12)
  const dx = (sway ? [.035,.118,-.083] : [0,.184,-.14])[hits]
  const dy = [.046,.09,.028][hits]
  return {
    x: (dx*d + Math.sin(phase)*sway)*side,
    y: dy*d + Math.sin(phase*1.67)*bob,
  }
}

export function shotVector(aim, level, aspect) {
  return new Vector3(aim.x * aspect / 2, aim.y / 2 + level.elevation, -1).normalize()
}

export function assistLevel(misses, gentle) {
  return Math.max(gentle ? 2 : 0, Math.min(3, Math.floor(misses / 2)))
}

// Help acts on the bow sight and moving target before release. Nothing can
// change the arrow's path after it leaves the string.
export function prepareShot(aim, draw, level, aspect, help, futureCenter) {
  const d = level.distance
  const power = help >= 2 ? Math.max(draw,.88) : draw
  const direction = shotVector(aim, level, aspect)
  let impact = predictImpact(direction, power, d, level.wind)
  if (help && impact) {
    const {x,y} = futureCenter(impact.time)
    const missX = x - impact.position.x, missY = y - impact.position.y
    const correction = Math.min(1, level.radius * [.0, .58, 1.3, 2.25][help] /
      (Math.hypot(missX, missY) || 1))
    direction.multiplyScalar(-1 / direction.z)
    direction.x += correction * missX / d
    direction.y += correction * missY / d
    direction.normalize()
    impact = predictImpact(direction, power, d, level.wind)
  }
  return { direction, power, impact }
}

export function pointsFor(fraction) {
  if (fraction <= .215) return 100
  if (fraction <= .52) return 75
  if (fraction <= .86) return 50
  return 25
}
