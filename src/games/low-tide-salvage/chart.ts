import { activeWall, chargeNeeded, deliveryDocks, dist, dock, ferryRamp, height, highTide, inMarket, island, jobs, magnetRange, marketStalls, marketStart, marketWall, nearCargo, passCenter, rampOpen, reef, state, targets, width, wreck, type Point } from './game'

const paper = '#f6e8cd'
const coral = '#ffae83'
const mint = '#a9dbbc'

export function makeChart(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const chart = document.createElement('canvas')
  chart.width = width
  chart.height = height
  const base = chart.getContext('2d')!
  const sea = base.createLinearGradient(0, 0, width, height)
  sea.addColorStop(0, '#224d50')
  sea.addColorStop(0.52, '#15393d')
  sea.addColorStop(1, '#102c33')
  base.fillStyle = sea
  base.fillRect(0, 0, width, height)
  let seed = 412
  function random() {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 4300; i++) {
    base.fillStyle = i % 2 ? 'rgba(217,243,216,.10)' : 'rgba(1,9,15,.20)'
    base.fillRect(random() * width, random() * height, random() * 2 + 0.3, 1)
  }
  base.strokeStyle = '#d1e4ca16'
  base.lineWidth = 1
  for (let x = 25; x < width; x += 50) line(base, [{ x, y: 0 }, { x, y: height }])
  for (let y = 30; y < height; y += 50) line(base, [{ x: 0, y }, { x: width, y }])

  const shore = [{ x: -40, y: -50 }, { x: 190, y: -40 }, { x: 157, y: 59 }, { x: 123, y: 112 }, { x: 132, y: 162 }, { x: 87, y: 226 }, { x: 73, y: 293 }, { x: 48, y: 353 }, { x: 69, y: 421 }, { x: 53, y: 504 }, { x: 97, y: 546 }, { x: 117, y: 645 }, { x: -35, y: 671 }]
  base.lineJoin = 'round'
  for (const [stroke, weight] of [['#65948335', 47], ['#73a48f4d', 27], ['#789a7d', 10]] as const) {
    base.strokeStyle = stroke
    base.lineWidth = weight
    line(base, shore, true)
  }
  base.fillStyle = '#51654d'
  base.fill()
  base.save()
  base.clip()
  for (let i = 0; i < 800; i++) {
    base.fillStyle = i % 3 ? '#bcc39832' : '#102d2b63'
    base.fillRect(random() * 200, random() * height, 1 + random() * 4, 1 + random() * 2)
  }
  base.restore()

  const market = document.createElement('canvas')
  market.width = width
  market.height = height
  const marketBase = market.getContext('2d')!
  marketBase.drawImage(chart, 0, 0)
  drawMarket(marketBase)

  for (let ring = 3; ring >= 0; ring--) {
    base.beginPath()
    for (let k = 0; k <= 84; k++) {
      const t = k / 84 * Math.PI * 2
      const wobble = 1 + 0.07 * Math.cos(t * 3) + 0.05 * Math.sin(t * 5)
      const x = island.x + Math.cos(t) * (island.rx - 8 + ring * 13) * wobble
      const y = island.y + Math.sin(t) * (island.ry - 8 + ring * 10) * wobble
      if (!k) base.moveTo(x, y)
      else base.lineTo(x, y)
    }
    base.closePath()
    base.fillStyle = ['#566953', '#527c70', '#38685f', '#2a5652'][ring]
    base.fill()
    base.strokeStyle = ['#9aa88a', '#8eac8a', '#729e86', '#619482'][ring]
    base.stroke()
  }
  for (let i = 0; i < 38; i++) {
    const x = 365 + random() * 163
    const y = 258 + random() * 92
    if (Math.hypot((x - island.x) / 86, (y - island.y) / 45) > 0.95) continue
    base.fillStyle = i % 2 ? '#829377' : '#304e44'
    base.beginPath()
    base.ellipse(x, y, 2 + random() * 5, 1 + random() * 2, -.3, 0, Math.PI * 2)
    base.fill()
  }
  text(base, 'GULL ROCK', island.x, island.y + 2, '#e8e8c2', 13, 'center')
  const passage = { x: (reef.left + reef.right) / 2, y: (reef.top + reef.bottom) / 2 }
  base.setLineDash([2, 11])
  base.strokeStyle = '#b7dfbc6e'
  base.lineWidth = 2
  line(base, [{ x: 187, y: 454 }, { x: 278, y: 433 }, { x: 502, y: 431 }, { x: 607, y: 416 }, { x: 618, y: passage.y }])
  line(base, [{ x: 725, y: passage.y }, { x: 788, y: passage.y }, { x: 808, y: 335 }])
  base.setLineDash([])
  text(base, 'MAIN CHANNEL', 375, 418, '#a6c2b9', 12, 'center')
  text(base, 'NORTH BASIN', 475, 150, '#a6c2b9', 12, 'center')
  text(base, 'EAST BASIN', 798, 210, '#a6c2b9', 13, 'center')
  drawReef(base, 0, reef.top)
  drawReef(base, reef.bottom, height)
  drawWreck(base)
  const waves = Array.from({ length: 118 }, () => ({ x: random() * width, y: 55 + random() * (height - 75), w: 4 + random() * 12, phase: random() * 6 }))
  let pixelWidth = 0
  let pixelHeight = 0

  return function render() {
    const rect = canvas.getBoundingClientRect()
    const ratio = Math.min(devicePixelRatio, 2)
    if (Math.round(rect.width * ratio) !== pixelWidth || Math.round(rect.height * ratio) !== pixelHeight) {
      canvas.width = pixelWidth = Math.round(rect.width * ratio)
      canvas.height = pixelHeight = Math.round(rect.height * ratio)
    }
    ctx.setTransform(pixelWidth / width, 0, 0, pixelHeight / height, 0, 0)
    const marketScene = inMarket()
    const wall = activeWall()
    ctx.drawImage(marketScene ? market : chart, 0, 0)
    for (const wave of waves) {
      if (wave.x < 130 || (wave.x > wall.left && wave.x < wall.right)) continue
      if (!marketScene && Math.hypot((wave.x - island.x) / 128, (wave.y - island.y) / 80) < 1) continue
      const offset = Math.sin(state.elapsed * 0.9 + wave.phase) * 7
      ctx.strokeStyle = `rgba(178,223,203,${0.13 + offset * 0.013})`
      ctx.lineWidth = 1
      line(ctx, [{ x: wave.x + offset, y: wave.y }, { x: wave.x + offset + wave.w, y: wave.y }])
    }
    drawPass(ctx)
    drawDock(ctx)
    if (marketScene) drawFerryRamp(ctx)
    for (const target of targets()) {
      const close = dist(target, state.boat) < magnetRange
      marker(ctx, target, close ? mint : coral, target.icon)
      if (close && state.mode === 'playing') text(ctx, target.name.toUpperCase(), target.x, target.y - 31, paper, 15, 'center')
    }
    if (state.cargo) {
      ctx.strokeStyle = coral
      ctx.lineWidth = 2
      ctx.setLineDash([4, 3])
      line(ctx, [state.boat, state.tow])
      ctx.setLineDash([])
      marker(ctx, state.tow, coral, state.cargo.icon)
    }
    if (state.winching) {
      const target = nearCargo()
      if (target) {
        ctx.strokeStyle = mint
        ctx.lineWidth = 2
        line(ctx, [state.boat, target])
      }
      ctx.strokeStyle = '#a9dbbc80'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(state.boat.x, state.boat.y, magnetRange, 0, Math.PI * 2)
      ctx.stroke()
      ctx.strokeStyle = mint
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(state.boat.x, state.boat.y, 26, -Math.PI / 2, Math.PI * 2 * state.charge / chargeNeeded - Math.PI / 2)
      ctx.stroke()
    }
    drawBoat(ctx)
  }
}

