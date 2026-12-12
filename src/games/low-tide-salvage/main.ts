import './style.css'
import { makeChart } from './chart'
import { buy, costs, deliveryDocks, deliveryLabel, dist, dock, ferryRamp, highTide, inMarket, jobs, lowTideDuration, marketStart, nearCargo, passCenter, rampOpen, reef, setWinch, start, state, step, targets, tidePeriod, wreck } from './game'

declare global {
  interface Window {
    render_game_to_text: () => string
    advanceTime: (ms: number) => void
  }
}

function get<T extends HTMLElement>(id: string) {
  return document.getElementById(id) as T
}

const canvas = get<HTMLCanvasElement>('harbor')
canvas.tabIndex = 0
const drawChart = makeChart(canvas)
const keys = new Set<string>()
const arrows = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'])
const stick = get<HTMLButtonElement>('stick')
const winch = get<HTMLButtonElement>('winch')
const startButton = get<HTMLButtonElement>('start-btn')
const pause = get<HTMLButtonElement>('pause')
const propButton = get<HTMLButtonElement>('prop')
const winchUpgrade = get<HTMLButtonElement>('winch-upgrade')
const overlay = get('overlay')
const header = get('overlay-title')
const label = get('overlay-label')
const copy = get('overlay-copy')
const status = get('status')
const credit = get('credits')
const cargoLabel = get('cargo')
const tide = get('tide-label')
const time = get('tide-time')
const phaseHint = get('tide-hint')
const fill = get('tide-fill')
const touch = get('touch-controls')
let steer = { x: 0, y: 0 }
let steerPointer: number | null = null
let capturePointer: number | null = null

const rows = jobs.map((job, i) => {
  const row = document.createElement('li')
  row.innerHTML = `<span class="job-index">${String(i + 1).padStart(2, '0')}</span><div><h3>${job.title}</h3><p>${job.description}</p><small></small></div>`
  get('jobs').append(row)
  return row
})
function write(element: HTMLElement, value: string) {
  if (element.textContent !== value) element.textContent = value
}
function showOverlay() {
  const paused = state.mode === 'paused'
  const done = state.save.job === jobs.length
  const arriving = state.mode === 'arrival' || (state.mode === 'ready' && state.save.job === marketStart)
  const returning = state.save.job > 0 || state.save.banked.length > 0
  const chapter = inMarket() ? 'FLOODED MARKET' : 'FISHING PIER'
  write(label, done ? 'HARBOR RESTORED' : paused ? `${chapter} · PAUSED` : chapter)
  const title = done ? 'The ferry is running.' : paused ? 'Taking a breather?' : arriving ? 'The market is flooded.' : returning ? 'Back at the dock.' : 'The harbor<br>needs you.'
  if (header.innerHTML !== title) header.innerHTML = title
  if (done) write(copy, 'Both districts are restored. The ferry route leads to the Ship Graveyard.')
  else if (paused) write(copy, 'Your boat and cargo will be right here.')
  else if (arriving) write(copy, 'Clear the ferry ramp to open a second drop-off point.')
  else if (returning) write(copy, 'Pick up where you left off in the captain’s log.')
  else write(copy, 'Winch cargo out of the shallows and tow it home to reopen the pier.')
  write(startButton, done ? 'Start a new save ↗' : paused ? 'Resume ↗' : arriving ? 'Enter the market ↗' : returning ? 'Resume jobs ↗' : 'Launch boat ↗')
}
function refreshLog() {
  write(get('district'), inMarket() ? 'Flooded Market' : 'Fishing Pier')
  write(get('chapter-log'), inMarket() ? 'Chapter 2 of 2' : 'Chapter 1 of 2')
  for (const [i, row] of rows.entries()) {
    row.hidden = (i >= marketStart) !== inMarket()
    const current = i === state.save.job
    const complete = i < state.save.job
    row.className = current ? 'active' : complete ? 'done' : 'locked'
    if (current) row.setAttribute('aria-current', 'step')
    else row.removeAttribute('aria-current')
    write(row.querySelector('small')!, current ? `${state.save.banked.length} / ${jobs[i].cargo.length} recovered` : complete ? 'Delivered' : 'Locked')
  }
  write(credit, String(state.save.credits))
  propButton.disabled = state.save.prop || state.save.credits < costs.prop
  winchUpgrade.disabled = state.save.winch || state.save.credits < costs.winch
  write(propButton.querySelector('b')!, state.save.prop ? 'FITTED' : `${costs.prop} CR`)
  write(winchUpgrade.querySelector('b')!, state.save.winch ? 'FITTED' : `${costs.winch} CR`)
}

