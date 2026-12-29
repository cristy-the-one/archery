import glade from './sounds/glade.mp3'
import release from './sounds/release.mp3'
import star from './sounds/star.mp3'

export function createSound() {
  let context, master, tension, drizzle, noise
  let muted = false, paused = false, raining = false
  const clips = new Map()
  const audible = () => context && !muted && !paused

  function volume(level) {
    const node = context.createGain()
    node.gain.value = level
    node.connect(master)
    return node
  }

  function play(clip, level, speed = 1) {
    if (!clips.has(clip) || (!audible() && clip !== glade)) return
    const sound = context.createBufferSource()
    sound.buffer = clips.get(clip)
    sound.playbackRate.value = speed
    const gain = volume(level)
    if (clip === glade) {
      // The final 480 ms repeat the start, keeping the loop inside MP3 padding.
      sound.loop = true
      sound.loopStart = 0.24
      sound.loopEnd = 26.64
      gain.gain.setValueAtTime(0, context.currentTime)
      gain.gain.linearRampToValueAtTime(level, context.currentTime + 1.2)
    }
    sound.connect(gain)
    sound.start()
  }

  async function load(clip) {
    try {
      const data = await (await fetch(clip)).arrayBuffer()
      clips.set(clip, await context.decodeAudioData(data))
      if (clip === glade) play(glade, 0.36)
    } catch {
      // The game is also playable if the browser lacks a compatible decoder.
    }
  }

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    if (!context) {
      context = new Audio()
      master = context.createGain()
      master.gain.value = audible() ? 0.8 : 0
      master.connect(context.destination)
      for (const clip of [release, star, glade]) load(clip)
      if(raining)rain(true)
    }
    if (context.state !== 'running') context.resume().catch(() => {})
  }

  function sync() {
    if (!context) return
    if (!audible()) stopDraw()
    master.gain.setTargetAtTime(audible() ? 0.8 : 0, context.currentTime, 0.018)
  }

  // Short pitch sweeps give the wood and buttons a soft, percussive sound.
  function pulse(from, to, seconds, level) {
    if (!audible()) return
    const t = context.currentTime
    const tone = context.createOscillator()
    tone.frequency.setValueAtTime(from, t)
    tone.frequency.exponentialRampToValueAtTime(to, t + seconds)
    const shape = volume(0)
    shape.gain.setValueAtTime(0, t)
    shape.gain.linearRampToValueAtTime(level, t + 0.006)
    shape.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    tone.connect(shape)
    tone.start()
    tone.stop(t + seconds)
  }

  function draw() {
    if (!audible()) return
    stopDraw()
    const t = context.currentTime
    const string = context.createOscillator()
    string.type = 'triangle'
    string.frequency.setValueAtTime(146, t)
    string.frequency.exponentialRampToValueAtTime(370, t + 0.68)
    tension = volume(0)
    tension.gain.setValueAtTime(0, t)
    tension.gain.linearRampToValueAtTime(0.018, t + 0.55)
    tension.gain.linearRampToValueAtTime(0, t + 0.83)
    string.connect(tension)
    string.start()
    string.stop(t + 0.84)
  }

  function stopDraw() {
    if (!tension) return
    const t = context.currentTime
    const level = tension.gain.value
    tension.gain.cancelScheduledValues(t)
    tension.gain.setValueAtTime(level, t)
    tension.gain.setTargetAtTime(0, t, 0.01)
    tension = null
  }

  // Filtered noise for the showers, a warm rush of fire, and cracking ice.
  // Share one buffer so a held volley doesn't allocate samples per arrow.
  function rustle(cutoff, level, seconds) {
    if(!noise){
      noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate)
      const samples=noise.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    }
    const source=context.createBufferSource()
    source.buffer=noise
    const filter=context.createBiquadFilter()
    filter.type='bandpass'
    filter.frequency.value=cutoff
    const shape=volume(level)
    source.connect(filter).connect(shape)
    const t=context.currentTime
    if(seconds){
      shape.gain.exponentialRampToValueAtTime(.0001,t+seconds)
      filter.frequency.exponentialRampToValueAtTime(cutoff*.42,t+seconds)
      source.start(t,Math.random()*2)
      source.stop(t+seconds)
    }else{
      source.loop=true
      source.start()
    }
    return shape
  }
  function rain(enabled){
    raining=enabled
    if(!context)return
    if(enabled && !drizzle)drizzle=rustle(2100,0)
    drizzle?.gain.setTargetAtTime(enabled ? .038 : 0,context.currentTime,.3)
  }

  return {
    unlock, draw, stopDraw, rain,
    mute(enabled) { muted = enabled; sync() },
    pause(enabled) { paused = enabled; sync() },
    shoot(rapid,fire,slow) {
      stopDraw()
      play(release, rapid ? .39 : .67, (slow ? .74 : .95) + Math.random() * .09)
      if(audible() && fire)rustle(900,.13,.28)
    },
    spell(on) { pulse(on?380:900,on?900:380,.2,.055) },
    pop(kind) {
      if(!audible())return
      // Short rubber snap, then two soft, shimmering overtones.
      rustle(2200,.075,.065)
      pulse(675,95,.103,.105)
      const glow=kind==='frost' ? 1850 : kind==='rainbow' ? 1270 : 1570
      pulse(glow,glow*1.12,.36,.038)
      pulse(glow*1.99,glow*2.18,.24,.018)
    },
    hit(bullseye,level) {
      if(audible() && level.ice){
        rustle(5100,.17,.35)
        pulse(2070,1560,.18,.027)
        pulse(3450,1960,.29,.02)
      }
      if(level.web)pulse(510,1450,.29,.04)
      pulse(240, 66, 0.17, 0.14)
      play(star, bullseye ? 0.62 : 0.4, bullseye ? 1.13 : 0.93)
    },
    miss() { pulse(175, 68, 0.13, 0.08) },
    win() { play(star, 0.55, 0.77) },
    click() { pulse(740, 410, 0.075, 0.048) },
  }
}
