export type Point = { x: number; y: number }
type DockId = 'main' | 'ramp'
type Cargo = Point & {
  name: string
  mass: number
  reward: number
  icon: 'bike' | 'crate' | 'anchor' | 'wheel' | 'bell' | 'generator' | 'motor'
  delivery?: DockId
}
type Job = { title: string; description: string; cargo: Cargo[] }
export const width = 900
export const height = 620
export const dock = { x: 139, y: 465, name: 'Main Dock', id: 'main' as const }
export const ferryRamp = { x: 364, y: 350, name: 'Ferry Ramp', id: 'ramp' as const }
export const marketStart = 3
export const island = { x: 453, y: 303, rx: 120, ry: 74 }
export const reef = { left: 642, right: 702, top: 336, bottom: 420, end: height }
export const wreck = { x: 425, y: 493, rx: 65, ry: 30 }
const boatClearance = 10
export const marketWall = { left: 459, right: 521, top: 303, bottom: 397, end: 488 }
export const marketStalls = [
  { x: 262, y: 294, rx: 66, ry: 34 },
  { x: 342, y: 466, rx: 54, ry: 30 },
  { x: 682, y: 464, rx: 62, ry: 34 },
]
export const jobs: Job[] = [
  { title: 'Clear the slip', description: 'Recover the bicycle to reopen the main dock.', cargo: [
    { name: 'Rusted bicycle', icon: 'bike', x: 259, y: 419, mass: 1, reward: 25 },
  ] },
  { title: 'Recover the moorings', description: 'Bring home the crate and steer around the wreck to reach the anchor.', cargo: [
    { name: 'Supply crate', icon: 'crate', x: 325, y: 493, mass: 1, reward: 20 },
    { name: 'Lost anchor', icon: 'anchor', x: 568, y: 493, mass: 3, reward: 35 },
  ] },
  { title: 'Ring the pier bell', description: 'Recover the wheel. Cross the reef at low tide to reach the bell.', cargo: [
    { name: 'Steering wheel', icon: 'wheel', x: 296, y: 219, mass: 1, reward: 20 },
    { name: 'Pier bell', icon: 'bell', x: 808, y: 294, mass: 3, reward: 40 },
  ] },
  { title: 'Clear the ferry ramp', description: 'Tow the broken stall to the main dock. The crew can then reopen the ramp for deliveries.', cargo: [
    { name: 'Broken stall', icon: 'crate', x: 319, y: 533, mass: 2, reward: 25 },
  ] },
  { title: 'Restore market power', description: 'Bring the generator back through the low-tide pass or around the seawall. Either dock can take it.', cargo: [
    { name: 'Shop generator', icon: 'generator', x: 746, y: 343, mass: 4, reward: 50 },
  ] },
  { title: 'Restart the ferry', description: 'Deliver the route ledger to the main dock and the motor to the ferry ramp.', cargo: [
    { name: 'Route ledger', icon: 'crate', x: 258, y: 193, mass: 1, reward: 20, delivery: 'main' },
    { name: 'Ferry motor', icon: 'motor', x: 762, y: 525, mass: 3, reward: 40, delivery: 'ramp' },
  ] },
]

const storageKey = 'low-tide-salvage.v1'
export const costs = { prop: 25, winch: 45 }
export type Upgrade = keyof typeof costs
type Save = { job: number; credits: number; banked: number[]; prop: boolean; winch: boolean }
function readSave(): Save {
  const blank = { job: 0, credits: 0, banked: [], prop: false, winch: false }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Save | null
    if (!saved || !Number.isInteger(saved.job) || saved.job < 0 || saved.job > jobs.length) return blank
    return saved
  } catch {
    return blank
  }
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state.save))
  } catch {
    // The game remains playable in browsers with storage disabled.
  }
}

export const state = {
  save: readSave(),
  mode: 'ready' as 'ready' | 'playing' | 'paused' | 'arrival' | 'complete',
  boat: { ...dock, angle: -0.5 },
  elapsed: 0,
  cargo: null as Cargo | null,
  tow: { x: dock.x, y: dock.y },
  charge: 0,
  winching: false,
  message: '',
  messageTime: 0,
  speed: 0,
  obstruction: null as 'reef' | 'tide' | 'island' | 'wreck' | 'stalls' | null,
}
export const inMarket = () => state.save.job >= marketStart
export const rampOpen = () => inMarket() && state.save.job > marketStart
export const activeWall = () => inMarket() ? marketWall : reef
export function passCenter() {
  const { left, right, top, bottom } = activeWall()
  return { x: (left + right) / 2, y: (top + bottom) / 2 }
}
export function deliveryDocks(cargo = state.cargo) {
  const docks = rampOpen() ? [dock, ferryRamp] : [dock]
  return cargo?.delivery ? docks.filter(destination => destination.id === cargo.delivery) : docks
}
export function deliveryLabel() {
  return deliveryDocks().map(destination => destination.name).join(' or ')
}
export const tidePeriod = 18
export const lowTideDuration = 8
export const highTide = () => state.elapsed % tidePeriod >= lowTideDuration
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const inEllipse = (p: Point, area: typeof island, margin = 0) =>
  ((p.x - area.x) / (area.rx + margin)) ** 2 + ((p.y - area.y) / (area.ry + margin)) ** 2 < 1

export const targets = () => jobs[state.save.job]?.cargo.filter(cargo =>
  !state.save.banked.includes(jobs[state.save.job].cargo.indexOf(cargo)) && cargo !== state.cargo) ?? []