function line(ctx: CanvasRenderingContext2D, points: Point[], close = false) {
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y)
  if (close) ctx.closePath()
  ctx.stroke()
}

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, color: string, size: number, align: CanvasTextAlign = 'left') {
  ctx.fillStyle = color
  ctx.font = `600 ${size}px monospace`
  ctx.textAlign = align
  ctx.fillText(value, x, y)
}

function drawReef(ctx: CanvasRenderingContext2D, top: number, bottom: number, wall = reef) {
  const edge = (y: number) => 6 * Math.sin(y / 23) + 3 * Math.cos(y / 8)
  const points: Point[] = []
  for (let y = top; y < bottom; y += 14) points.push({ x: wall.left + 5 + edge(y), y })
  points.push({ x: wall.left + 5, y: bottom }, { x: wall.right - 5, y: bottom })
  for (let y = bottom - 14; y > top; y -= 14) points.push({ x: wall.right - 5 - edge(y), y })
  points.push({ x: wall.right - 5, y: top })
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#77a29155'
  ctx.lineWidth = 19
  line(ctx, points, true)
  ctx.strokeStyle = '#829985'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.fillStyle = '#526655'
  ctx.fill()
  ctx.lineWidth = 2
  for (let y = top + 23; y < bottom - 14; y += 18) {
    const x = ((wall.left + wall.right) / 2) + 14 * Math.sin(y)
    ctx.strokeStyle = y % 3 ? '#9eb099' : '#263f3a'
    line(ctx, [{ x: x - 9, y: y + 3 }, { x, y: y - 2 }, { x: x + 7, y: y + 1 }])
  }
}

