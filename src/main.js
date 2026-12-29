import { coastAfterMiss, GROUND_Y } from './physics.js'
import { Volley, rapidInterval, slowFactor } from './volley.js'
import { levels, festival, goal, prepareShot, assistLevel } from './levels.js'
import { Field, clearedIds } from './field.js'
import { createCharms } from './charms.js'
import { createScene } from './scene.js'
import { createSound } from './sound.js'

const $ = id => document.getElementById(id)
const canvas = $('game')
const menu = $('menu')
const sound = createSound()
const updateCharms=createCharms()
const labels=[...document.querySelectorAll('.distance')]
const balloonLabels=[...document.querySelectorAll('.balloon')]
const popups=[]
const clamp = (n, low, high) => Math.min(high, Math.max(low,n))
const aspect = () => innerWidth/innerHeight
const inputKeys = new Set()
const aim = {x:0, y:.092}

const saveKey = 'petalshot.v1'
let progress = {}
try { progress = JSON.parse(localStorage.getItem(saveKey)) || {} } catch {}
const count = n => Number.isSafeInteger(n) && n>0 ? n : 0
let index = Math.min(count(progress.index),levels.length-1)
const initialHits = Math.min(count(progress.hits),goal)
let score = count(progress.score)
let muted = !!progress.muted
let gentle = !!progress.gentle
let reduced = progress.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches
let level = levels[index]
let field = new Field(level,clearedIds(initialHits,progress.cleared))
let journey=null, pickerOrigin='pause'
let world
let page, missedArrow, drawSource, startDraw, coachUntil
const volley=new Volley()
let rapid=false, focused=false, firedInPress=false
let uiTime=0, lastRelease=-1, slow=1
let time=0, misses=0, keyTime=0, lastHit=-1
let played=false, keyboard=false
let lastFrame=performance.now()

function journeyState(){
  return journey || {index,hits:field.hits,cleared:field.cleared,score}
}