let lastLog = ''
let lastMode = ''
function render() {
  drawChart()
  const playing = state.mode === 'playing'
  const canPause = playing || state.mode === 'paused'
  if (lastMode !== state.mode) {
    overlay.hidden = playing
    touch.hidden = !playing
    pause.disabled = !canPause
    pause.setAttribute('aria-label', playing ? 'Pause game' : 'Resume game')
    write(pause, state.mode === 'paused' ? '▶' : 'Ⅱ')
    if (!playing) showOverlay()
    if (state.mode === 'arrival' || state.mode === 'complete') startButton.focus({ preventScroll: true })
    lastMode = state.mode
  }
  const log = JSON.stringify(state.save)
  if (log !== lastLog) {
    refreshLog()
    lastLog = log
  }
  const high = highTide()
  const phase = state.elapsed % tidePeriod
  const duration = high ? tidePeriod - lowTideDuration : lowTideDuration
  const remaining = (high ? tidePeriod : lowTideDuration) - phase
  write(tide, high ? 'HIGH TIDE' : 'LOW TIDE')
  tide.parentElement!.classList.toggle('high', high)
  write(time, `0:${String(Math.ceil(remaining)).padStart(2, '0')}`)
  write(phaseHint, high ? 'Pass opens in' : 'Pass closes in')
  fill.style.setProperty('--remaining', (remaining / duration).toFixed(3))
  const nearby = nearCargo()
  let message = 'Follow a salvage marker.'
  if (state.mode === 'arrival') message = 'Fishing Pier restored. Flooded Market unlocked.'
  else if (state.mode === 'ready') message = 'Launch from the main dock.'
  else if (state.save.job === jobs.length) message = 'Flooded Market restored.'
  else if (state.mode === 'paused') message = 'Paused.'
  else if (state.obstruction === 'tide') message = inMarket() ? 'Wait for low tide or take the south channel.' : 'High tide blocks the pass. Hold here until it opens.'
  else if (state.obstruction === 'reef') message = inMarket() ? 'Seawall ahead. Use the pass or round the south end.' : 'The reef is solid. Line up with the marked pass.'
  else if (state.obstruction === 'wreck') message = 'Wreck ahead. Steer around either end.'
  else if (state.obstruction === 'island') message = 'Gull Rock blocks the way. Follow the shoreline.'
  else if (state.obstruction === 'stalls') message = 'Flooded stalls ahead. Steer around them.'
  else if (state.cargo?.delivery && rampOpen() && [dock, ferryRamp].some(destination =>
    destination.id !== state.cargo?.delivery && dist(state.boat, destination) < 49)) message = `This cargo goes to ${deliveryLabel()}.`
  else if (state.messageTime > 0) message = state.message
  else if (state.cargo && !inMarket() && state.boat.x > reef.right) message = 'Bring your tow back through the reef pass at low tide.'
  else if (state.cargo) message = `Tow to ${deliveryLabel()}.`
  else if (state.save.job === marketStart + 1 && !nearby) message = 'Reach the generator via the pass or the south channel.'
  else if (nearby) message = 'Hold the winch, then release when the ring fills.'
  else if (state.save.job === 2 && state.save.banked.includes(0) && state.boat.x < reef.left) message = 'The bell is east of the reef. Go through the pass at low tide.'
  write(status, message)
  cargoLabel.hidden = !state.cargo
  if (state.cargo) write(cargoLabel, `${state.cargo.mass > 1 ? 'HEAVY' : 'LIGHT'} TOW · ${state.cargo.name}`)
  winch.classList.toggle('holding', state.winching)
}

function clearInputs() {
  keys.clear()
  steer = { x: 0, y: 0 }
  steerPointer = null
  capturePointer = null
  stick.style.setProperty('--x', '0px')
  stick.style.setProperty('--y', '0px')
  state.winching = false
  state.charge = 0
}
function togglePause() {
  if (state.mode !== 'playing' && state.mode !== 'paused') return
  state.mode = state.mode === 'playing' ? 'paused' : 'playing'
  clearInputs()
  render()
  if (state.mode === 'playing') canvas.focus({ preventScroll: true })
  else startButton.focus({ preventScroll: true })
}
function fullscreen() {
  const next = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
  next?.catch(() => undefined)
}
function update(dt: number) {
  const x = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
  const y = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'))
  step(dt, x || steer.x, y || steer.y)
}