function drawWreck(ctx: CanvasRenderingContext2D) {
  ctx.save()
  ctx.translate(wreck.x, wreck.y)
  ctx.rotate(-0.15)
  ctx.fillStyle = '#283b34'
  ctx.strokeStyle = '#9b8a67'
  ctx.lineWidth = 2
  line(ctx, [{ x: -67, y: 13 }, { x: -57, y: -15 }, { x: 38, y: -20 }, { x: 65, y: -4 }, { x: 40, y: 24 }, { x: -34, y: 23 }], true)
  ctx.fill()
  ctx.strokeStyle = '#b3a17a'
  for (let x = -48; x < 42; x += 16) {
    line(ctx, [{ x, y: -13 }, { x: x - 2, y: 12 }, { x: x + 4, y: 18 }])
  }
  ctx.restore()
  text(ctx, 'WRECK', wreck.x, wreck.y + 55, '#c6b692', 13, 'center')
}

function drawPass(ctx: CanvasRenderingContext2D) {
  const closed = highTide()
  const reef = activeWall()
  const passage = passCenter()
  const color = closed ? coral : mint
  const gap = reef.bottom - reef.top
  ctx.fillStyle = closed ? '#ee9e7140' : '#9cd0a42c'
  ctx.fillRect(reef.left, reef.top, reef.right - reef.left, gap)
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.setLineDash([4, 5])
  line(ctx, [{ x: reef.left, y: passage.y }, { x: reef.right, y: passage.y }])
  ctx.setLineDash([])
  for (const x of [reef.left - 10, reef.right + 10]) {
    for (const y of [reef.top + 10, reef.bottom - 10]) {
      ctx.fillStyle = '#183438'
      ctx.beginPath()
      ctx.arc(x, y, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = color
      ctx.fillRect(x - 2, y - 2, 4, 4)
    }
  }
  if (closed) {
    for (const shift of [-12, 12]) {
      line(ctx, [{ x: passage.x + shift - 5, y: passage.y - 5 }, { x: passage.x + shift + 5, y: passage.y + 5 }])
      line(ctx, [{ x: passage.x + shift + 5, y: passage.y - 5 }, { x: passage.x + shift - 5, y: passage.y + 5 }])
    }
  } else {
    line(ctx, [{ x: passage.x + 8, y: passage.y - 6 }, { x: passage.x + 14, y: passage.y }, { x: passage.x + 8, y: passage.y + 6 }])
    line(ctx, [{ x: passage.x - 8, y: passage.y - 6 }, { x: passage.x - 14, y: passage.y }, { x: passage.x - 8, y: passage.y + 6 }])
  }
  ctx.fillStyle = '#173035'
  ctx.fillRect(passage.x - 60, passage.y - 36, 120, 21)
  text(ctx, closed ? 'PASS CLOSED' : 'PASS OPEN', passage.x, passage.y - 21, color, 15, 'center')
}

function dockRing(ctx: CanvasRenderingContext2D, point: Point, active: boolean) {
  ctx.beginPath()
  ctx.arc(point.x, point.y, 48, 0, Math.PI * 2)
  ctx.fillStyle = active ? '#a9dbbc26' : '#a9dbbc10'
  ctx.strokeStyle = active ? mint : '#a9dbbc6e'
  ctx.lineWidth = active ? 2 : 1
  ctx.setLineDash([4, 5])
  ctx.fill()
  ctx.stroke()
  ctx.setLineDash([])
}

function drawDock(ctx: CanvasRenderingContext2D) {
  const open = state.save.job > 0
  dockRing(ctx, dock, Boolean(state.cargo && deliveryDocks().includes(dock)))
  ctx.fillStyle = '#182d2d'
  ctx.fillRect(36, 438, 98, 36)
  ctx.fillStyle = open ? '#b39b74' : '#89795e'
  ctx.fillRect(35, 435, 96, 34)
  for (let x = 37; x < 128; x += 7) {
    ctx.fillStyle = x % 2 ? '#564e3c' : '#d2bd8c'
    ctx.fillRect(x, 436, 1, 32)
  }
  ctx.fillStyle = '#e0c397'
  for (const x of [51, 84, 125]) for (const y of [435, 466]) ctx.fillRect(x, y, 5, 6)
  if (open) {
    ctx.fillStyle = mint
    ctx.beginPath()
    ctx.arc(131, 438, 5 + Math.sin(state.elapsed * 3), 0, Math.PI * 2)
    ctx.fill()
  }
  text(ctx, 'MAIN DOCK', 130, 527, paper, 14, 'center')
}

function drawMarket(ctx: CanvasRenderingContext2D) {
  const { left, right, top, bottom, end } = marketWall
  drawReef(ctx, 0, top, marketWall)
  drawReef(ctx, bottom, end, marketWall)
  ctx.lineWidth = 2
  ctx.strokeStyle = '#b7dfbc6e'
  ctx.setLineDash([2, 10])
  line(ctx, [{ x: 395, y: 337 }, { x: left, y: 350 }])
  line(ctx, [{ x: right, y: 350 }, { x: 773, y: 350 }])
  line(ctx, [{ x: 410, y: 430 }, { x: 405, y: 520 }, { x: 451, y: 551 }, { x: 549, y: 551 }, { x: 609, y: 518 }, { x: 608, y: 421 }])
  ctx.setLineDash([])
  for (const [i, stall] of marketStalls.entries()) {
    ctx.beginPath()
    ctx.ellipse(stall.x, stall.y, stall.rx, stall.ry, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#a8946c31'
    ctx.strokeStyle = '#c9a47788'
    ctx.fill()
    ctx.stroke()
    for (let x = -2; x <= 2; x++) {
      const px = stall.x + x * 19
      const py = stall.y + (x % 2) * 7
      ctx.fillStyle = '#172d2c'
      ctx.fillRect(px - 10, py - 11, 23, 24)
      ctx.fillStyle = ['#b97d5b', '#a68055', '#996951'][i]
      ctx.fillRect(px - 11, py - 14, 21, 21)
      ctx.fillStyle = '#e0b38b'
      for (let stripe = -8; stripe < 10; stripe += 7) ctx.fillRect(px + stripe, py - 14, 2, 20)
    }
  }
  text(ctx, 'MARKET STALLS', 262, 245, '#e3b891', 13, 'center')
  text(ctx, 'EAST MARKET', 745, 233, '#d6c6a9', 15, 'center')
  text(ctx, 'SOUTH CHANNEL · ALWAYS OPEN', 476, 576, '#bbd7c6', 13, 'center')
}

function drawFerryRamp(ctx: CanvasRenderingContext2D) {
  const open = rampOpen()
  const { x, y } = ferryRamp
  if (open) dockRing(ctx, ferryRamp, Boolean(state.cargo && deliveryDocks().includes(ferryRamp)))
  ctx.fillStyle = open ? '#b79b70' : '#7b6e59'
  ctx.fillRect(x - 71, y - 10, 48, 19)
  ctx.fillStyle = '#4d4536'
  for (let board = -68; board < -22; board += 6) ctx.fillRect(x + board, y - 10, 1, 19)
  text(ctx, open ? 'FERRY RAMP' : 'RAMP CLOSED', x, y + 59, open ? paper : '#d4a27d', 14, 'center')
  if (state.save.job >= marketStart + 2) {
    ctx.fillStyle = '#f0d091'
    for (const p of marketStalls) ctx.fillRect(p.x - 3, p.y - 6, 6, 6)
  }
  if (state.save.job === jobs.length) {
    ctx.fillStyle = '#e8b88b'
    ctx.fillRect(x + 27, y - 41, 45, 16)
    ctx.fillStyle = '#264e53'
    ctx.fillRect(x + 37, y - 38, 21, 10)
    text(ctx, 'FERRY RUNNING', x + 49, y - 48, mint, 13, 'center')
  }
}

function drawBoat(ctx: CanvasRenderingContext2D) {
  const { x, y, angle } = state.boat
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  if (state.speed > 5) {
    ctx.strokeStyle = '#d3f0db89'
    ctx.lineWidth = 1
    for (let i = 0; i < 3; i++) {
      const tail = 19 + i * 9 + Math.sin(state.elapsed * 12 + i) * 3
      line(ctx, [{ x: -tail, y: -6 - i * 4 }, { x: -tail + 7, y: 0 }, { x: -tail, y: 6 + i * 4 }])
    }
  }
  line(ctx, [{ x: -14, y: -10 }, { x: 7, y: -10 }, { x: 21, y: 0 }, { x: 7, y: 10 }, { x: -14, y: 10 }], true)
  ctx.fillStyle = '#e49966'
  ctx.fill()
  ctx.fillStyle = paper
  ctx.fillRect(-10, -7, 18, 14)
  ctx.fillStyle = '#38666a'
  ctx.fillRect(-1, -6, 8, 12)
  ctx.fillStyle = '#253c3c'
  ctx.fillRect(-15, -4, 7, 8)
  ctx.restore()
}

function marker(ctx: CanvasRenderingContext2D, p: Point, color: string, icon: string) {
  ctx.beginPath()
  ctx.arc(p.x, p.y, 18, 0, Math.PI * 2)
  ctx.fillStyle = '#132a2c'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  switch (icon) {
    case 'bike':
      circle(-7, 3, 4)
      circle(7, 3, 4)
      line(ctx, [{ x: -7, y: 3 }, { x: -3, y: -4 }, { x: 4, y: -4 }, { x: 0, y: 3 }, { x: -7, y: 3 }])
      line(ctx, [{ x: 7, y: 3 }, { x: 4, y: -7 }, { x: 8, y: -7 }])
      break
    case 'crate':
      ctx.strokeRect(-7, -7, 14, 14)
      line(ctx, [{ x: -7, y: 7 }, { x: 7, y: -7 }])
      break
    case 'anchor':
      circle(0, -6, 2)
      line(ctx, [{ x: 0, y: -4 }, { x: 0, y: 7 }])
      line(ctx, [{ x: -7, y: 1 }, { x: -5, y: 5 }, { x: 0, y: 8 }, { x: 5, y: 5 }, { x: 7, y: 1 }])
      break
    case 'wheel':
      circle(0, 0, 8)
      circle(0, 0, 2)
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3
        line(ctx, [{ x: Math.cos(a) * 2, y: Math.sin(a) * 2 }, { x: Math.cos(a) * 10, y: Math.sin(a) * 10 }])
      }
      break
    case 'generator':
      ctx.strokeRect(-8, -6, 16, 12)
      line(ctx, [{ x: 1, y: -4 }, { x: -3, y: 1 }, { x: 2, y: 1 }, { x: -1, y: 5 }])
      break
    case 'motor':
      ctx.strokeRect(-8, -5, 11, 10)
      circle(6, 0, 3)
      line(ctx, [{ x: -4, y: -8 }, { x: -4, y: -4 }])
      break
    case 'bell':
      line(ctx, [{ x: -8, y: 6 }, { x: -5, y: 2 }, { x: -4, y: -5 }, { x: 0, y: -8 }, { x: 4, y: -5 }, { x: 5, y: 2 }, { x: 8, y: 6 }], true)
      ctx.fillRect(-2, 7, 4, 2)
  }
  ctx.restore()
}