function save(){
  try {
    const saved=journeyState()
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
  $('level').textContent=level.endless ? 'Free play' : (journey?'Practice · ':'Level ')+(index+1)
  $('name').textContent=level.name
  $('points').textContent=score.toLocaleString()
  for(const label of labels)label.textContent=level.distance+' m'
  $('progress').hidden=!!level.endless
  $('tally').hidden=!level.endless
  $('tally').textContent=field.hits + (field.hits===1?' target':' targets')
  $('progress').setAttribute('aria-label',field.hits+' of '+goal+' targets hit')
  document.querySelectorAll('#progress svg').forEach((el,i)=>el.classList.toggle('earned',i<field.hits))
  const wind=level.wind.x
  $('wind').hidden=!wind
  $('wind').textContent=(wind<0?'←  ':'')+Math.abs(wind)+' m/s'+(wind>0?'  →':'')
}
function newLevel(i,cleared=[]){
  index=i
  level=i===levels.length ? festival : levels[i]
  field=new Field(level,cleared)
  misses=0
  field.view(aspect(),reduced,movementRate())
  lastHit=lastRelease=-1
  volley.clear()
  world.reset()
  missedArrow=null
  for(const popup of popups)popup.el.remove()
  popups.length=0
  $('coach').hidden=true
  if(keyboard){
    const first=field.snapshot().targets[0]?.center
    aim.x=first?first.x*2/(aspect()*level.distance):0
    aim.y=first?first.y*2/level.distance:.092
  }
  updateLabels()
  save()
  closeMenu()
  render(0)
  if(field.complete)showMenu('win')
}

// Practice can begin before or after a level. Only the journey writes stars
// to disk, even if a player changes settings or reloads during practice.
function practice(i){
  journey=journeyState()
  score=0
  newLevel(i)
}
function returnToJourney(){
  const saved=journey
  journey=null
  score=saved.score
  newLevel(saved.index,saved.cleared)
}
$('festival').onclick=()=>practice(levels.length)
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
  distance.textContent='Level '+(i+1)+' · '+(range.concurrent===1?'1 at a time':range.concurrent+' at once')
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
  $('picker').hidden=$('festival').hidden=kind!=='pick'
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
    desc=level.endless?'Balloon Festival · '+field.hits+' targets':(journey?'Practice':'Level '+(index+1))+' · '+level.name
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
  const help=field.sightHelp(aim,assistLevel(misses,gentle))
  return prepareShot(aim,rapid?1:drawAmount(),field.range,aspect(),help,
    (t,point)=>field.nearest(point,t)?.center || point)
}
function begin(source){
  if(drawSource || menu.open || field.complete || (!rapid && (volley.flying || !field.ready)))return
  played=true
  firedInPress=false
  drawSource=source
  startDraw=performance.now()
  if(!rapid) sound.draw()
}
function fire(){
  if(!field.ready || field.complete || volley.cooldown>0 || !volley.launch(plan(),level.wind,rapid))return
  missedArrow=null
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

function celebrate(text,center){
  const el=document.createElement('span')
  el.textContent=text
  if(level.concurrent>1 || center.kind){
    el.className='local-hit'
    const d=level.distance
    position(el,clamp(2*center.x/d/aspect(),-.67,.67),clamp(2*center.y/d+.14,-.25,.55))
  }else{
    el.className='single-hit'
  }
  $('feedback').append(el)
  popups.push({el,until:uiTime+.92})
}

function resolve(event){
  const {type,center,points,arrow,bullseye}=event
  if(type==='miss'){
    if(uiTime-lastHit<.62)return
    misses++
    if(volley.flying || (rapid&&drawSource))return
    missedArrow=arrow
    missedArrow.age=0
    sound.miss()
    const {position,type:surface}=arrow.impact
    if(misses===2)coach('Pip’s helping you aim! Try again.')
    else if(misses===4)coach('Extra magic! Aim for the gold star.')
    else if(surface==='ground'||(center && position.y<center.y-field.range.radius))coach(rapid?'Aim a little higher.':'Hold a little longer, or aim higher.')
    else if(center && position.y>center.y+field.range.radius)coach('A little lower this time.')
    else if(level.sway)coach('Try aiming just ahead of the target.')
    else coach('Line up the little circle with the star.')
    return
  }
  misses=0
  score+=points
  lastHit=uiTime
  $('coach').hidden=true
  if(type==='balloon'){
    sound.pop(center.kind)
    world.pop(center.kind,{x:center.x,y:center.y,z:-level.distance},center.radius,reduced)
    celebrate('+'+points,center)
  }else{
    const cheer=level.web?'Butterfly free!':level.ice?'Ice shattered!':'You got it!'
    const praise=bullseye?'Bullseye!':level.concurrent===1?cheer:''
    celebrate((praise?praise+'  ':'')+'+'+points,center)
    sound.hit(bullseye,level)
    world.burst(arrow.impact.position,field.range.radius)
  }
  updateLabels()
  save()
  if(field.complete){
    volley.clear()
    cancelDraw()
  }
}

function simulate(dt){
  uiTime+=dt
  moveKeys(dt)
  while(popups.length && popups[0].until<uiTime)popups.shift().el.remove()
  slow+=((focused?slowFactor:1)-slow)*(1-Math.exp(-dt*13))
  const step=dt*slow*(volley.flying && !rapid ? .63 : 1)
  time+=step
  field.view(aspect(),reduced,movementRate())
  if(missedArrow){
    missedArrow.age+=dt
    coastAfterMiss(missedArrow,step)
    if(missedArrow.age>.36)missedArrow=null
  }
  // Apply each pop at its instant of contact. The next arrow in the same
  // frame may encounter a newly frozen disk or earn double points.
  let advanced=0
  for(const {arrow,elapsed} of volley.advance(step,level.distance)){
    const part=clamp(elapsed-advanced,0,step-advanced)
    if(part>0)field.advance(part,dt*part/step)
    advanced+=part
    const event=field.resolve(arrow)
    if(event)resolve(event)
  }
  if(step>advanced)field.advance(step-advanced,dt*(1-advanced/step))
  if(field.complete){
    if(field.finishAge>=1){
      sound.win()
      showMenu('win')
    }
    return
  }
  if(rapid && drawSource && (firedInPress || drawAmount()>.19))fire()
}

function position(el,x,y){
  el.style.left=(50+x*50)+'%'
  el.style.top=(50-y*50)+'%'
}
function overlay(targets,balloons,draw){
  const d=level.distance
  const pulling=!!drawSource
  $('aim').hidden=(volley.flying&&!rapid) || !field.ready
  position($('aim'),aim.x,aim.y)
  const active=targets.filter(t=>!t.hit)
  labels.forEach((label,i)=>{
    const disk=active[i]
    label.hidden=!disk
    if(disk){
      const {x,y}=disk.center
      position(label,x*2/(d*aspect()),(y-field.range.radius)*2/d-.085)
      const nearAim=Math.hypot(x/d-aim.x*aspect()/2,(y-field.range.radius)/d-.0425-aim.y/2)<.063
      label.style.opacity=nearAim ? '.16' : '1'
    }
  })
  balloonLabels.forEach((label,i)=>{
    const b=balloons[i]
    label.hidden=!b
    if(b)position(label,b.x*2/(d*aspect()),b.y*2/d)
  })
  $('charge').setAttribute('stroke-dashoffset',rapid?volley.cooldown/rapidInterval:1-draw)
  $('power').hidden=!pulling || rapid
  $('instructions').hidden=pulling || rapid
  $('rapidInstructions').hidden=!rapid
  $('prompt').hidden=!field.ready || (played&&!pulling) || (rapid&&pulling)
  updateCharms(field.bonuses)
  if(uiTime>coachUntil || (!$('prompt').hidden && Object.values(field.charms).some(Boolean)))$('coach').hidden=true
  $('prediction').hidden=true
  if(pulling){
    $('power').firstElementChild.textContent=draw>=1?'Release!':'Drawing'
    $('power').lastElementChild.firstElementChild.style.transform='scaleX('+draw+')'
    const p=plan().impact?.position
    if(p && p.y>GROUND_Y){
      position($('prediction'),p.x*2/(d*aspect()),p.y*2/d)
      $('prediction').hidden=false
    }
  }
  $('landscape').style.transform=reduced?'':'scale(1.025) translate('+(-aim.x*.8)+'%,'+aim.y*.75+'%)'
}
function render(dt){
  const {targets,balloons}=field.snapshot()
  const draw=!field.ready ? 0 : rapid && drawSource ? Math.min(1,drawAmount()*5,1-volley.cooldown/rapidInterval) : drawAmount()
  overlay(targets,balloons,draw)
  const shot=volley.arrows[0] || missedArrow
  world.render({dt:dt*slow,targets,balloons,level:field.range,time,draw,aim,shot,hit:uiTime-lastHit<.16,reduced,
    others:volley.arrows.slice(1),
    nocked:field.ready && (!volley.flying || (rapid && volley.cooldown<rapidInterval*.72)),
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
  field.view(aspect(),reduced,movementRate())
  updateLabels()
  updateSound()
  render(0)
  $('loading').hidden=true
  if(field.complete)showMenu('win')
  requestAnimationFrame(frame)
} catch(error){
  $('loading').textContent='This glade needs WebGL 2. Try opening the game in Chrome or Edge with graphics acceleration on.'
  console.error(error)
}
