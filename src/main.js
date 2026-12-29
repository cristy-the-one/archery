import { createShot, advanceShot, coastAfterMiss, GROUND_Y } from './physics.js'
import { levels, goal, centerAt, prepareShot, assistLevel, pointsFor } from './levels.js'
import { createScene } from './scene.js'
import { createSound } from './sound.js'

const $ = id => document.getElementById(id)
const canvas = $('game')
const menu = $('menu')
const sound = createSound()
const clamp = (n, low, high) => Math.min(high, Math.max(low,n))
const aspect = () => innerWidth/innerHeight
const inputKeys = new Set()
const aim = {x:0, y:.092}

const saveKey = 'petalshot.v1'
let progress = {}
try { progress = JSON.parse(localStorage.getItem(saveKey)) || {} } catch {}
const count = n => Number.isSafeInteger(n) && n>0 ? n : 0
let index = Math.min(count(progress.index),levels.length-1)
let hits = Math.min(count(progress.hits),goal)
let score = count(progress.score)
let muted = !!progress.muted
let gentle = !!progress.gentle
let reduced = progress.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches
let level = levels[index]
let world
let page, shot, drawSource, startDraw, launch, coachUntil
let time=0, phase=0, misses=0, age=0, spawnAge=1, keyTime=0
let hit=false, played=false, keyboard=false
let lastFrame=performance.now()
let targetIndex = Math.min(hits,goal-1)

function save(){
  try {
    localStorage.setItem(saveKey, JSON.stringify({index,hits,score,muted,gentle,reduced}))
  } catch { /* Optional, e.g. when playing in a private window. */ }
}

function updateSound(){
  sound.mute(muted)
  $('audio').setAttribute('aria-label', muted?'Turn on sounds':'Mute sounds')
  $('audio').firstElementChild.firstElementChild.setAttribute('href', muted?'#silent':'#speaker')
}
function toggleSound(){
  muted=!muted
  updateSound()
  sound.click()
  save()
}
function updateLabels(){
  document.body.toggleAttribute('data-calm', reduced)
  $('landscape').dataset.world=level.world
  $('level').textContent='Level '+(index+1)
  $('name').textContent=level.name
  $('points').textContent=score.toLocaleString()
  $('distance').textContent=level.distance+' m'
  $('progress').setAttribute('aria-label',hits+' of '+goal+' targets hit')
  document.querySelectorAll('#progress svg').forEach((el,i)=>el.classList.toggle('earned',i<hits))
  const wind=level.wind.x
  $('wind').hidden=!wind
  $('wind').textContent=(wind<0?'←  ':'')+Math.abs(wind)+' m/s'+(wind>0?'  →':'')
}
function newLevel(i){
  index=i
  level=levels[i]
  targetIndex=hits=phase=misses=age=spawnAge=0
  hit=false
  shot=null
  $('feedback').textContent=''
  $('coach').hidden=true
  if (keyboard) { aim.x=0; aim.y=.092 }
  updateLabels()
  save()
  closeMenu()
}

function cancelDraw(){
  drawSource=null
  sound.stopDraw()
  inputKeys.clear()
}
function closeMenu(){
  page=null
  menu.close()
  sound.pause(false)
  sound.click()
  document.activeElement?.blur()
  lastFrame=performance.now()
}
function showMenu(kind){
  cancelDraw()
  sound.pause(kind!=='win')
  page=kind
  const next=levels[index+1]
  const last=!next
  const link=(text,action)=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=text
    button.onclick=action
    $('links').append(button)
  }
  $('links').replaceChildren()
  $('trophy').hidden=kind!=='win'
  $('controls').hidden=kind!=='help'
  $('options').hidden=kind!=='pause' && kind!=='help'
  $('gentle').checked=gentle
  $('motion').checked=reduced
  let subtitle, heading, desc, button, action=closeMenu
  if(kind==='help'){
    subtitle='Pip’s field guide'
    heading='How to play'
    desc=''
    button='Back to the game'
    link('Pause menu',()=>showMenu('pause'))
  } else if (kind==='pause'){
    subtitle='Petalshot'
    heading='Taking a break'
    desc='Level '+(index+1)+' · '+level.name
    button='Resume'
    link('How to play',()=>showMenu('help'))
    link('Start over',()=>showMenu('reset'))
  } else if (kind==='reset'){
    subtitle='Petalshot'
    heading='Start from level 1?'
    desc='This will clear your stars and score.'
    button='Keep playing'
    link('Start over',()=>{score=0;newLevel(0)})
  } else if(kind==='win'){
    subtitle=last?'All 27 stars collected':'Level '+(index+1)+' complete'
    heading=last?'Star archer!':['Beautiful shooting!','Right on target!','Three more stars!'][index%3]
    desc=last?'You reached Aurora Castle with '+score.toLocaleString()+' points. Pip is so proud of you!':next.tip
    button=last?'Play again':'Next · '+next.name
    action=()=>{if(last)score=0;newLevel(last?0:index+1)}
  }
  $('subtitle').textContent=subtitle
  $('heading').textContent=heading
  $('description').textContent=desc
  $('description').hidden=!desc
  $('primary').textContent=button
  $('primary').onclick=action
  if(!menu.open) menu.showModal()
  $('primary').focus()
}
function pause(){
  if(!played && !drawSource && document.hidden) return
  if(!menu.open)showMenu('pause')
}
$('audio').onclick=()=>{toggleSound(); $('audio').blur()}
$('pause').onclick=pause
$('help').onclick=()=>showMenu('help')
$('gentle').onchange=e=>{gentle=e.target.checked;save()}
$('motion').onchange=e=>{reduced=e.target.checked;document.body.toggleAttribute('data-calm',reduced);save()}
menu.oncancel=e=>{e.preventDefault(); if(page!=='win') closeMenu()}
window.addEventListener('blur',()=>{ if (played || drawSource || inputKeys.size) pause() })
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();sound.pause(true)}
  else if(!menu.open || page==='win')sound.pause(false)
})

