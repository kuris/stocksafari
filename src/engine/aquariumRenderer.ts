import type { TimePhaseOverride } from '../types/market'
import { getAquariumAccessoryForStock, WORLDS } from '../worlds/worldRegistry'
import type { SpriteLoader } from './spriteLoader'

export interface AquariumSceneContext {
  ctx: CanvasRenderingContext2D
  sprites: SpriteLoader
  worldClock: number
  density: number
  worldW: number
  worldH: number
  phase: Exclude<TimePhaseOverride, 'auto'>
  antColony: { x: number; y: number }
  institutionRidge: { x: number; y: number }
  tradeStopZone: { x: number; y: number }
  delistZone: { x: number; y: number }
  drawSpriteAnimated: (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    footY: number,
    targetHeight: number,
    facing: 1 | -1,
    phase: number,
    anim: 'idle' | 'walk' | 'run' | 'happy' | 'sad' | 'fly' | 'hover',
    selected: boolean,
    sleeping: boolean
  ) => void
  drawSignpost: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg: string
  ) => void
}

/**
 * Draws the deep-sea aquarium background, depth gradient, surface caustics,
 * sun/moon light rays, and distant marine silhouettes.
 */
export function drawAquariumEnvironment(sc: AquariumSceneContext): void {
  const { ctx, sprites, worldClock, worldW, worldH, phase } = sc
  const isNight = phase === 'night'
  const isSunset = phase === 'afterhours'

  const bgKey = isNight ? 'aquarium:bg:night' : 'aquarium:bg:day'
  const bgImg = sprites.get(bgKey) ?? sprites.get('aquarium:bg:day')

  if (bgImg) {
    ctx.drawImage(bgImg, 0, 0, worldW, worldH)
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, worldH)
    grad.addColorStop(0, isNight ? '#07152b' : '#0ea5e9')
    grad.addColorStop(0.45, isNight ? '#0a1f3d' : '#0369a1')
    grad.addColorStop(1, isNight ? '#040d1c' : '#082f49')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, worldW, worldH)
  }

  // Depth-based blue/teal shading & time-of-day mood tint
  const depthGrad = ctx.createLinearGradient(0, 0, 0, worldH)
  if (isNight) {
    depthGrad.addColorStop(0, 'rgba(14, 116, 144, 0.14)')
    depthGrad.addColorStop(0.55, 'rgba(8, 47, 73, 0.24)')
    depthGrad.addColorStop(1, 'rgba(2, 6, 23, 0.45)')
  } else if (isSunset) {
    depthGrad.addColorStop(0, 'rgba(56, 189, 248, 0.12)')
    depthGrad.addColorStop(0.5, 'rgba(14, 116, 144, 0.20)')
    depthGrad.addColorStop(1, 'rgba(15, 23, 42, 0.34)')
  } else {
    depthGrad.addColorStop(0, 'rgba(103, 232, 249, 0.10)')
    depthGrad.addColorStop(0.55, 'rgba(6, 182, 212, 0.10)')
    depthGrad.addColorStop(1, 'rgba(8, 47, 73, 0.28)')
  }
  ctx.fillStyle = depthGrad
  ctx.fillRect(0, 0, worldW, worldH)

  // Gentle swaying underwater light rays (caustic god-rays from water surface)
  ctx.save()
  const rayCount = isNight ? 4 : 6
  for (let i = 0; i < rayCount; i++) {
    const baseX = 220 + i * 300 + Math.sin(worldClock * 0.35 + i * 1.4) * 55
    const topW = 70 + (i % 3) * 28
    const botW = topW * 2.6
    const sway = Math.sin(worldClock * 0.45 + i * 0.9) * 45
    const rayGrad = ctx.createLinearGradient(baseX, 0, baseX + sway, worldH * 0.85)
    const alpha = (isNight ? 0.06 : 0.12) * (0.75 + 0.25 * Math.sin(worldClock * 0.9 + i))
    rayGrad.addColorStop(0, isNight ? `rgba(125, 211, 252, ${alpha.toFixed(3)})` : `rgba(224, 242, 254, ${alpha.toFixed(3)})`)
    rayGrad.addColorStop(1, 'rgba(14, 165, 233, 0)')
    ctx.fillStyle = rayGrad
    ctx.beginPath()
    ctx.moveTo(baseX - topW * 0.5, 0)
    ctx.lineTo(baseX + topW * 0.5, 0)
    ctx.lineTo(baseX + sway + botW * 0.5, worldH * 0.85)
    ctx.lineTo(baseX + sway - botW * 0.5, worldH * 0.85)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()

  // Distant deep-sea whale silhouette gliding slowly across the far background
  ctx.save()
  const whaleCycle = 38
  const wt = (worldClock % whaleCycle) / whaleCycle
  const wx = -260 + wt * (worldW + 520)
  const wy = 240 + Math.sin(worldClock * 0.35) * 24
  ctx.globalAlpha = isNight ? 0.18 : 0.13
  ctx.fillStyle = isNight ? '#0f172a' : '#0c4a6e'
  ctx.translate(wx, wy)
  ctx.beginPath()
  ctx.ellipse(0, 0, 125, 36, 0.04, 0, Math.PI * 2)
  ctx.fill()
  // Whale tail fluke
  ctx.beginPath()
  ctx.moveTo(-110, 0)
  ctx.lineTo(-152, -26 + Math.sin(worldClock * 1.4) * 6)
  ctx.lineTo(-140, 0)
  ctx.lineTo(-152, 24 + Math.sin(worldClock * 1.4) * 6)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Water surface wave shimmer at top
  ctx.save()
  ctx.strokeStyle = isNight ? 'rgba(125, 211, 252, 0.22)' : 'rgba(224, 242, 254, 0.32)'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  for (let x = 0; x <= worldW; x += 40) {
    const y = 18 + Math.sin(x * 0.012 + worldClock * 1.6) * 5 + Math.cos(x * 0.025 - worldClock * 1.1) * 3
    if (x === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws swaying kelp/seaweed, coral reef clusters, themed zone signposts,
 * and ambient marine life (manta ray, sea turtle, jellyfish, tropical fish schools).
 */
export function drawAquariumLandmarksAndCreatures(sc: AquariumSceneContext): void {
  const { ctx, sprites, worldClock, density, worldW, worldH, phase } = sc
  const isNight = phase === 'night'
  const signs = WORLDS.aquarium.signposts

  // 1. Swaying seaweed / kelp clusters along seabed edges (avoiding center stock labels)
  const kelpClusters: Array<[number, number, number, string]> = [
    [115, worldH - 35, 190, '#0d9488'],
    [155, worldH - 28, 150, '#14b8a6'],
    [320, worldH - 25, 130, '#0f766e'],
    [1590, worldH - 30, 145, '#0d9488'],
    [1760, worldH - 32, 200, '#14b8a6'],
    [1810, worldH - 24, 155, '#0f766e'],
  ]
  ctx.save()
  for (let k = 0; k < kelpClusters.length; k++) {
    const [kx, ky, kh, color] = kelpClusters[k]
    ctx.strokeStyle = color
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.globalAlpha = 0.72
    ctx.beginPath()
    ctx.moveTo(kx, ky)
    const sway1 = Math.sin(worldClock * 1.3 + k) * 18
    const sway2 = Math.cos(worldClock * 1.1 + k * 1.7) * 24
    ctx.bezierCurveTo(kx + sway1, ky - kh * 0.35, kx - sway2, ky - kh * 0.7, kx + sway2 * 0.8, ky - kh)
    ctx.stroke()
  }
  ctx.restore()

  // 2. Coral Reef clusters on seabed edges
  const coralImg = sprites.get('aquarium:env:coral_reef')
  if (coralImg) {
    const reefs: Array<[number, number, number, 1 | -1]> = [
      [210, worldH - 55, 128, 1],
      [490, worldH - 42, 92, -1],
      [1420, worldH - 46, 98, 1],
      [1715, worldH - 52, 134, -1],
    ]
    for (const [rx, ry, size, facing] of reefs) {
      sc.drawSpriteAnimated(ctx, coralImg, rx, ry, size, facing, worldClock * 0.8, 'idle', false, false)
    }
  }

  // 3. Bioluminescent glow around corals at night
  if (isNight) {
    ctx.save()
    for (const [gx, gy, col] of [
      [210, worldH - 110, 'rgba(34, 211, 238, 0.16)'],
      [1715, worldH - 110, 'rgba(192, 132, 252, 0.16)'],
    ] as const) {
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 95)
      grad.addColorStop(0, col)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(gx, gy, 95, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  // 4. Themed Market Zone Signposts (exact coordinates preserved)
  sc.drawSignpost(ctx, sc.antColony.x, sc.antColony.y - 54, signs.ants, 'rgba(224, 242, 254, 0.94)', '#0c4a6e')
  sc.drawSignpost(ctx, sc.institutionRidge.x, sc.institutionRidge.y - 48, signs.institution, 'rgba(207, 250, 254, 0.94)', '#155e75')

  ctx.save()
  ctx.translate(sc.tradeStopZone.x, sc.tradeStopZone.y)
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 3.2
  ctx.setLineDash([12, 8])
  ctx.beginPath()
  ctx.roundRect(-95, -55, 190, 90, 14)
  ctx.stroke()
  ctx.setLineDash([])
  sc.drawSignpost(ctx, 0, 26, signs.tradeStop, '#e0f2fe', '#075985')
  ctx.restore()

  ctx.save()
  ctx.translate(sc.delistZone.x, sc.delistZone.y)
  sc.drawSignpost(ctx, 0, 20, signs.delist, '#cbd5e1', '#1e293b')
  ctx.restore()

  // 5. Giant Manta Ray gliding across the upper-mid aquarium occasionally
  const mantaImg = sprites.get('aquarium:env:manta_ray')
  if (mantaImg) {
    const mantaPeriod = 26
    const mt = (worldClock % mantaPeriod) / mantaPeriod
    if (mt < 0.72) {
      const progress = mt / 0.72
      const mx = -180 + progress * (worldW + 360)
      const my = 210 + Math.sin(worldClock * 0.9) * 32
      sc.drawSpriteAnimated(ctx, mantaImg, mx, my, 108, 1, worldClock * 2.0, 'fly', false, false)
    }
  }

  // 6. Sea Turtle swimming leisurely in the lower-mid water
  const turtleImg = sprites.get('aquarium:env:sea_turtle')
  if (turtleImg) {
    const turtlePeriod = 34
    const tt = ((worldClock + 11) % turtlePeriod) / turtlePeriod
    const tx = worldW + 140 - tt * (worldW + 280)
    const ty = 780 + Math.sin(worldClock * 0.75) * 26
    sc.drawSpriteAnimated(ctx, turtleImg, tx, ty, 78, -1, worldClock * 1.6, 'fly', false, false)
  }

  // 7. Pulsing Jellyfish (scaled by density for mobile performance)
  const jellyImg = sprites.get('aquarium:env:jellyfish')
  if (jellyImg) {
    const jellyCount = Math.max(1, Math.round(4 * density))
    const jellySpots: Array<[number, number, number]> = [
      [260, 310, 66],
      [1640, 270, 60],
      [780, 195, 52],
      [1290, 360, 56],
    ]
    for (let i = 0; i < jellyCount && i < jellySpots.length; i++) {
      const [bx, by, size] = jellySpots[i]
      const jx = bx + Math.sin(worldClock * 0.55 + i * 2.1) * 28
      const jy = by + Math.sin(worldClock * 0.95 + i * 1.3) * 34
      sc.drawSpriteAnimated(ctx, jellyImg, jx, jy, size, 1, worldClock * 1.5 + i, 'hover', false, false)
    }
  }

  // 8. Small Tropical Fish Schools (distinct background ambiance, scaled by density)
  const fishImg = sprites.get('aquarium:env:tropical_fish')
  if (fishImg) {
    const schoolFishCount = Math.max(3, Math.round(8 * density))
    for (let i = 0; i < schoolFishCount; i++) {
      const group = i % 2
      const dir: 1 | -1 = group === 0 ? 1 : -1
      const speed = group === 0 ? 52 : 44
      const rawX = (worldClock * speed + i * 235) % (worldW + 220)
      const fx = dir === 1 ? rawX - 110 : worldW + 110 - rawX
      const baseY = group === 0 ? 390 + (i % 3) * 28 : 660 + (i % 3) * 26
      const fy = baseY + Math.sin(worldClock * 2.1 + i * 1.2) * 14
      sc.drawSpriteAnimated(ctx, fishImg, fx, fy, 30 + (i % 2) * 6, dir, worldClock * 3.5 + i, 'hover', false, false)
    }
  }
}

/**
 * Draws subtle underwater accessories (diving goggles or rising bubble aura)
 * on existing stock animal characters without altering their identity.
 */
export function drawAquariumAnimalAccessory(
  ctx: CanvasRenderingContext2D,
  sprites: SpriteLoader,
  worldClock: number,
  code: string,
  species: Parameters<typeof getAquariumAccessoryForStock>[1],
  x: number,
  y: number,
  scale: number,
  phase: number
): void {
  const acc = getAquariumAccessoryForStock(code, species)
  const bob = Math.abs(Math.sin(phase)) * 2.5

  if (acc === 'diving_goggles') {
    const img = sprites.get('aquarium:prop:diving_goggles')
    if (img) {
      ctx.drawImage(img, x - 15 * scale, y - 34 * scale - bob, 30 * scale, 12 * scale)
    }
  }

  // Subtle rising bubbles beside every underwater animal
  ctx.save()
  for (let b = 0; b < 2; b++) {
    const cycle = ((worldClock * 0.8 + b * 0.5 + x * 0.01) % 1)
    const bx = x + (b === 0 ? 16 : -14) * scale + Math.sin(worldClock * 3 + b) * 3
    const by = y - 10 * scale - cycle * 36 * scale
    ctx.globalAlpha = (1 - cycle) * 0.55
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)'
    ctx.fillStyle = 'rgba(186, 230, 253, 0.35)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.arc(bx, by, (2.2 + b * 0.9) * scale, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Draws rising bubbles and floating underwater plankton/bioluminescent motes
 * in the foreground layer, scaled by density for mobile optimization.
 */
export function drawAquariumForeground(
  ctx: CanvasRenderingContext2D,
  worldClock: number,
  density: number,
  worldW: number,
  worldH: number,
  phase: Exclude<TimePhaseOverride, 'auto'>
): void {
  const bubbleCount = Math.round(42 * density)
  const moteCount = Math.round(28 * density)

  ctx.save()
  // Rising bubbles
  for (let i = 0; i < bubbleCount; i++) {
    const speedY = 46 + (i % 5) * 16
    const bx = ((i * 211 + Math.sin(worldClock * 1.1 + i) * 18) % worldW + worldW) % worldW
    const by = worldH - (((i * 97 + worldClock * speedY) % (worldH + 40)) - 20)
    const r = 2.0 + (i % 4) * 1.25
    ctx.fillStyle = 'rgba(224, 242, 254, 0.22)'
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.62)'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.arc(bx, by, r, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // Drifting plankton / bioluminescent motes
  const isNight = phase === 'night'
  for (let i = 0; i < moteCount; i++) {
    const mx = ((i * 263 + worldClock * (8 + (i % 3) * 4)) % (worldW + 40)) - 20
    const my = ((i * 149 + Math.sin(worldClock * 0.7 + i) * 28) % worldH + worldH) % worldH
    const pulse = 0.25 + 0.55 * Math.abs(Math.sin(worldClock * 1.6 + i))
    ctx.fillStyle = isNight
      ? `rgba(103, 232, 249, ${(pulse * 0.75).toFixed(2)})`
      : `rgba(224, 242, 254, ${(pulse * 0.55).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(mx, my, 1.4 + (i % 2) * 0.9, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
