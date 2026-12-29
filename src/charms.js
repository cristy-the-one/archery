import './charms.css'

const charms = {
  rainbow: {
    name: 'Rainbow aim',
    icon: `<g fill="none" stroke-width="4" stroke-linecap="round">
      <path d="M4 33a20 20 0 0 1 40 0" stroke="#ff699c"/>
      <path d="M8 33a16 16 0 0 1 32 0" stroke="#ffdb67"/>
      <path d="M12 33a12 12 0 0 1 24 0" stroke="#65ffcf"/>
      <path d="M16 33a8 8 0 0 1 16 0" stroke="#ad9dff"/>
    </g>
    <path d="M2 32q7 1 8-8 1 9 10 8-8 2-10 10Q9 34 2 32M32 13q5 0 6-7 1 7 6 7-5 1-6 7-1-6-6-7" fill="#ffffef"/>`
  },
  frost: {
    name: 'Freeze',
    icon: `<path id="iceBranch" fill="none" stroke="#92faff" stroke-width="3.3" stroke-linecap="round"
      d="M24 24V3m-6 5 6 6 6-6"/>
      <use href="#iceBranch" transform="rotate(60 24 24)"/>
      <use href="#iceBranch" transform="rotate(120 24 24)"/>
      <use href="#iceBranch" transform="rotate(180 24 24)"/>
      <use href="#iceBranch" transform="rotate(240 24 24)"/>
      <use href="#iceBranch" transform="rotate(300 24 24)"/>
      <path fill="white" d="m24 13 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z"/>`
  },
  sparkle: {
    name: 'Double points',
    icon: `<path d="M15 12q2 15 14 17-11 0-14 16Q12 30 1 29q12-2 14-17M33 1q2 13 14 16-11 1-14 16-2-14-14-16Q31 14 33 1"
      stroke="#fff9ac" stroke-width="1.8" stroke-linejoin="round" fill="url(#shine)"/>
      <path fill="#fffdf5" d="M33 8l2 7 6 2-6 1-2 8-2-8-6-1 6-2Z"/>`
  }
}

export function createCharms() {
  const row = document.createElement('div')
  row.id = 'charms'
  row.setAttribute('role','status')
  const badges = Object.entries(charms).map(([kind,{name,icon}])=>{
    const badge = document.createElement('div')
    badge.className = 'charm ' + kind
    badge.hidden = true
    badge.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${icon}</svg>
      <span>${name}<span class="charm-time"><i></i></span></span>`
    row.append(badge)
    return { kind, badge, meter:badge.querySelector('i') }
  })
  document.getElementById('hud').append(row)

  // Use simulation time supplied by the game. Timers stop when it pauses.
  return function update(bonuses) {
    for (const {kind,badge,meter} of badges) {
      const left = bonuses[kind] ?? 0
      const hidden = left <= 0
      if (badge.hidden !== hidden) badge.hidden = hidden
      if (!hidden) meter.style.transform = 'scaleX('+left+')'
    }
  }
}