function coach(message,seconds=3.5){
  $('coach').textContent=message
  $('coach').hidden=false
  coachUntil=time+seconds
}
function drawAmount(){
  return drawSource?clamp((performance.now()-startDraw)/680,0,1):0
}
function movementRate(){
  const assistance=assistLevel(misses,gentle)
  return level.speed*(reduced ? .55 : 1)*[1,.74,.5,.26][assistance]
}
function plan(){
  return prepareShot(aim,drawAmount(),level,aspect(),assistLevel(misses,gentle),
    t=>centerAt(level,targetIndex,phase+t*movementRate(),aspect()))
}
function begin(source){
  if(drawSource || shot || menu.open || hits===goal)return
  played=true
  drawSource=source
  startDraw=performance.now()
  sound.draw()
}
function release(source){
  if(!drawSource || drawSource!==source || menu.open)return
  const {direction,power}=plan()
  drawSource=null
  shot=createShot(direction,power,level.wind)
  launch={phase,rate:movementRate(),aspect:aspect(),time}
  $('coach').hidden=true
  sound.shoot()
}
function movePointer(e){
  keyboard=false
  aim.x=clamp(2*e.clientX/innerWidth-1,-1,1)
  aim.y=clamp(1-2*e.clientY/innerHeight,-1,1)
}
window.addEventListener('pointerdown',sound.unlock,true)
canvas.addEventListener('pointermove',e=>{
  if(e.isPrimary && (!drawSource || drawSource===e.pointerId))movePointer(e)
})
canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return
  e.preventDefault()
  canvas.setPointerCapture(e.pointerId)
  movePointer(e)
  begin(e.pointerId)
})
canvas.addEventListener('pointerup',e=>{
  if(drawSource===e.pointerId){movePointer(e);release(e.pointerId)}
})
canvas.addEventListener('lostpointercapture',e=>{if(drawSource===e.pointerId)cancelDraw()})
canvas.addEventListener('contextmenu',e=>{e.preventDefault();cancelDraw()})
const keys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD','KeyS','KeyW']
window.addEventListener('keydown',e=>{
  if(e.altKey || e.ctrlKey || e.metaKey)return
  sound.unlock()
  if(menu.open)return
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause();return}
  if(e.code==='KeyH' && !e.repeat){showMenu('help');return}
  if(e.code==='KeyM' && !e.repeat){toggleSound();return}
  if(e.code==='Space' && e.target.tagName==='BUTTON')return
  if(e.code==='Space'){
    e.preventDefault()
    if(!e.repeat){keyboard=true; begin('keyboard')}
  } else if(keys.includes(e.code)){
    keyboard=true
    e.preventDefault()
    inputKeys.add(e.code)
  }
})
window.addEventListener('keyup',e=>{
  inputKeys.delete(e.code)
  if(e.code==='Space')release('keyboard')
})

function moveKeys(dt){
  if(!inputKeys.size){keyTime=0;return}
  keyTime+=dt
  const speed=dt*(keyTime<.2?.46:1.04)
  const pressed=(a,b)=>Number(inputKeys.has(a)||inputKeys.has(b))
  aim.x=clamp(aim.x+speed/aspect()*(pressed('ArrowRight','KeyD')-pressed('ArrowLeft','KeyA')),-.97,.97)
  aim.y=clamp(aim.y+speed*(pressed('ArrowUp','KeyW')-pressed('ArrowDown','KeyS')),-.94,.94)
}

