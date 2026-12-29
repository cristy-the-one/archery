import { coastAfterMiss, GROUND_Y } from './physics.js'
import { Volley, rapidInterval, slowFactor } from './volley.js'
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
let journey=null, pickerOrigin='pause'
let world
let page, landed, drawSource, startDraw, coachUntil
const volley=new Volley()
let rapid=false, focused=false, firedInPress=false
let uiTime=0, lastRelease=-1, slow=1
let time=0, phase=0, misses=0, age=0, spawnAge=1, keyTime=0
let hit=false, played=false, keyboard=false
let lastFrame=performance.now()
let targetIndex = Math.min(hits,goal-1)

function save(){
  try {
    const saved=journey || {index,hits,score}
    localStorage.setItem(saveKey, JSON.stringify({...saved,muted,gentle,reduced}))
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
  $('range').toggleAttribute('data-rain',!!level.rain)
  sound.rain(!!level.rain)
  $('level').textContent=(journey?'Practice · ':'Level ')+(index+1)
  $('name').textContent=level.name
  $('points').textContent=score.toLocaleString()
  $('distance').textContent=level.distance+' m'
  $('progress').setAttribute('aria-label',hits+' of '+goal+' targets hit')
  document.querySelectorAll('#progress svg').forEach((el,i)=>el.classList.toggle('earned',i<hits))
  const wind=level.wind.x
  $('wind').hidden=!wind
  $('wind').textContent=(wind<0?'←  ':'')+Math.abs(wind)+' m/s'+(wind>0?'  →':'')
}
function newLevel(i,restoredHits=0){
  index=i
  level=levels[i]
  phase=misses=age=spawnAge=0
  hits=restoredHits
  targetIndex=Math.min(goal-1,hits)
  hit=false
  volley.clear()
  landed=null
  lastRelease=-1
  $('feedback').textContent=''
  $('coach').hidden=true
  if (keyboard) { aim.x=0; aim.y=.092 }
  updateLabels()
  save()
  closeMenu()
  if(hits===goal)showMenu('win')
}

// Practice can begin before or after a level. Only the journey writes stars
// to disk, even if a player changes settings or reloads during practice.
function practice(i){
  journey??={index,hits,score}
  score=0
  newLevel(i)
}
function returnToJourney(){
  const saved=journey
  journey=null
  score=saved.score
  newLevel(saved.index,saved.hits)
}
const themes=['Butterflies','Butterfly rescue','Sun shower','Fire arrows','Fire & ice',
  'Rain & fire','Moonlit webs','Rain & ice','Fire & ice']
levels.forEach((range,i)=>{
  const choice=document.createElement('button')
  choice.type='button'
  choice.dataset.world=range.world
  choice.setAttribute('aria-label',(i+1)+' · '+range.name+' · '+themes[i])
  const title=document.createElement('b')
  title.textContent=themes[i]
  const distance=document.createElement('small')
  distance.textContent='Level '+(i+1)+' · '+range.distance+' m'
  choice.append(title,distance)
  choice.onclick=()=>practice(i)
  $('picker').append(choice)
})

function cancelDraw(){
  drawSource=null
  sound.stopDraw()
  inputKeys.clear()
}
function toggleSpell(which){
  if(which==='rapid'){
    cancelDraw()
    rapid=!rapid
    $('rapid').setAttribute('aria-pressed',String(rapid))
    $('instructions').hidden=rapid
    $('rapidInstructions').hidden=!rapid
    if(played)coach(rapid?'Hold to keep shooting!':'Hold to draw. Let go to shoot.',2.4)
  } else {
    focused=!focused
    $('focus').setAttribute('aria-pressed',String(focused))
    $('range').toggleAttribute('data-focus',focused)
    coach(focused?'Time is slowing down!':'Back to normal speed.',2)
  }
  $(which).blur()
  sound.spell(which==='rapid'?rapid:focused)
}
$('rapid').onclick=()=>toggleSpell('rapid')
$('focus').onclick=()=>toggleSpell('focus')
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
  if(kind==='pick')pickerOrigin=page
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
  $('picker').hidden=kind!=='pick'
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
    desc=(journey?'Practice':'Level '+(index+1))+' · '+level.name
    button='Resume'
    link('How to play',()=>showMenu('help'))
    link('Practice',()=>showMenu('pick'))
    if(journey)link('Back to journey',returnToJourney)
    else link('Start over',()=>showMenu('reset'))
  } else if(kind==='pick'){
    subtitle='Practice'
    heading='Pick a level'
    desc='Your journey and stars will stay saved.'
    button='Back'
    action=()=>showMenu(pickerOrigin)
  } else if (kind==='reset'){
    subtitle='Petalshot'
    heading='Start from level 1?'
    desc='This will clear your stars and score.'
    button='Keep playing'
    link('Start over',()=>{score=0;newLevel(0)})
  } else if(kind==='win' && journey){
    subtitle='Practice · '+level.name
    heading='Three stars!'
    desc='You scored '+score.toLocaleString()+' points.'
    button='Back to journey'
    action=returnToJourney
    link('Try again',()=>practice(index))
    link('Pick a level',()=>showMenu('pick'))
  } else if(kind==='win'){
    subtitle=last?'All 27 stars collected':'Level '+(index+1)+' complete'
    heading=last?'Star archer!':['Beautiful shooting!','Right on target!','Three more stars!'][index%3]
    desc=last?'You reached Aurora Castle with '+score.toLocaleString()+' points. Pip is so proud of you!':next.tip
    button=last?'Play again':'Next · '+next.name
    action=()=>{if(last)score=0;newLevel(last?0:index+1)}
    if(last)link('Practice',()=>showMenu('pick'))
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
menu.oncancel=e=>{
  e.preventDefault()
  if(page==='pick')showMenu(pickerOrigin)
  else if(page!=='win')closeMenu()
}
window.addEventListener('blur',()=>{ if (played || drawSource || inputKeys.size) pause() })
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();sound.pause(true)}
  else if(!menu.open || page==='win')sound.pause(false)
})