export const magnetRange = 62
export const chargeNeeded = 0.42
export const nearCargo = () => targets().find(cargo =>
  dist(cargo, state.boat) < magnetRange &&
  ![0.25, 0.5, 0.75].some(fraction => {
    const point = {
      x: state.boat.x + (cargo.x - state.boat.x) * fraction,
      y: state.boat.y + (cargo.y - state.boat.y) * fraction,
    }
    return obstruction(state.boat, point) !== null
  }))

function notify(message: string) {
  state.message = message
  state.messageTime = 3.2
}
export function buy(upgrade: Upgrade) {
  if (state.save[upgrade] || state.save.credits < costs[upgrade]) return
  state.save[upgrade] = true
  state.save.credits -= costs[upgrade]
  persist()
  notify(upgrade === 'prop' ? 'Faster propeller fitted.' : 'Reinforced winch fitted.')
}
export function start() {
  if (state.save.job === jobs.length) {
    state.save = { job: 0, credits: 0, banked: [], prop: false, winch: false }
    state.boat = { ...dock, angle: -0.5 }
    state.elapsed = 0
    state.messageTime = 0
    state.obstruction = null
    persist()
  }
  state.mode = 'playing'
}
export function setWinch(held: boolean) {
  if (held) {
    if (state.mode === 'playing' && !state.cargo) state.winching = true
    return
  }
  if (!state.winching) return
  const target = nearCargo()
  if (state.mode === 'playing') {
    if (target && state.charge >= chargeNeeded) {
      state.cargo = target
      state.tow = { ...target }
      notify(`Cargo secured. Tow it to ${deliveryLabel()}.`)
    } else {
      notify(target ? 'Hold the winch until the ring fills.' : 'Get closer to a salvage marker.')
    }
  }
  state.winching = false
  state.charge = 0
}
function bank() {
  const cargo = state.cargo
  if (!cargo) return
  const job = jobs[state.save.job]
  state.save.credits += cargo.reward
  state.save.banked.push(job.cargo.indexOf(cargo))
  state.cargo = null
  if (state.save.banked.length === job.cargo.length) {
    state.save.job++
    state.save.banked = []
    switch (state.save.job) {
      case 2:
        notify('The bell is beyond the reef. Cross at low tide.')
        break
      case marketStart:
        state.mode = 'arrival'
        state.boat = { ...dock, angle: -0.5 }
        state.elapsed = 0
        state.messageTime = 0
        state.obstruction = null
        state.speed = 0
        break
      case marketStart + 1:
        notify('Ferry Ramp is open. Either dock takes the generator.')
        break
      case marketStart + 2:
        notify('Generator delivered. Check which dock needs each ferry part.')
        break
      case jobs.length:
        state.mode = 'complete'
        notify('The ferry is running again.')
        break
      default:
        notify('Next job: steer around the wreck to reach the anchor.')
    }
  } else {
    notify(`${cargo.name} delivered · +${cargo.reward} CR`)
  }
  persist()
}
function inWallStrip(p: Point) {
  const wall = activeWall()
  return p.x > wall.left - boatClearance && p.x < wall.right + boatClearance &&
    p.y < wall.end + boatClearance
}
function obstruction(from: Point, to: Point): typeof state.obstruction {
  if (inMarket()) {
    if (marketStalls.some(stall => inEllipse(to, stall, boatClearance))) return 'stalls'
  } else {
    if (inEllipse(to, island, boatClearance)) return 'island'
    if (inEllipse(to, wreck, boatClearance)) return 'wreck'
  }
  if (!inWallStrip(to)) return null
  const wall = activeWall()
  if (to.y < wall.top + boatClearance || to.y > wall.bottom - boatClearance) return 'reef'
  if (highTide() && !inWallStrip(from)) return 'tide'
  return null
}
export function step(dt: number, x: number, y: number) {
  if (state.mode !== 'playing') return
  state.elapsed += dt
  state.messageTime = Math.max(0, state.messageTime - dt)
  if (state.winching) state.charge = Math.min(chargeNeeded, state.charge + dt)
  const boat = state.boat
  const input = Math.hypot(x, y)
  const mass = state.cargo?.mass ?? 0
  const speed = (state.save.prop ? 168 : 132) / (1 + mass * (state.save.winch ? 0.105 : 0.24))
  state.speed = 0
  state.obstruction = null
  if (input > 0) {
    const move = speed * dt / Math.max(1, input)
    boat.angle = Math.atan2(y, x)
    const nextX = Math.max(100, Math.min(width - 22, boat.x + x * move))
    const nextY = Math.max(80, Math.min(height - 35, boat.y + y * move))
    const previous = { ...boat }
    const horizontal = x ? obstruction(boat, { x: nextX, y: boat.y }) : null
    if (!horizontal) boat.x = nextX
    const vertical = y ? obstruction(boat, { x: boat.x, y: nextY }) : null
    if (!vertical) boat.y = nextY
    state.obstruction = horizontal ?? vertical
    state.speed = dist(previous, boat) / dt
  }
  if (!state.cargo) return
  const gap = dist(boat, state.tow)
  const tether = 30 + mass * 4
  if (gap > tether) {
    state.tow.x += (boat.x - state.tow.x) * (1 - tether / gap)
    state.tow.y += (boat.y - state.tow.y) * (1 - tether / gap)
  }
  if (deliveryDocks().some(destination => dist(boat, destination) < 49 && dist(state.tow, destination) < 79)) bank()
}