function resolve(contact,center){
  hit=contact.type==='hit'
  age=0
  if(hit){
    const points=pointsFor(contact.offset/level.radius)
    score+=points
    hits++
    misses=0
    shot.relative={x:contact.position.x-center.x,y:contact.position.y-center.y}
    $('feedback').textContent=(points===100?'Bullseye!':points===75?'Great shot!':'You got it!')+'  +'+points
    sound.hit(points===100)
    world.burst(contact.position,level.radius)
    updateLabels()
    save()
  } else {
    sound.miss()
    misses++
    const low=contact.type==='ground'||contact.position.y<center.y-level.radius
    if(misses===2)coach('Pip’s helping you aim! Try again.')
    else if(misses===4)coach('Extra magic! Aim for the gold star.')
    else if(low)coach('Hold a little longer, or aim higher.')
    else if(contact.position.y>center.y+level.radius)coach('A little lower this time.')
    else if(level.sway)coach('Try aiming just ahead of the target.')
    else coach('Line up the little circle with the star.')
  }
}

function simulate(dt){
  time+=dt
  spawnAge+=dt
  moveKeys(dt)
  if(shot && !shot.impact){
    const center=t=>centerAt(level,targetIndex,launch.phase+t*launch.rate,launch.aspect)
    const result=advanceShot(shot,dt*.63,{...level,centerAt:center})
    phase=launch.phase+shot.time*launch.rate
    if(result)resolve(result,center(result.time))
  } else {
    if(!hit)phase+=dt*movementRate()
    if(shot){
      age+=dt
      coastAfterMiss(shot,dt*.63)
      if(age >= (hit ? 1 : .38)){
        if(hits===goal){
          sound.win()
          showMenu('win')
          return
        }
        if(hit){
          spawnAge=0
          targetIndex=hits
          $('feedback').textContent=''
        }
        shot=null
        hit=false
      }
    }
  }
}

function position(el,x,y){
  el.style.left=(50+x*50)+'%'
  el.style.top=(50-y*50)+'%'
}
function overlay(center,draw){
  const d=level.distance
  const moving=!!shot && !shot.impact
  const pulling=!!drawSource
  $('aim').hidden=moving||hit
  $('distance').hidden=hit
  position($('aim'),aim.x,aim.y)
  position($('distance'),center.x*2/(d*aspect()),(center.y-level.radius)*2/d-.085)
  $('charge').setAttribute('stroke-dashoffset',1-draw)
  $('power').hidden=!pulling
  $('instructions').hidden=pulling
  $('prompt').hidden=!!shot || (played&&!pulling)
  if(time>coachUntil)$('coach').hidden=true
  $('prediction').hidden=true
  if(pulling){
    $('power').firstElementChild.textContent=draw>=1?'Release!':'Drawing'
    $('power').lastElementChild.firstElementChild.style.transform='scaleX('+draw+')'
    const p=plan().impact?.position
    if(p && p.y>GROUND_Y){
      const x=p.x*2/(d*aspect()), y=p.y*2/d
      position($('prediction'),x,y)
      $('prediction').hidden=false
    }
  }
  $('landscape').style.transform=reduced?'':'scale(1.025) translate('+(-aim.x*.8)+'%,'+aim.y*.75+'%)'
}
function render(dt){
  const center=centerAt(level,targetIndex,phase,shot&&!shot.impact?launch.aspect:aspect())
  const draw=drawAmount()
  overlay(center,draw)
  const scale=reduced?1:hit ? clamp((.93-age)/.36,0,1): Math.min(spawnAge*4,1)
  world.render({dt,center,level,time,draw,aim,shot,hit,age,reduced,scale,
    nocked:!shot,recoil:shot?Math.max(0,1-(time-launch.time)/.42):0})
}
function frame(now){
  const dt=clamp((now-lastFrame)/1000,0,.1)
  lastFrame=now
  if(!menu.open){simulate(dt);render(dt)}
  requestAnimationFrame(frame)
}
try {
  world=createScene(canvas)
  updateLabels()
  updateSound()
  render(0)
  $('loading').hidden=true
  if(hits===goal)showMenu('win')
  requestAnimationFrame(frame)
} catch(error){
  $('loading').textContent='This glade needs WebGL 2. Try opening the game in Chrome or Edge with graphics acceleration on.'
  console.error(error)
}