function coach(message,seconds=3.5){
  $('coach').textContent=message
  $('coach').hidden=false
  coachUntil=uiTime+seconds
}
function drawAmount(){
  return drawSource?clamp((performance.now()-startDraw)/680,0,1):0
}
function movementRate(){
  const assistance=assistLevel(misses,gentle)
  return level.speed*(reduced ? .55 : 1)*[1,.74,.5,.26][assistance]
}
function plan(){
  return prepareShot(aim,rapid?1:drawAmount(),level,aspect(),assistLevel(misses,gentle),
    t=>centerAt(level,targetIndex,phase+t*movementRate(),aspect()))
}
function begin(source){
  if(drawSource || menu.open || hits===goal || (!rapid && (landed || volley.flying)))return
  played=true
  firedInPress=false
  drawSource=source
  startDraw=performance.now()
  if(!rapid) sound.draw()
}
function fire(){
  if(landed || volley.cooldown>0 || !volley.launch(plan(),level.wind,rapid))return
  lastRelease=uiTime
  firedInPress=true
  $('coach').hidden=true
  sound.shoot(rapid,level.fire,focused)
}
function release(source){
  if(!drawSource || drawSource!==source || menu.open)return
  if(!firedInPress)fire()
  drawSource=null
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
  if(e.code==='KeyR' && !e.repeat){toggleSpell('rapid');return}
  if(e.code==='KeyF' && !e.repeat){toggleSpell('focus');return}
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

function resolve(arrow,center){
  landed=arrow
  const contact=arrow.impact
  hit=contact.type==='hit'
  age=0
  if(hit){
    const points=pointsFor(contact.offset/level.radius)
    score+=points
    hits++
    misses=0
    arrow.relative={x:contact.position.x-center.x,y:contact.position.y-center.y}
    const cheer=level.web?'Butterfly free!':level.ice?'Ice shattered!':'You got it!'
    $('feedback').textContent=(points===100?'Bullseye!':points===75&&!level.ice&&!level.web?'Great shot!':cheer)+'  +'+points
    sound.hit(points===100,level)
    world.burst(contact.position,level.radius)
    updateLabels()
    save()
  } else {
    sound.miss()
    const low=contact.type==='ground'||contact.position.y<center.y-level.radius
    if(misses===2)coach('Pip’s helping you aim! Try again.')
    else if(misses===4)coach('Extra magic! Aim for the gold star.')
    else if(low)coach(rapid?'Aim a little higher.':'Hold a little longer, or aim higher.')
    else if(contact.position.y>center.y+level.radius)coach('A little lower this time.')
    else if(level.sway)coach('Try aiming just ahead of the target.')
    else coach('Line up the little circle with the star.')
  }
}

function simulate(dt){
  uiTime+=dt
  spawnAge+=dt
  moveKeys(dt)
  // Keep the player's hands, input and reward timing responsive. Scenery,
  // droplets, target and every arrow share the slowed world clock.
  slow+=((focused?slowFactor:1)-slow)*(1-Math.exp(-dt*13))
  const step=dt*slow*(volley.flying && !rapid ? .63 : 1)
  time+=step
  const rate=movementRate()
  const targetAt=t=>centerAt(level,targetIndex,phase+t*rate,aspect())
  const result=volley.advance(step,level,targetAt)
  misses+=volley.missed
  if(result){
    resolve(result.arrow,targetAt(result.elapsed))
    phase+=rate*result.elapsed
  } else if(!hit){
    phase+=step*rate
  }
  if(landed && !result){
    age+=dt
    coastAfterMiss(landed,step)
    if(age >= (hit ? 1 : rapid ? .08 : .38)){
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
      landed=null
      hit=false
    }
  }
  if(rapid && drawSource && !landed && spawnAge>.12 && (firedInPress || drawAmount()>.19))fire()
}

function position(el,x,y){
  el.style.left=(50+x*50)+'%'
  el.style.top=(50-y*50)+'%'
}
function overlay(center,draw){
  const d=level.distance
  const moving=volley.flying
  const pulling=!!drawSource&&!hit
  $('aim').hidden=(moving&&!rapid)||hit
  $('distance').hidden=hit
  position($('aim'),aim.x,aim.y)
  position($('distance'),center.x*2/(d*aspect()),(center.y-level.radius)*2/d-.085)
  $('charge').setAttribute('stroke-dashoffset',rapid?volley.cooldown/rapidInterval:1-draw)
  $('power').hidden=!pulling || rapid
  $('instructions').hidden=pulling || rapid
  $('rapidInstructions').hidden=!rapid
  $('prompt').hidden=hit || (played&&!pulling) || (rapid&&pulling)
  if(uiTime>coachUntil)$('coach').hidden=true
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
  const center=centerAt(level,targetIndex,phase,aspect())
  const draw=hit ? 0 : rapid && drawSource ? Math.min(1,drawAmount()*5,1-volley.cooldown/rapidInterval) : drawAmount()
  overlay(center,draw)
  const scale=reduced?1:hit ? clamp((.93-age)/.36,0,1): Math.min(spawnAge*4,1)
  const shot=landed || volley.arrows[0]
  world.render({dt:dt*slow,center,level,time,draw,aim,shot,hit,age,reduced,scale,
    others:volley.arrows.slice(1),
    nocked:!shot || (rapid&&!hit && volley.cooldown<rapidInterval*.72),
    recoil:Math.max(0,1-(uiTime-lastRelease)/(rapid ? .18 : .42))})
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
