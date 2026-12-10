import type { AnimalSpecies } from '../types/market'

export interface RenderAnimalOpts {
  ctx: CanvasRenderingContext2D
  x: number
  y: number
  scale: number
  facing: 1 | -1
  phase: number
  speed: number
  species: AnimalSpecies
  primaryColor: string
  accentColor: string
  selected?: boolean
  tradeStop?: boolean
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  width: number,
  angle: number,
  color: string,
  hoofColor = '#27272a'
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(-width / 2, 0, width, len, width / 2)
  ctx.fill()
  ctx.fillStyle = hoofColor
  ctx.beginPath()
  ctx.roundRect(-width / 2 - 0.5, len - 3, width + 1, 4, 2)
  ctx.fill()
  ctx.restore()
}

export function drawCompanyAnimal(opts: RenderAnimalOpts): void {
  const { ctx, x, y, scale, facing, phase, speed, species, primaryColor, accentColor, selected, tradeStop } = opts
  const stride = tradeStop ? 0 : Math.sin(phase) * Math.min(0.45, 0.14 + speed * 0.25)
  const bob = tradeStop ? 0 : Math.abs(Math.cos(phase)) * (1.8 + speed * 1.5)

  ctx.save()
  ctx.translate(x, y)

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 32, 20, 0.26)'
  ctx.beginPath()
  ctx.ellipse(0, 18 * scale, 26 * scale, 8 * scale, 0, 0, Math.PI * 2)
  ctx.fill()

  if (selected) {
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(0, 18 * scale, 32 * scale, 11 * scale, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.scale(facing * scale, scale)
  ctx.translate(0, -bob)

  // Bird-like species (crane, flamingo, parrot, owl)
  if (species === 'crane' || species === 'flamingo' || species === 'parrot' || species === 'owl') {
    drawBirdSpecies(ctx, species, primaryColor, accentColor, phase, tradeStop)
    ctx.restore()
    return
  }

  // Quadrupeds
  // Back legs
  drawLeg(ctx, -12, 4, 15, 5.5, -stride, accentColor)
  drawLeg(ctx, 10, 4, 15, 5.5, stride, accentColor)

  // Tail
  ctx.strokeStyle = accentColor
  ctx.lineWidth = species === 'lion' ? 2.5 : 3.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-20, -4)
  ctx.quadraticCurveTo(-29, -8 + Math.sin(phase * 1.5) * 4, -27, 4)
  ctx.stroke()
  if (species === 'lion') {
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.arc(-27, 4, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Body
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  if (species === 'giraffe') {
    ctx.ellipse(0, -4, 20, 12, 0, 0, Math.PI * 2)
  } else if (species === 'rhino' || species === 'hippo' || species === 'bison') {
    ctx.ellipse(0, -4, 24, 15, 0, 0, Math.PI * 2)
  } else {
    ctx.ellipse(0, -3, 21, 12, 0, 0, Math.PI * 2)
  }
  ctx.fill()

  // Species body markings
  if (species === 'cheetah') {
    ctx.fillStyle = accentColor
    for (const [sx, sy] of [[-8, -6], [-2, -2], [5, -7], [10, -1], [-12, 0]]) {
      ctx.beginPath()
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (species === 'whiteTiger' || species === 'zebra') {
    ctx.strokeStyle = accentColor
    ctx.lineWidth = 2.2
    for (const sx of [-11, -5, 1, 7]) {
      ctx.beginPath()
      ctx.moveTo(sx, -13)
      ctx.lineTo(sx - 2, -2)
      ctx.stroke()
    }
  } else if (species === 'giraffe') {
    ctx.fillStyle = accentColor
    for (const [sx, sy] of [[-7, -6], [2, -8], [7, -2], [-2, 1]]) {
      ctx.beginPath()
      ctx.roundRect(sx - 2.5, sy - 2.5, 5, 5, 1.5)
      ctx.fill()
    }
  } else if (species === 'panda') {
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.ellipse(6, -3, 6, 11, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Front legs
  drawLeg(ctx, -8, 5, 15, 5.5, stride, primaryColor)
  drawLeg(ctx, 13, 5, 15, 5.5, -stride, primaryColor)

  // Neck & Head
  ctx.save()
  const headX = species === 'giraffe' ? 16 : 19
  const headY = species === 'giraffe' ? -28 : -11
  if (species === 'giraffe') {
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.moveTo(10, -8)
    ctx.lineTo(15, -28)
    ctx.lineTo(22, -26)
    ctx.lineTo(18, -4)
    ctx.closePath()
    ctx.fill()
  }

  // Lion mane / Bison hump
  if (species === 'lion') {
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.arc(headX - 1, headY, 14, 0, Math.PI * 2)
    ctx.fill()
  } else if (species === 'bison') {
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.arc(10, -10, 14, 0, Math.PI * 2)
    ctx.fill()
  }

  // Head
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  if (species === 'rhino' || species === 'hippo') {
    ctx.ellipse(headX + 2, headY + 3, 11, 9, 0.1, 0, Math.PI * 2)
  } else if (species === 'wolf' || species === 'fox') {
    ctx.ellipse(headX + 1, headY, 10, 8.5, 0, 0, Math.PI * 2)
  } else {
    ctx.arc(headX, headY, 9.5, 0, Math.PI * 2)
  }
  ctx.fill()

  // Snout / Horn / Ears
  if (species === 'fox' || species === 'wolf') {
    ctx.fillStyle = species === 'fox' ? '#fff7ed' : '#cbd5e1'
    ctx.beginPath()
    ctx.moveTo(headX + 4, headY - 2)
    ctx.lineTo(headX + 15, headY + 2)
    ctx.lineTo(headX + 4, headY + 5)
    ctx.closePath()
    ctx.fill()
    // Pointy ears
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.moveTo(headX - 4, headY - 6)
    ctx.lineTo(headX - 1, headY - 16)
    ctx.lineTo(headX + 3, headY - 7)
    ctx.fill()
  } else if (species === 'rhino') {
    ctx.fillStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.moveTo(headX + 8, headY)
    ctx.lineTo(headX + 16, headY - 10)
    ctx.lineTo(headX + 13, headY + 3)
    ctx.closePath()
    ctx.fill()
  } else if (species === 'bison' || species === 'gazelle' || species === 'deer') {
    ctx.strokeStyle = species === 'bison' ? '#e7e5e4' : '#78350f'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    if (species === 'bison') {
      ctx.moveTo(headX, headY - 7)
      ctx.quadraticCurveTo(headX + 6, headY - 15, headX + 2, headY - 17)
    } else {
      ctx.moveTo(headX - 2, headY - 7)
      ctx.quadraticCurveTo(headX - 6, headY - 19, headX + 2, headY - 20)
    }
    ctx.stroke()
  } else {
    // Round ears
    ctx.fillStyle = species === 'panda' ? accentColor : primaryColor
    ctx.beginPath()
    ctx.arc(headX - 5, headY - 8, 3.8, 0, Math.PI * 2)
    ctx.arc(headX + 3, headY - 8, 3.8, 0, Math.PI * 2)
    ctx.fill()
  }

  // Eye
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(headX + 4, headY - 2, 1.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(headX + 4.5, headY - 2.6, 0.7, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
  ctx.restore()
}

function drawBirdSpecies(
  ctx: CanvasRenderingContext2D,
  species: AnimalSpecies,
  primaryColor: string,
  accentColor: string,
  phase: number,
  tradeStop?: boolean
) {
  const flap = tradeStop ? 0 : Math.sin(phase * 1.4) * 0.45
  // Legs
  ctx.strokeStyle = species === 'flamingo' ? '#fb7185' : '#f59e0b'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(-3, 4)
  ctx.lineTo(-3, 18)
  ctx.moveTo(3, 4)
  ctx.lineTo(3, 18)
  ctx.stroke()

  // Body
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  ctx.ellipse(0, -2, 13, 9, -0.15, 0, Math.PI * 2)
  ctx.fill()

  // Wing
  ctx.save()
  ctx.translate(-2, -4)
  ctx.rotate(flap)
  ctx.fillStyle = species === 'parrot' ? '#eab308' : accentColor
  ctx.beginPath()
  ctx.ellipse(-4, 0, 11, 5.5, -0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Neck & Head
  const neckH = species === 'crane' || species === 'flamingo' ? -18 : -11
  if (species === 'crane' || species === 'flamingo') {
    ctx.strokeStyle = primaryColor
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(9, -5)
    ctx.quadraticCurveTo(15, -12, 13, neckH)
    ctx.stroke()
  }
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  ctx.arc(13, neckH, 6.2, 0, Math.PI * 2)
  ctx.fill()

  if (species === 'crane') {
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(13, neckH - 4.5, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Beak
  ctx.fillStyle = species === 'parrot' ? '#1e293b' : '#f59e0b'
  ctx.beginPath()
  ctx.moveTo(18, neckH - 1.5)
  ctx.lineTo(25, neckH + 1)
  ctx.lineTo(18, neckH + 3)
  ctx.closePath()
  ctx.fill()

  // Eye
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(15, neckH - 1.5, 1.4, 0, Math.PI * 2)
  ctx.fill()
}

/** 실제 개미 캐릭터 (개인 투자자) */
export function drawAnt(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  phase: number,
  carryingCoin: boolean,
  scale = 1
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(scale, scale)

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.beginPath()
  ctx.ellipse(0, 2, 7, 3, 0, 0, Math.PI * 2)
  ctx.fill()

  // 6 animated legs
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1.2
  for (let i = -1; i <= 1; i++) {
    const legSwing = Math.sin(phase + i * 1.8) * 1.8
    ctx.beginPath()
    ctx.moveTo(i * 2.5, 0)
    ctx.lineTo(i * 3 + legSwing, -5)
    ctx.moveTo(i * 2.5, 0)
    ctx.lineTo(i * 3 - legSwing, 5)
    ctx.stroke()
  }

  // 3 ant segments: abdomen, thorax, head
  ctx.fillStyle = '#78350f'
  ctx.beginPath()
  ctx.ellipse(-5.5, 0, 3.6, 2.6, 0, 0, Math.PI * 2) // abdomen
  ctx.fill()

  ctx.fillStyle = '#92400e'
  ctx.beginPath()
  ctx.ellipse(0, 0, 2.5, 2.0, 0, 0, Math.PI * 2) // thorax
  ctx.fill()

  ctx.fillStyle = '#b45309'
  ctx.beginPath()
  ctx.arc(4.2, 0, 2.3, 0, Math.PI * 2) // head
  ctx.fill()

  // Antennae
  ctx.strokeStyle = '#451a03'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(5.8, -1)
  ctx.lineTo(8.5, -3.2)
  ctx.moveTo(5.8, 1)
  ctx.lineTo(8.5, 3.2)
  ctx.stroke()

  if (carryingCoin) {
    ctx.fillStyle = '#fbbf24'
    ctx.beginPath()
    ctx.arc(1, -3.2, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#d97706'
    ctx.lineWidth = 0.7
    ctx.stroke()
  }

  ctx.restore()
}

/** 독수리 캐릭터 (외국인 투자자) */
export function drawEagle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  phase: number,
  scale = 1
): void {
  const wingFlap = Math.sin(phase) * 12

  // Ground shadow far below
  ctx.save()
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)'
  ctx.beginPath()
  ctx.ellipse(x, y + 54 * scale, 18 * scale, 6 * scale, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing * scale, scale)

  // Wings
  ctx.fillStyle = '#573b26'
  ctx.beginPath()
  ctx.moveTo(-2, -2)
  ctx.quadraticCurveTo(-18, -18 - wingFlap, -26, -4 - wingFlap * 0.7)
  ctx.quadraticCurveTo(-12, 2, -2, 3)
  ctx.fill()

  // Body
  ctx.fillStyle = '#451a03'
  ctx.beginPath()
  ctx.ellipse(0, 0, 12, 6, -0.15, 0, Math.PI * 2)
  ctx.fill()

  // White head
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.arc(11, -3, 5.2, 0, Math.PI * 2)
  ctx.fill()

  // Yellow beak
  ctx.fillStyle = '#facc15'
  ctx.beginPath()
  ctx.moveTo(15.5, -4)
  ctx.lineTo(21, -2)
  ctx.lineTo(15.5, 0)
  ctx.closePath()
  ctx.fill()

  // Tail feathers
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.moveTo(-10, 0)
  ctx.lineTo(-19, -3)
  ctx.lineTo(-18, 4)
  ctx.closePath()
  ctx.fill()

  ctx.restore()
}

/** 코끼리 & 매머드 캐릭터 (기관 / 연기금) */
export function drawElephantOrMammoth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  phase: number,
  isMammoth: boolean,
  scale = 1
): void {
  const stride = Math.sin(phase) * 0.22
  const bob = Math.abs(Math.cos(phase)) * 1.5

  ctx.save()
  ctx.translate(x, y)

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'
  ctx.beginPath()
  ctx.ellipse(0, 20 * scale, 28 * scale, 9 * scale, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.scale(facing * scale, scale)
  ctx.translate(0, -bob)

  const bodyColor = isMammoth ? '#785038' : '#788496'
  const legColor = isMammoth ? '#5c3b28' : '#5e6878'

  drawLeg(ctx, -12, 4, 17, 7, -stride, legColor)
  drawLeg(ctx, 10, 4, 17, 7, stride, legColor)

  // Body
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.ellipse(0, -4, 24, 17, 0, 0, Math.PI * 2)
  ctx.fill()

  // Royal/Institutional saddle blanket
  ctx.fillStyle = isMammoth ? '#b45309' : '#1e3a8a'
  ctx.beginPath()
  ctx.roundRect(-10, -20, 18, 12, 3)
  ctx.fill()
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 1.5
  ctx.strokeRect(-9, -19, 16, 10)

  drawLeg(ctx, -7, 5, 17, 7, stride, bodyColor)
  drawLeg(ctx, 14, 5, 17, 7, -stride, bodyColor)

  // Head
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.arc(20, -9, 11.5, 0, Math.PI * 2)
  ctx.fill()

  // Ear
  ctx.fillStyle = legColor
  ctx.beginPath()
  ctx.ellipse(14, -9, 6.5, 9, -0.2, 0, Math.PI * 2)
  ctx.fill()

  // Trunk
  ctx.strokeStyle = bodyColor
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(28, -6)
  ctx.quadraticCurveTo(35, 2, 30, 9 + Math.sin(phase) * 2)
  ctx.stroke()

  // Tusks
  ctx.strokeStyle = '#fef3c7'
  ctx.lineWidth = isMammoth ? 3 : 2.2
  ctx.beginPath()
  ctx.moveTo(26, -3)
  ctx.quadraticCurveTo(35, -1, isMammoth ? 38 : 33, isMammoth ? -9 : -5)
  ctx.stroke()

  // Eye
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(23, -12, 1.8, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

/** 프로그램 매매 드론 */
export function drawProgramDrone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: number,
  scanning: boolean,
  scale = 1
): void {
  const hover = Math.sin(phase * 2) * 3

  ctx.save()
  ctx.translate(x, y + hover)
  ctx.scale(scale, scale)

  // Scan beam
  if (scanning) {
    const grad = ctx.createLinearGradient(0, 6, 0, 52)
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.45)')
    grad.addColorStop(1, 'rgba(34, 211, 238, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(-4, 6)
    ctx.lineTo(4, 6)
    ctx.lineTo(22, 52)
    ctx.lineTo(-22, 52)
    ctx.closePath()
    ctx.fill()
  }

  // Propeller arms
  ctx.strokeStyle = '#475569'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(-16, -6)
  ctx.lineTo(16, -6)
  ctx.stroke()

  // Spinning blades
  const bladeW = 6 + Math.abs(Math.cos(phase * 8)) * 8
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-16 - bladeW, -8)
  ctx.lineTo(-16 + bladeW, -8)
  ctx.moveTo(16 - bladeW, -8)
  ctx.lineTo(16 + bladeW, -8)
  ctx.stroke()

  // Drone body
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.ellipse(0, 0, 12, 7.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#0ea5e9'
  ctx.lineWidth = 1.6
  ctx.stroke()

  // Visor eye
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.roundRect(-7, -3, 14, 5.5, 2.5)
  ctx.fill()
  ctx.fillStyle = '#22d3ee'
  ctx.beginPath()
  ctx.arc(-2.5, -0.3, 1.5, 0, Math.PI * 2)
  ctx.arc(2.5, -0.3, 1.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

/** 시장 분위기 황소 / 곰 */
export function drawMarketMoodMascot(
  ctx: CanvasRenderingContext2D,
  kind: 'bull' | 'bear',
  x: number,
  y: number,
  facing: 1 | -1,
  phase: number,
  scale = 1
): void {
  const stride = Math.sin(phase) * 0.35
  const bob = Math.abs(Math.cos(phase)) * 2.5

  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.beginPath()
  ctx.ellipse(0, 18 * scale, 24 * scale, 7 * scale, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.scale(facing * scale, scale)
  ctx.translate(0, -bob)

  const color = kind === 'bull' ? '#dc2626' : '#3b82f6'
  const dark = kind === 'bull' ? '#7f1d1d' : '#1e3a8a'

  drawLeg(ctx, -10, 4, 14, 5.5, -stride, dark)
  drawLeg(ctx, 10, 4, 14, 5.5, stride, dark)

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(0, -4, 21, 13, 0, 0, Math.PI * 2)
  ctx.fill()

  drawLeg(ctx, -6, 5, 14, 5.5, stride, color)
  drawLeg(ctx, 13, 5, 14, 5.5, -stride, color)

  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(18, -9, 10, 0, Math.PI * 2)
  ctx.fill()

  if (kind === 'bull') {
    ctx.strokeStyle = '#fef3c7'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(15, -16)
    ctx.quadraticCurveTo(22, -24, 27, -18)
    ctx.stroke()
  } else {
    ctx.fillStyle = dark
    ctx.beginPath()
    ctx.arc(14, -17, 3.8, 0, Math.PI * 2)
    ctx.arc(21, -17, 3.8, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(21, -10, 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(21.6, -10, 1, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}