startButton.addEventListener('click', () => {
  start()
  clearInputs()
  render()
  canvas.focus({ preventScroll: true })
})
pause.addEventListener('click', togglePause)
get('fullscreen').addEventListener('click', fullscreen)
propButton.addEventListener('click', () => { buy('prop'); render(); canvas.focus({ preventScroll: true }) })
winchUpgrade.addEventListener('click', () => { buy('winch'); render(); canvas.focus({ preventScroll: true }) })

window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  const key = event.key.toLowerCase()
  if (!event.repeat && (key === 'p' || (key === 'escape' && !document.fullscreenElement))) togglePause()
  if (key === 'f' && !event.repeat) fullscreen()
  if (state.mode !== 'playing') return
  if (arrows.has(key) || (key === ' ' && !(event.target instanceof HTMLButtonElement))) {
    event.preventDefault()
    if (!event.repeat && key === ' ') setWinch(true)
    keys.add(key)
  }
})
window.addEventListener('keyup', event => {
  if (keys.delete(event.key.toLowerCase()) && event.key === ' ') {
    event.preventDefault()
    setWinch(false)
  }
})
window.addEventListener('blur', clearInputs)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') togglePause()
})
function steerTo(event: PointerEvent) {
  const box = stick.getBoundingClientRect()
  const x = (event.clientX - box.left - box.width / 2) / 22
  const y = (event.clientY - box.top - box.height / 2) / 22
  const limit = Math.max(1, Math.hypot(x, y))
  steer = { x: x / limit, y: y / limit }
  stick.style.setProperty('--x', `${steer.x * 17}px`)
  stick.style.setProperty('--y', `${steer.y * 17}px`)
}
stick.addEventListener('pointerdown', event => {
  if (steerPointer !== null) return
  steerPointer = event.pointerId
  stick.setPointerCapture(event.pointerId)
  steerTo(event)
})
stick.addEventListener('pointermove', event => {
  if (event.pointerId === steerPointer) steerTo(event)
})
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stick.addEventListener(name, raw => {
    if ((raw as PointerEvent).pointerId !== steerPointer) return
    steerPointer = null
    steer = { x: 0, y: 0 }
    stick.style.setProperty('--x', '0px')
    stick.style.setProperty('--y', '0px')
  })
}
winch.addEventListener('pointerdown', event => {
  if (capturePointer !== null) return
  capturePointer = event.pointerId
  winch.setPointerCapture(event.pointerId)
  setWinch(true)
})
winch.addEventListener('pointerup', event => {
  if (event.pointerId !== capturePointer) return
  capturePointer = null
  setWinch(false)
})
for (const name of ['pointercancel', 'lostpointercapture']) {
  winch.addEventListener(name, raw => {
    if ((raw as PointerEvent).pointerId !== capturePointer) return
    capturePointer = null
    state.winching = false
    state.charge = 0
  })
}

window.render_game_to_text = () => JSON.stringify({
  coordinates: 'Top left origin. X points right, Y down.',
  mode: state.mode,
  job: state.save.job + 1,
  credits: state.save.credits,
  banked: state.save.banked,
  upgrades: { propeller: state.save.prop, winch: state.save.winch },
  boat: { x: Math.round(state.boat.x), y: Math.round(state.boat.y), speed: Math.round(state.speed) },
  dock,
  tide: highTide() ? 'high' : 'low',
  reefPass: { ...passCenter(), open: !highTide() },
  district: inMarket() ? 'Flooded Market' : 'Fishing Pier',
  docks: rampOpen() ? [dock, ferryRamp] : [dock],
  deliveryDocks: state.cargo ? deliveryDocks() : [],
  nextDistrict: state.save.job === jobs.length ? 'Ship Graveyard' : null,
  wreck,
  obstruction: state.obstruction,
  elapsed: Number(state.elapsed.toFixed(2)),
  charge: state.charge,
  cargo: state.cargo?.name ?? null,
  tow: state.cargo ? state.tow : null,
  targets: targets().map(({ name, x, y, mass }) => ({ name, x, y, mass })),
  status: status.textContent,
})

let manual = false
window.advanceTime = ms => {
  manual = true
  const frames = Math.max(1, Math.round(ms / (1000 / 60)))
  for (let i = 0; i < frames; i++) update(1 / 60)
  render()
}
let previous = performance.now()
function frame(now: number) {
  const dt = Math.min(0.033, (now - previous) / 1000)
  previous = now
  if (!manual && dt > 0) update(dt)
  render()
  requestAnimationFrame(frame)
}
render()
requestAnimationFrame(frame)
