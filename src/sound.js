import glade from './sounds/glade.mp3'
import release from './sounds/release.mp3'
import star from './sounds/star.mp3'

export function createSound() {
  let context, master, tension
  let muted = false, paused = false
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

  return {
    unlock, draw, stopDraw,
    mute(enabled) { muted = enabled; sync() },
    pause(enabled) { paused = enabled; sync() },
    shoot() { stopDraw(); play(release, 0.67, 0.95 + Math.random() * 0.09) },
    hit(bullseye) {
      pulse(240, 66, 0.17, 0.14)
      play(star, bullseye ? 0.62 : 0.4, bullseye ? 1.13 : 0.93)
    },
    miss() { pulse(175, 68, 0.13, 0.08) },
    win() { play(star, 0.55, 0.77) },
    click() { pulse(740, 410, 0.075, 0.048) },
  }
}
