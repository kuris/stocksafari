import { getAnimalProfile } from '../data/animals'
import { pickSantaManagerBubble } from '../data/narrator'
import type {
  AnimalProfile,
  MarketSnapshot,
  ObservationTarget,
  StockItem,
  TimePhaseOverride,
  WeatherOverride,
} from '../types/market'
import {
  getSantaAccessoryForStock,
  WORLDS,
  type ActiveWorldId,
} from '../worlds/worldRegistry'
import {
  drawAnt,
  drawCompanyAnimal,
  drawEagle,
  drawElephantOrMammoth,
  drawMarketMoodMascot,
  drawProgramDrone,
} from './animalRenderer'
import {
  drawAquariumAnimalAccessory,
  drawAquariumEnvironment,
  drawAquariumForeground,
  drawAquariumLandmarksAndCreatures,
} from './aquariumRenderer'
import { DialogueManager, type DialogueFrequency } from './dialogueManager'
import { SpriteLoader } from './spriteLoader'

export const WORLD_W = 1920
export const WORLD_H = 1180

export const GAUGE_TICKS = [30, 15, 5, 1, 0, -1, -5, -15, -30] as const

/**
 * 비선형 등락률 Y축 매핑:
 * 0% 부근(±1%, ±5%)의 작은 변화도 넓게 구분되도록 구간별 선형 보간 사용
 */
export function rateToNormalizedY(rate: number): number {
  const clamped = Math.max(-30, Math.min(30, rate))
  const stops: Array<[number, number]> = [
    [30, 0.14],
    [15, 0.23],
    [5, 0.34],
    [1, 0.43],
    [0, 0.52],
    [-1, 0.61],
    [-5, 0.70],
    [-15, 0.80],
    [-30, 0.88],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const [r1, y1] = stops[i]
    const [r2, y2] = stops[i + 1]
    if (clamped <= r1 && clamped >= r2) {
      const t = (r1 - clamped) / (r1 - r2)
      return y1 + t * (y2 - y1)
    }
  }
  return 0.52
}

export function resolveWeather(
  override: WeatherOverride,
  snap: MarketSnapshot | null,
  phase: Exclude<TimePhaseOverride, 'auto'>
): Exclude<WeatherOverride, 'auto'> {
  if (override !== 'auto') return override
  const rate = snap?.index.changeRate ?? 0
  if (rate <= -1.0) return 'rain'
  if (rate <= -0.25) return 'cloudy'
  if (phase === 'premarket') return 'foggy'
  const totalVol = snap?.stocks.reduce((acc, s) => acc + s.tradingValueEok, 0) ?? 0
  if (totalVol > 45000 || Math.abs(rate) >= 2.2) return 'windy'
  return 'clear'
}

export function getKstTimePhase(override: TimePhaseOverride = 'auto'): Exclude<TimePhaseOverride, 'auto'> {
  if (override !== 'auto') return override
  const now = new Date()
  const kst = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Seoul' }))
  const day = kst.getDay()
  if (day === 0 || day === 6) return 'holiday'
  const mins = kst.getHours() * 60 + kst.getMinutes()
  if (mins >= 480 && mins < 540) return 'premarket' // 08:00 ~ 09:00
  if (mins >= 540 && mins < 930) return 'intraday' // 09:00 ~ 15:30
  if (mins >= 930 && mins < 1110) return 'afterhours' // 15:30 ~ 18:30
  return 'night'
}

export interface AnimalAgent {
  stock: StockItem
  profile: AnimalProfile
  x: number
  y: number
  targetX: number
  targetY: number
  vx: number
  facing: 1 | -1
  phase: number
  scale: number
  wanderTimer: number
}

interface AntAgent {
  x: number
  y: number
  targetIdx: number
  returning: boolean
  speed: number
  phase: number
  carryingCoin: boolean
  offsetX: number
  offsetY: number
}

interface EagleAgent {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  scale: number
}

interface ElephantAgent {
  x: number
  y: number
  targetX: number
  targetY: number
  facing: 1 | -1
  phase: number
  isMammoth: boolean
  scale: number
}

interface DroneAgent {
  x: number
  y: number
  targetIdx: number
  phase: number
  scanning: boolean
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
  size: number
}

export interface SafariEngineOptions {
  onSelectStock: (stock: StockItem) => void
  onStats?: (fps: number) => void
  onClickSanta?: () => void
}

const ANT_COLONY = { x: 290, y: 270 }
const INSTITUTION_RIDGE = { x: 1580, y: 265 }
const TRADE_STOP_ZONE = { x: 1520, y: 990 }
const DELIST_ZONE = { x: 430, y: 995 }

export class SafariEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private opts: SafariEngineOptions
  private sprites = new SpriteLoader()
  private dialogues = new DialogueManager()

  private snapshot: MarketSnapshot | null = null
  private animals: AnimalAgent[] = []
  private ants: AntAgent[] = []
  private eagles: EagleAgent[] = []
  private elephants: ElephantAgent[] = []
  private drones: DroneAgent[] = []
  private particles: Particle[] = []
  private moodMascot: { kind: 'bull' | 'bear' | null; x: number; y: number; facing: 1 | -1; phase: number } = {
    kind: null,
    x: 960,
    y: 590,
    facing: 1,
    phase: 0,
  }

  private worldId: ActiveWorldId = 'safari'
  private santaBubbleText = '호호호! 산타마을에 오신 것을 환영해요!'
  private santaBubbleTimer = 0
  private santaBubbleStep = 0
  private santaBubbleVisible = true

  private selectedCode: string | null = null
  private watchlist = new Set<string>()
  private showForces = true
  private speedMult = 1
  private paused = false
  private density = 1 // 0.5 .. 1.5
  private timeOverride: TimePhaseOverride = 'auto'
  private weatherOverride: WeatherOverride = 'auto'
  private observation: ObservationTarget = { type: 'overview' }
  private autoTour = false
  private autoTourTimer = 0

  // Camera in world space
  private camX = WORLD_W / 2
  private camY = WORLD_H / 2
  private camZoom = 1
  private targetCamX = WORLD_W / 2
  private targetCamY = WORLD_H / 2
  private targetCamZoom = 1
  private userDragged = false

  // Interaction
  private dragging = false
  private dragMoved = false
  private lastPtrX = 0
  private lastPtrY = 0

  private rafId = 0
  private lastTime = 0
  private fpsFrames = 0
  private fpsTimer = 0
  private worldClock = 0

  constructor(canvas: HTMLCanvasElement, opts: SafariEngineOptions) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context unavailable')
    this.ctx = ctx
    this.opts = opts

    this.sprites.preloadAll()
    this.initForces()
    this.bindEvents()
    this.handleResize()
    this.lastTime = performance.now()
    this.loop(this.lastTime)
  }

  private initForces(): void {
    this.ants = Array.from({ length: 34 }, (_, i) => ({
      x: ANT_COLONY.x + (Math.random() - 0.5) * 60,
      y: ANT_COLONY.y + (Math.random() - 0.5) * 40,
      targetIdx: i % 10,
      returning: false,
      speed: 48 + Math.random() * 28,
      phase: Math.random() * Math.PI * 2,
      carryingCoin: Math.random() > 0.35,
      offsetX: (Math.random() - 0.5) * 45,
      offsetY: (Math.random() - 0.5) * 28,
    }))

    this.eagles = Array.from({ length: 5 }, (_, i) => ({
      x: 300 + i * 280,
      y: 120 + (i % 3) * 55,
      vx: (i % 2 === 0 ? 1 : -1) * (55 + i * 8),
      vy: 8,
      phase: Math.random() * Math.PI * 2,
      scale: 0.9 + (i % 2) * 0.2,
    }))

    this.elephants = [
      { x: INSTITUTION_RIDGE.x - 40, y: INSTITUTION_RIDGE.y, targetX: 1180, targetY: 500, facing: -1, phase: 0, isMammoth: false, scale: 1.08 },
      { x: INSTITUTION_RIDGE.x + 50, y: INSTITUTION_RIDGE.y + 30, targetX: 1320, targetY: 580, facing: -1, phase: 1.5, isMammoth: false, scale: 0.92 },
      { x: INSTITUTION_RIDGE.x + 10, y: INSTITUTION_RIDGE.y - 10, targetX: 1050, targetY: 460, facing: -1, phase: 3.1, isMammoth: true, scale: 1.15 },
    ]

    this.drones = Array.from({ length: 4 }, (_, i) => ({
      x: 750 + i * 160,
      y: 440 + (i % 2) * 90,
      targetIdx: i,
      phase: Math.random() * Math.PI * 2,
      scanning: true,
    }))
  }

  setSnapshot(snap: MarketSnapshot): void {
    this.snapshot = snap
    const maxCap = Math.max(...snap.stocks.map((s) => s.marketCapEok), 1)
    const minCap = Math.min(...snap.stocks.map((s) => s.marketCapEok), 1)

    const prevMap = new Map(this.animals.map((a) => [a.stock.code, a]))
    const nextAnimals: AnimalAgent[] = snap.stocks.slice(0, 20).map((stock, i) => {
      const prev = prevMap.get(stock.code)
      const profile = getAnimalProfile(stock.code, stock.name)

      // Scale by log(marketCap)
      const capNorm =
        maxCap === minCap
          ? 0.6
          : (Math.log10(Math.max(1, stock.marketCapEok)) - Math.log10(Math.max(1, minCap))) /
            Math.max(0.1, Math.log10(maxCap) - Math.log10(minCap))
      const scale = 0.72 + capNorm * 0.56

      let targetY = rateToNormalizedY(stock.changeRate) * WORLD_H
      // Spread X nicely across the central safari (320 .. 1600), keeping top cap near center
      const spreadIndex = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2)
      let targetX = WORLD_W * 0.5 + spreadIndex * 92 + ((i * 37) % 40 - 20)
      targetX = Math.max(260, Math.min(WORLD_W - 260, targetX))

      if (stock.delisting) {
        targetX = DELIST_ZONE.x + (i % 3) * 35
        targetY = DELIST_ZONE.y - 30
      } else if (stock.tradeStop) {
        targetX = TRADE_STOP_ZONE.x + (i % 3) * 40
        targetY = TRADE_STOP_ZONE.y - 35
      }

      if (prev) {
        prev.stock = stock
        prev.profile = profile
        prev.scale = scale
        prev.targetX = targetX
        prev.targetY = targetY
        return prev
      }

      return {
        stock,
        profile,
        x: targetX,
        y: targetY,
        targetX,
        targetY,
        vx: (Math.random() > 0.5 ? 1 : -1) * 14,
        facing: i % 2 === 0 ? 1 : -1,
        phase: Math.random() * Math.PI * 2,
        scale,
        wanderTimer: Math.random() * 4,
      }
    })

    this.animals = nextAnimals

    // Mood mascot
    if (snap.index.changeRate >= 0.4) {
      this.moodMascot.kind = 'bull'
    } else if (snap.index.changeRate <= -0.4) {
      this.moodMascot.kind = 'bear'
    } else {
      this.moodMascot.kind = null
    }
  }

  setSelectedCode(code: string | null): void {
    this.selectedCode = code
  }

  setWatchlist(codes: string[]): void {
    this.watchlist = new Set(codes)
  }

  setWorld(worldId: ActiveWorldId): void {
    if (this.worldId === worldId) return
    this.worldId = worldId
    this.sprites.preloadWorld(worldId)
    if (worldId === 'santa') {
      const phase = getKstTimePhase(this.timeOverride)
      this.santaBubbleStep = 0
      this.santaBubbleText = pickSantaManagerBubble(this.snapshot, phase, 0)
      this.santaBubbleTimer = 0
      this.santaBubbleVisible = true
    }
  }

  triggerSupportCelebration(): void {
    for (let i = 0; i < 28; i++) {
      const a = this.animals[i % Math.max(1, this.animals.length)]
      const cx = a ? a.x : 960 + (Math.random() - 0.5) * 400
      const cy = a ? a.y - 20 : 540 + (Math.random() - 0.5) * 200
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 48,
        vy: -30 - Math.random() * 45,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.8,
        size: 3 + Math.random() * 3,
        color: i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#f87171' : '#34d399',
      })
    }
    if (this.worldId === 'santa') {
      this.santaBubbleText = '호호호! 따뜻한 크리스마스 선물 정말 고마워요!'
      this.santaBubbleTimer = 0
      this.santaBubbleVisible = true
    }
  }

  setShowForces(v: boolean): void {
    this.showForces = v
  }

  setSpeed(v: number): void {
    this.speedMult = v
  }

  setPaused(v: boolean): void {
    this.paused = v
  }

  setDensity(v: number): void {
    this.density = v
  }

  setTimeOverride(v: TimePhaseOverride): void {
    this.timeOverride = v
  }

  setWeatherOverride(v: WeatherOverride): void {
    this.weatherOverride = v
  }

  setDialogueFrequency(freq: DialogueFrequency): void {
    this.dialogues.setFrequency(freq)
  }

  setObservation(target: ObservationTarget): void {
    this.observation = target
    this.userDragged = false
    if (target.type === 'overview') {
      this.targetCamX = WORLD_W / 2
      this.targetCamY = WORLD_H / 2
      this.targetCamZoom = this.getFitZoom()
    } else {
      this.targetCamZoom = Math.max(this.getFitZoom() * 1.45, 1.05)
    }
  }

  setAutoTour(v: boolean): void {
    this.autoTour = v
    this.autoTourTimer = 0
    if (v) this.userDragged = false
  }

  zoomBy(factor: number): void {
    const minZ = this.getFitZoom()
    this.targetCamZoom = Math.max(minZ, Math.min(2.2, this.targetCamZoom * factor))
    const clamped = this.clampCam(this.targetCamX, this.targetCamY, this.targetCamZoom)
    this.targetCamX = clamped.x
    this.targetCamY = clamped.y
  }

  private clampCam(x: number, y: number, zoom: number): { x: number; y: number; zoom: number } {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    const minZoom = this.getFitZoom()
    const z = Math.max(minZoom, zoom)
    const halfW = (w / 2) / z
    const halfH = (h / 2) / z
    const cx = halfW * 2 >= WORLD_W ? WORLD_W / 2 : Math.max(halfW, Math.min(WORLD_W - halfW, x))
    const cy = halfH * 2 >= WORLD_H ? WORLD_H / 2 : Math.max(halfH, Math.min(WORLD_H - halfH, y))
    return { x: cx, y: cy, zoom: z }
  }

  resetCamera(): void {
    this.userDragged = false
    this.autoTour = false
    this.observation = { type: 'overview' }
    this.targetCamX = WORLD_W / 2
    this.targetCamY = WORLD_H / 2
    this.targetCamZoom = this.getFitZoom()
  }

  private getFitZoom(): number {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    return Math.max(w / WORLD_W, h / WORLD_H)
  }

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    if (!this.userDragged && this.observation.type === 'overview') {
      this.targetCamZoom = this.getFitZoom()
      this.camZoom = this.targetCamZoom
    }
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect()
    const sx = clientX - rect.left
    const sy = clientY - rect.top
    const cx = rect.width / 2
    const cy = rect.height / 2
    return {
      x: (sx - cx) / this.camZoom + this.camX,
      y: (sy - cy) / this.camZoom + this.camY,
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize)

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true
      this.dragMoved = false
      this.lastPtrX = e.clientX
      this.lastPtrY = e.clientY
    })

    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return
      const dx = e.clientX - this.lastPtrX
      const dy = e.clientY - this.lastPtrY
      if (Math.hypot(dx, dy) > 4) {
        this.dragMoved = true
        this.userDragged = true
      }
      this.lastPtrX = e.clientX
      this.lastPtrY = e.clientY
      this.targetCamX = Math.max(300, Math.min(WORLD_W - 300, this.targetCamX - dx / this.camZoom))
      this.targetCamY = Math.max(200, Math.min(WORLD_H - 200, this.targetCamY - dy / this.camZoom))
    })

    window.addEventListener('pointerup', (e) => {
      if (!this.dragging) return
      this.dragging = false
      if (!this.dragMoved) {
        this.handleClick(e.clientX, e.clientY)
      }
    })

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        const factor = e.deltaY < 0 ? 1.1 : 0.9
        this.zoomBy(factor)
      },
      { passive: false }
    )
  }

  private handleClick(clientX: number, clientY: number): void {
    const pt = this.screenToWorld(clientX, clientY)
    if (this.worldId === 'santa') {
      const santaDist = Math.hypot(pt.x - 1060, pt.y - 545)
      if (santaDist < 58) {
        const phase = getKstTimePhase(this.timeOverride)
        this.santaBubbleStep += 1
        this.santaBubbleText = pickSantaManagerBubble(this.snapshot, phase, this.santaBubbleStep)
        this.santaBubbleTimer = 0
        this.santaBubbleVisible = true
        this.opts.onClickSanta?.()
        return
      }
    }
    let best: AnimalAgent | null = null
    let bestDist = 55
    for (const a of this.animals) {
      const d = Math.hypot(pt.x - a.x, pt.y - a.y)
      if (d < bestDist * a.scale) {
        bestDist = d
        best = a
      }
    }
    if (best) {
      this.selectedCode = best.stock.code
      this.opts.onSelectStock(best.stock)
    }
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop)

    // Background tab optimization
    if (document.visibilityState === 'hidden') {
      this.lastTime = now
      return
    }

    const rawDt = Math.min(0.05, (now - this.lastTime) / 1000)
    this.lastTime = now

    this.fpsFrames++
    this.fpsTimer += rawDt
    if (this.fpsTimer >= 0.6) {
      this.opts.onStats?.(Math.round(this.fpsFrames / this.fpsTimer))
      this.fpsFrames = 0
      this.fpsTimer = 0
    }

    const dt = this.paused ? 0 : rawDt * this.speedMult
    this.worldClock += dt
    this.update(dt, rawDt)
    this.render()
  }

  private update(dt: number, rawDt: number): void {
    const phase = getKstTimePhase(this.timeOverride)

    // Update animals (smooth lerp + gentle patrol + collision avoidance)
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i]
      if (a.stock.tradeStop || a.stock.delisting) {
        a.x += (a.targetX - a.x) * Math.min(1, dt * 3)
        a.y += (a.targetY - a.y) * Math.min(1, dt * 3)
        continue
      }

      const activity = Math.min(2.2, 0.5 + Math.log10(Math.max(10, a.stock.tradingValueEok)) * 0.45)
      a.wanderTimer -= dt
      if (a.wanderTimer <= 0) {
        a.wanderTimer = 2.5 + Math.random() * 3.5
        a.vx = (Math.random() > 0.5 ? 1 : -1) * (10 + activity * 14)
      }

      a.targetX += a.vx * dt
      if (a.targetX < 250) {
        a.targetX = 250
        a.vx = Math.abs(a.vx)
      } else if (a.targetX > WORLD_W - 250) {
        a.targetX = WORLD_W - 250
        a.vx = -Math.abs(a.vx)
      }

      // Collision repulsion with other animals
      for (let j = 0; j < this.animals.length; j++) {
        if (i === j) continue
        const b = this.animals[j]
        const dx = a.x - b.x
        const dy = a.y - b.y
        const dist = Math.hypot(dx, dy)
        const minDist = 68 * (a.scale + b.scale) * 0.5
        if (dist > 0.1 && dist < minDist) {
          const push = ((minDist - dist) / minDist) * 35 * dt
          a.targetX += (dx / dist) * push
        }
      }

      const prevX = a.x
      a.x += (a.targetX - a.x) * Math.min(1, dt * 2.2)
      a.y += (a.targetY - a.y) * Math.min(1, dt * 2.2)
      if (Math.abs(a.x - prevX) > 0.05) {
        a.facing = a.x >= prevX ? 1 : -1
      }
      a.phase += dt * (3.5 + activity * 2.2)

      // Dust / bubble particles for high trading volume/value
      if (dt > 0 && activity > 1.35 && Math.random() < 0.06 * activity) {
        const isAq = this.worldId === 'aquarium'
        this.particles.push({
          x: a.x - a.facing * 15,
          y: a.y + (isAq ? 4 : 16) * a.scale,
          vx: -a.facing * (isAq ? 4 : 8 + Math.random() * 12),
          vy: isAq ? -16 - Math.random() * 16 : -4 - Math.random() * 8,
          life: 0,
          maxLife: 0.8 + Math.random() * 0.5,
          color: isAq
            ? 'rgba(186, 230, 253, 0.78)'
            : a.stock.changeRate >= 0
              ? 'rgba(254, 215, 170, 0.7)'
              : 'rgba(191, 219, 254, 0.7)',
          size: 3 + Math.random() * 3,
        })
      }
    }

    // Update ants
    const flow = this.snapshot?.investorFlow
    const antBuy = (flow?.personalEok ?? 0) >= 0
    const activeAnts = Math.max(6, Math.min(this.ants.length, Math.round((12 + Math.min(22, Math.abs(flow?.personalEok ?? 500) / 180)) * this.density)))

    for (let i = 0; i < activeAnts; i++) {
      const ant = this.ants[i]
      let destX = ANT_COLONY.x + ant.offsetX
      let destY = ANT_COLONY.y + ant.offsetY

      if (phase === 'premarket') {
        destX = ANT_COLONY.x + (i % 7) * 14 - 40
        destY = ANT_COLONY.y + 35 + Math.floor(i / 7) * 12
      } else if (phase === 'afterhours' || phase === 'night' || phase === 'holiday') {
        destX = ANT_COLONY.x + (Math.random() - 0.5) * 18
        destY = ANT_COLONY.y + (Math.random() - 0.5) * 10
      } else if (this.animals.length > 0 && !ant.returning) {
        const targetAnimal = this.animals[ant.targetIdx % Math.min(8, this.animals.length)]
        destX = targetAnimal.x + ant.offsetX
        destY = targetAnimal.y + 18 + ant.offsetY * 0.4
      }

      const dx = destX - ant.x
      const dy = destY - ant.y
      const dist = Math.hypot(dx, dy)
      if (dist < 14) {
        if (phase === 'intraday') {
          ant.returning = !ant.returning
          ant.carryingCoin = antBuy ? !ant.returning : ant.returning
          if (!ant.returning) ant.targetIdx = (ant.targetIdx + 3) % Math.max(1, Math.min(8, this.animals.length))
        }
      } else if (dt > 0) {
        const step = Math.min(dist, ant.speed * dt)
        ant.x += (dx / dist) * step
        ant.y += (dy / dist) * step
        ant.phase += dt * 14
      }
    }

    // Update eagles
    const foreignBuy = (flow?.foreignEok ?? 0) >= 0
    for (const e of this.eagles) {
      e.x += e.vx * dt
      e.y += Math.sin(this.worldClock * 1.4 + e.phase) * 18 * dt
      e.phase += dt * 5.2
      const minY = foreignBuy ? 120 : 60
      const maxY = foreignBuy ? 360 : 180
      if (e.y < minY) e.y += 20 * dt
      if (e.y > maxY) e.y -= 20 * dt
      if (e.x > WORLD_W + 80) e.x = -80
      if (e.x < -80) e.x = WORLD_W + 80
    }

    // Update elephants & mammoth
    const instBuy = (flow?.institutionalEok ?? 0) >= 0
    for (let i = 0; i < this.elephants.length; i++) {
      const el = this.elephants[i]
      const targetX = instBuy && phase === 'intraday' ? 1120 + i * 110 : INSTITUTION_RIDGE.x + (i - 1) * 55
      const targetY = instBuy && phase === 'intraday' ? 460 + i * 55 : INSTITUTION_RIDGE.y + i * 18
      const dx = targetX - el.x
      const dy = targetY - el.y
      const dist = Math.hypot(dx, dy)
      if (dist > 6 && dt > 0) {
        el.facing = dx >= 0 ? 1 : -1
        el.x += (dx / dist) * 26 * dt
        el.y += (dy / dist) * 26 * dt
        el.phase += dt * 3.2
      }
    }

    // Update drones
    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i]
      if (this.animals.length > 0) {
        const target = this.animals[(d.targetIdx + Math.floor(this.worldClock / 6)) % Math.min(6, this.animals.length)]
        const tx = target.x + Math.sin(this.worldClock * 1.5 + i) * 45
        const ty = target.y - 55
        d.x += (tx - d.x) * Math.min(1, dt * 1.8)
        d.y += (ty - d.y) * Math.min(1, dt * 1.8)
      }
      d.phase += dt * 4
    }

    // Update mood mascot
    if (this.moodMascot.kind && dt > 0) {
      this.moodMascot.x += this.moodMascot.facing * 42 * dt
      if (this.moodMascot.x > 1450) this.moodMascot.facing = -1
      if (this.moodMascot.x < 470) this.moodMascot.facing = 1
      this.moodMascot.phase += dt * 6
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]
      p.life += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.life >= p.maxLife) this.particles.splice(i, 1)
    }

    // Observation & Auto Tour camera
    if (this.autoTour && !this.userDragged && this.animals.length > 0) {
      this.autoTourTimer += rawDt
      const idx = Math.floor(this.autoTourTimer / 5) % Math.min(6, this.animals.length)
      const target = this.animals[idx]
      this.targetCamX = target.x
      this.targetCamY = target.y
      this.targetCamZoom = Math.max(this.getFitZoom() * 1.35, 1.0)
    } else if (!this.userDragged && this.observation.type !== 'overview') {
      if (this.observation.type === 'stock') {
        const a = this.animals.find((x) => x.stock.code === (this.observation as { type: 'stock'; code: string }).code)
        if (a) {
          this.targetCamX = a.x
          this.targetCamY = a.y
        }
      } else if (this.observation.type === 'ants' && this.ants[0]) {
        this.targetCamX = this.ants[0].x
        this.targetCamY = this.ants[0].y
      } else if (this.observation.type === 'eagles' && this.eagles[0]) {
        this.targetCamX = this.eagles[0].x
        this.targetCamY = this.eagles[0].y + 40
      } else if (this.observation.type === 'elephants' && this.elephants[0]) {
        this.targetCamX = this.elephants[0].x
        this.targetCamY = this.elephants[0].y
      } else if (this.observation.type === 'drones' && this.drones[0]) {
        this.targetCamX = this.drones[0].x
        this.targetCamY = this.drones[0].y + 30
      }
    }

    const clampedTarget = this.clampCam(this.targetCamX, this.targetCamY, this.targetCamZoom)
    this.targetCamX = clampedTarget.x
    this.targetCamY = clampedTarget.y
    this.targetCamZoom = clampedTarget.zoom

    this.camX += (this.targetCamX - this.camX) * Math.min(1, rawDt * 4.5)
    this.camY += (this.targetCamY - this.camY) * Math.min(1, rawDt * 4.5)
    this.camZoom += (this.targetCamZoom - this.camZoom) * Math.min(1, rawDt * 4.5)

    const clampedLive = this.clampCam(this.camX, this.camY, this.camZoom)
    this.camX = clampedLive.x
    this.camY = clampedLive.y
    this.camZoom = clampedLive.zoom

    this.dialogues.update(dt, this.animals, this.snapshot, phase)

    if (this.worldId === 'santa') {
      this.santaBubbleTimer += rawDt
      if (this.santaBubbleTimer > 9.5) {
        this.santaBubbleTimer = 0
        this.santaBubbleStep += 1
        this.santaBubbleText = pickSantaManagerBubble(this.snapshot, phase, this.santaBubbleStep)
        this.santaBubbleVisible = true
      }
    }
  }

  private render(): void {
    const ctx = this.ctx
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cw = this.canvas.width / dpr
    const ch = this.canvas.height / dpr
    const phase = getKstTimePhase(this.timeOverride)

    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, cw, ch)

    // Camera transform
    ctx.translate(cw / 2, ch / 2)
    ctx.scale(this.camZoom, this.camZoom)
    ctx.translate(-this.camX, -this.camY)

    if (this.worldId === 'santa') {
      this.drawSantaEnvironment(ctx, phase)
      this.drawSantaLandmarks(ctx, phase)
    } else if (this.worldId === 'aquarium') {
      const aqCtx = {
        ctx,
        sprites: this.sprites,
        worldClock: this.worldClock,
        density: this.density,
        worldW: WORLD_W,
        worldH: WORLD_H,
        phase,
        antColony: ANT_COLONY,
        institutionRidge: INSTITUTION_RIDGE,
        tradeStopZone: TRADE_STOP_ZONE,
        delistZone: DELIST_ZONE,
        drawSpriteAnimated: this.drawSpriteAnimated.bind(this),
        drawSignpost: this.drawSignpost.bind(this),
      }
      drawAquariumEnvironment(aqCtx)
      drawAquariumLandmarksAndCreatures(aqCtx)
    } else {
      this.drawEnvironment(ctx, phase)
      this.drawLandmarks(ctx, phase)
    }

    // Draw particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife)
      ctx.fillStyle = p.color
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Draw Ants (ground layer)
    if (this.showForces) {
      const flow = this.snapshot?.investorFlow
      const activeAnts = Math.max(
        6,
        Math.min(this.ants.length, Math.round((12 + Math.min(22, Math.abs(flow?.personalEok ?? 500) / 180)) * this.density))
      )
      const antImg = this.sprites.getInvestorSprite('ant', this.worldId)
      const giftImg = this.worldId === 'santa' ? this.sprites.get('santa:prop:gift_box') : null
      for (let i = 0; i < activeAnts; i++) {
        const ant = this.ants[i]
        if (antImg) {
          this.drawSpriteAnimated(ctx, antImg, ant.x, ant.y + 8, 22, 1, ant.phase, 'walk', false, false)
          if (ant.carryingCoin) {
            if (this.worldId === 'santa') {
              if (giftImg) {
                ctx.drawImage(giftImg, ant.x - 5, ant.y - 20, 12, 12)
              } else {
                ctx.fillStyle = '#ef4444'
                ctx.fillRect(ant.x - 3, ant.y - 16, 7, 7)
                ctx.fillStyle = '#fbbf24'
                ctx.fillRect(ant.x - 0.5, ant.y - 16, 2, 7)
              }
            } else if (this.worldId === 'aquarium') {
              ctx.fillStyle = '#e0f2fe'
              ctx.strokeStyle = '#38bdf8'
              ctx.lineWidth = 1
              ctx.beginPath()
              ctx.arc(ant.x + 2, ant.y - 12, 3.2, 0, Math.PI * 2)
              ctx.fill()
              ctx.stroke()
            } else {
              ctx.fillStyle = '#fbbf24'
              ctx.beginPath()
              ctx.arc(ant.x + 2, ant.y - 12, 2.8, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        } else {
          drawAnt(ctx, ant.x, ant.y, 0, ant.phase, ant.carryingCoin, 1.05)
        }
      }
    }

    // Sort animals by Y for depth layering
    const sortedAnimals = [...this.animals].sort((a, b) => a.y - b.y)
    for (const a of sortedAnimals) {
      const animalImg = this.sprites.getAnimalSprite(a.profile.species, this.worldId)
      const speedVal = Math.min(1.5, Math.log10(Math.max(10, a.stock.tradingValueEok)) * 0.35)
      if (animalImg) {
        const animKind =
          this.worldId === 'aquarium'
            ? a.stock.tradeStop || phase === 'night'
              ? 'hover'
              : 'fly'
            : a.stock.tradeStop || phase === 'night'
              ? 'idle'
              : a.stock.changeRate >= 3
                ? 'happy'
                : a.stock.changeRate <= -3
                  ? 'sad'
                  : speedVal > 1.0
                    ? 'run'
                    : 'walk'
        this.drawSpriteAnimated(
          ctx,
          animalImg,
          a.x,
          a.y + 18 * a.scale,
          76 * a.scale,
          a.facing,
          a.phase,
          animKind,
          a.stock.code === this.selectedCode,
          phase === 'night'
        )
      } else {
        drawCompanyAnimal({
          ctx,
          x: a.x,
          y: a.y,
          scale: a.scale,
          facing: a.facing,
          phase: a.phase,
          speed: speedVal,
          species: a.profile.species,
          primaryColor: a.profile.primaryColor,
          accentColor: a.profile.accentColor,
          selected: a.stock.code === this.selectedCode,
          tradeStop: a.stock.tradeStop,
        })
      }
      if (this.worldId === 'santa') {
        this.drawSantaAnimalAccessory(ctx, a)
      } else if (this.worldId === 'aquarium') {
        drawAquariumAnimalAccessory(
          ctx,
          this.sprites,
          this.worldClock,
          a.stock.code,
          a.profile.species,
          a.x,
          a.y,
          a.scale,
          a.phase
        )
      }
      this.drawAnimalLabel(ctx, a)
    }

    // Mood mascot
    if (this.moodMascot.kind) {
      const moodImg = this.sprites.getInvestorSprite(
        this.moodMascot.kind === 'bull' ? 'bull' : 'bear',
        this.worldId
      )
      if (moodImg) {
        this.drawSpriteAnimated(
          ctx,
          moodImg,
          this.moodMascot.x,
          this.moodMascot.y + 18,
          74,
          this.moodMascot.facing,
          this.moodMascot.phase,
          this.moodMascot.kind === 'bull' ? 'run' : 'walk',
          false,
          false
        )
      } else {
        drawMarketMoodMascot(ctx, this.moodMascot.kind, this.moodMascot.x, this.moodMascot.y, this.moodMascot.facing, this.moodMascot.phase, 0.95)
      }
    }

    // Elephants & Mammoth
    if (this.showForces) {
      for (const el of this.elephants) {
        const elImg = this.sprites.getInvestorSprite(el.isMammoth ? 'mammoth' : 'elephant', this.worldId)
        if (elImg) {
          this.drawSpriteAnimated(ctx, elImg, el.x, el.y + 20 * el.scale, 86 * el.scale, el.facing, el.phase, 'walk', false, false)
          if (this.worldId === 'santa') {
            const gift = this.sprites.get('santa:prop:gift_box')
            if (gift) {
              ctx.drawImage(gift, el.x - 13 * el.scale, el.y - 30 * el.scale, 26 * el.scale, 26 * el.scale)
            }
          }
        } else {
          drawElephantOrMammoth(ctx, el.x, el.y, el.facing, el.phase, el.isMammoth, el.scale)
        }
      }
      // Program Drones
      const progActive = Math.max(1, Math.min(this.drones.length, Math.round((1 + Math.abs(this.snapshot?.investorFlow.programTotalEok ?? 500) / 800) * this.density)))
      const droneImg = this.sprites.getInvestorSprite('robot', this.worldId)
      for (let i = 0; i < progActive; i++) {
        const d = this.drones[i]
        if (droneImg) {
          // Cyan holographic scan beam under drone
          if (d.scanning) {
            const grad = ctx.createLinearGradient(d.x, d.y + 4, d.x, d.y + 56)
            grad.addColorStop(0, 'rgba(34, 211, 238, 0.42)')
            grad.addColorStop(1, 'rgba(34, 211, 238, 0)')
            ctx.fillStyle = grad
            ctx.beginPath()
            ctx.moveTo(d.x - 5, d.y + 4)
            ctx.lineTo(d.x + 5, d.y + 4)
            ctx.lineTo(d.x + 22, d.y + 56)
            ctx.lineTo(d.x - 22, d.y + 56)
            ctx.closePath()
            ctx.fill()
          }
          this.drawSpriteAnimated(ctx, droneImg, d.x, d.y + 16, 42, 1, d.phase, 'hover', false, false)
          if (this.worldId === 'santa') {
            const gift = this.sprites.get('santa:prop:gift_box')
            if (gift) {
              ctx.drawImage(gift, d.x - 9, d.y + 12 + Math.sin(d.phase) * 3, 18, 18)
            }
          }
        } else {
          drawProgramDrone(ctx, d.x, d.y, d.phase, d.scanning, 1)
        }
      }
      // Eagles in sky
      const eagleCount = Math.max(2, Math.min(this.eagles.length, Math.round((2 + Math.abs(this.snapshot?.investorFlow.foreignEok ?? 600) / 900) * this.density)))
      const eagleImg = this.sprites.getInvestorSprite('eagle', this.worldId)
      for (let i = 0; i < eagleCount; i++) {
        const e = this.eagles[i]
        if (eagleImg) {
          // Ground shadow below soaring eagle (skip in underwater aquarium)
          if (this.worldId !== 'aquarium') {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.16)'
            ctx.beginPath()
            ctx.ellipse(e.x, e.y + 58 * e.scale, 18 * e.scale, 6 * e.scale, 0, 0, Math.PI * 2)
            ctx.fill()
          }
          this.drawSpriteAnimated(ctx, eagleImg, e.x, e.y + 18, 62 * e.scale, e.vx >= 0 ? 1 : -1, e.phase, 'fly', false, false)
          if (this.worldId === 'santa') {
            const hat = this.sprites.get('santa:prop:santa_hat')
            if (hat) {
              ctx.drawImage(hat, e.x - 10 * e.scale, e.y - 28 * e.scale, 20 * e.scale, 20 * e.scale)
            }
          }
        } else {
          drawEagle(ctx, e.x, e.y, e.vx >= 0 ? 1 : -1, e.phase, e.scale)
        }
      }
    }

    // Speech bubbles above animals
    this.drawSpeechBubbles(ctx)

    // Foreground Weather Effects (Rain, Windy Leaves, Fog), Santa Snow, or Aquarium Bubbles
    if (this.worldId === 'santa') {
      this.drawSantaWeatherForeground(ctx, phase)
    } else if (this.worldId === 'aquarium') {
      drawAquariumForeground(ctx, this.worldClock, this.density, WORLD_W, WORLD_H, phase)
    } else {
      this.drawWeatherForeground(ctx, phase)
    }

    ctx.restore()
  }

  private drawSpeechBubbles(ctx: CanvasRenderingContext2D): void {
    const bubbles = this.dialogues.getBubbles()
    if (bubbles.length === 0) return

    const animalByCode = new Map(this.animals.map((a) => [a.stock.code, a]))
    ctx.save()
    ctx.font = '600 12px "Noto Sans KR", sans-serif'

    for (const b of bubbles) {
      const a = animalByCode.get(b.code)
      if (!a) continue

      const fadeIn = Math.min(1, b.elapsed / 0.25)
      const fadeOut = Math.min(1, Math.max(0, (b.duration - b.elapsed) / 0.45))
      const alpha = Math.min(fadeIn, fadeOut)
      if (alpha <= 0.02) continue

      // Word-wrap text into lines up to 175px wide
      const maxW = 175
      const words = b.text.split(' ')
      const lines: string[] = []
      let cur = ''
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w
        if (ctx.measureText(test).width > maxW && cur) {
          lines.push(cur)
          cur = w
        } else {
          cur = test
        }
      }
      if (cur) lines.push(cur)

      const lineH = 16
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 60)
      const boxW = textW + 20
      const boxH = lines.length * lineH + 14
      const floatUp = (1 - fadeIn) * 6
      const bx = Math.max(boxW / 2 + 16, Math.min(WORLD_W - boxW / 2 - 16, a.x))
      const by = a.y - 68 * a.scale - floatUp

      ctx.globalAlpha = alpha
      ctx.fillStyle = b.isEdu ? 'rgba(236, 253, 245, 0.96)' : 'rgba(255, 251, 235, 0.96)'
      ctx.strokeStyle = b.isEdu ? '#10b981' : '#d97706'
      ctx.lineWidth = 1.8

      ctx.beginPath()
      ctx.roundRect(bx - boxW / 2, by - boxH, boxW, boxH, 12)
      ctx.fill()
      ctx.stroke()

      // Pointer tail
      ctx.beginPath()
      ctx.moveTo(bx - 6, by)
      ctx.lineTo(bx, by + 7)
      ctx.lineTo(bx + 6, by)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#1e293b'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      lines.forEach((line, idx) => {
        ctx.fillText(line, bx, by - boxH + 7 + lineH * (idx + 0.5))
      })
    }

    ctx.restore()
  }

  private drawWeatherForeground(ctx: CanvasRenderingContext2D, phase: Exclude<TimePhaseOverride, 'auto'>): void {
    const weather = resolveWeather(this.weatherOverride, this.snapshot, phase)

    if (weather === 'rain') {
      ctx.save()
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)'
      ctx.lineWidth = 1.6
      for (let i = 0; i < 95; i++) {
        const rx = ((i * 173 + this.worldClock * 180) % (WORLD_W + 120)) - 60
        const ry = ((i * 97 + this.worldClock * 680) % (WORLD_H + 80)) - 40
        ctx.beginPath()
        ctx.moveTo(rx, ry)
        ctx.lineTo(rx - 9, ry + 26)
        ctx.stroke()
      }
      // Expanding raindrop splash rings on ground/ponds
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)'
      ctx.lineWidth = 1.2
      for (let i = 0; i < 16; i++) {
        const t = (this.worldClock * 1.8 + i * 0.37) % 1
        const sx = 180 + ((i * 211) % (WORLD_W - 360))
        const sy = 440 + ((i * 149) % 620)
        ctx.globalAlpha = 1 - t
        ctx.beginPath()
        ctx.ellipse(sx, sy, 4 + t * 14, 1.5 + t * 4.5, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    } else if (weather === 'windy') {
      for (let i = 0; i < 18; i++) {
        const lx = ((i * 241 + this.worldClock * 230) % (WORLD_W + 100)) - 50
        const ly = 300 + ((i * 139) % 720) + Math.sin(this.worldClock * 3 + i) * 28
        ctx.save()
        ctx.translate(lx, ly)
        ctx.rotate(this.worldClock * 2.5 + i)
        ctx.fillStyle = i % 2 === 0 ? 'rgba(132, 204, 22, 0.78)' : 'rgba(250, 204, 21, 0.75)'
        ctx.beginPath()
        ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    } else if (weather === 'foggy') {
      ctx.save()
      for (let i = 0; i < 4; i++) {
        const mx = ((i * 520 + this.worldClock * 14) % (WORLD_W + 400)) - 200
        const my = 260 + i * 165
        const grad = ctx.createRadialGradient(mx, my, 40, mx, my, 360)
        grad.addColorStop(0, 'rgba(241, 245, 249, 0.28)')
        grad.addColorStop(1, 'rgba(241, 245, 249, 0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.ellipse(mx, my, 360, 95, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  private drawSpriteAnimated(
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
  ): void {
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight)
    const h = targetHeight
    const w = h * aspect

    let bobY = 0
    let tilt = 0
    let sx = 1
    let sy = 1

    if (anim === 'walk') {
      bobY = Math.abs(Math.sin(phase)) * (h * 0.06)
      tilt = Math.cos(phase) * 0.045
      sx = 1 + Math.sin(phase * 2) * 0.025
      sy = 1 - Math.sin(phase * 2) * 0.025
    } else if (anim === 'run') {
      bobY = Math.abs(Math.sin(phase * 1.3)) * (h * 0.11)
      tilt = Math.cos(phase * 1.3) * 0.08
      sx = 1 + Math.sin(phase * 2.6) * 0.04
      sy = 1 - Math.sin(phase * 2.6) * 0.04
    } else if (anim === 'happy') {
      bobY = Math.abs(Math.sin(phase * 1.5)) * (h * 0.15)
      tilt = Math.sin(phase * 1.5) * 0.06
    } else if (anim === 'sad') {
      bobY = Math.abs(Math.sin(phase * 0.5)) * (h * 0.02)
      tilt = -0.05
      sy = 0.96
    } else if (anim === 'fly') {
      bobY = Math.sin(phase) * (h * 0.14)
      tilt = Math.cos(phase) * 0.07
      sy = 0.88 + Math.sin(phase * 1.5) * 0.12
    } else if (anim === 'hover') {
      bobY = Math.sin(phase * 2) * 5
      tilt = Math.sin(phase) * 0.05
    } else {
      // idle breathing
      sy = 1 + Math.sin(phase * 0.7) * 0.02
    }

    ctx.save()
    ctx.translate(x, footY)

    if (anim !== 'fly' && anim !== 'hover') {
      ctx.fillStyle = 'rgba(15, 32, 20, 0.25)'
      ctx.beginPath()
      ctx.ellipse(0, 0, w * 0.36, Math.max(4, h * 0.1), 0, 0, Math.PI * 2)
      ctx.fill()
    }

    if (selected) {
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(0, 0, w * 0.46, Math.max(6, h * 0.14), 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.translate(0, -bobY)
    ctx.rotate(tilt * facing)
    ctx.scale(facing * sx, sy)
    ctx.drawImage(img, -w / 2, -h, w, h)
    ctx.restore()

    if (sleeping) {
      ctx.save()
      ctx.font = 'bold 12px sans-serif'
      ctx.fillStyle = 'rgba(254, 249, 195, 0.85)'
      const floatY = (this.worldClock * 12) % 16
      ctx.fillText('Zz', x + 16, footY - h - floatY)
      ctx.restore()
    }
  }

  private drawEnvironment(ctx: CanvasRenderingContext2D, phase: Exclude<TimePhaseOverride, 'auto'>): void {
    const weather = resolveWeather(this.weatherOverride, this.snapshot, phase)
    const bgKey =
      weather === 'rain'
        ? 'bg:rain'
        : weather === 'cloudy'
          ? 'bg:cloudy'
          : phase === 'premarket'
            ? 'bg:morning'
            : phase === 'afterhours'
              ? 'bg:sunset'
              : phase === 'night'
                ? 'bg:night'
                : 'bg:day'
    const bgImg = this.sprites.get(bgKey) ?? this.sprites.get('bg:day')
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, WORLD_W, WORLD_H)

      // 1. Warm sunbeams / atmospheric horizon glow
      if (phase !== 'night') {
        const sunGrad = ctx.createRadialGradient(960, 140, 20, 960, 180, 720)
        if (phase === 'afterhours') {
          sunGrad.addColorStop(0, 'rgba(251, 146, 60, 0.28)')
          sunGrad.addColorStop(0.5, 'rgba(244, 114, 182, 0.12)')
          sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)')
        } else {
          sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.25)')
          sunGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.08)')
          sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)')
        }
        ctx.fillStyle = sunGrad
        ctx.fillRect(0, 0, WORLD_W, WORLD_H)
      }

      // 2. Drifting stylized clouds in upper sky
      ctx.save()
      ctx.fillStyle = phase === 'night' ? 'rgba(148, 163, 184, 0.16)' : phase === 'afterhours' ? 'rgba(254, 215, 170, 0.45)' : 'rgba(255, 255, 255, 0.55)'
      for (let i = 0; i < 5; i++) {
        const cx = ((i * 420 + this.worldClock * (8 + i * 2)) % (WORLD_W + 260)) - 130
        const cy = 58 + (i % 3) * 34
        ctx.beginPath()
        ctx.ellipse(cx, cy, 58, 20, 0, 0, Math.PI * 2)
        ctx.ellipse(cx - 30, cy + 5, 36, 15, 0, 0, Math.PI * 2)
        ctx.ellipse(cx + 32, cy + 6, 34, 14, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      // 3. Distant horizon birds gliding slowly
      if (phase !== 'night') {
        ctx.save()
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)'
        ctx.lineWidth = 1.8
        for (let i = 0; i < 4; i++) {
          const bx = ((i * 380 + this.worldClock * 18) % (WORLD_W + 120)) - 60
          const by = 145 + Math.sin(this.worldClock * 1.4 + i) * 14 + (i % 2) * 24
          const flap = Math.sin(this.worldClock * 5 + i * 1.7) * 4
          ctx.beginPath()
          ctx.moveTo(bx - 8, by + flap)
          ctx.quadraticCurveTo(bx - 3, by - 4, bx, by)
          ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + flap)
          ctx.stroke()
        }
        ctx.restore()
      }

      // 4. Animated pond ripples & water sparkles
      ctx.save()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)'
      ctx.lineWidth = 1.8
      for (const [px, py, rx, ry] of [
        [375, 505, 48, 14],
        [1235, 435, 44, 12],
        [1495, 515, 62, 18],
      ]) {
        const pulse = (Math.sin(this.worldClock * 2.2 + px) + 1) * 0.5
        ctx.globalAlpha = 0.25 + pulse * 0.35
        ctx.beginPath()
        ctx.ellipse(px, py, rx * (0.75 + pulse * 0.25), ry * (0.75 + pulse * 0.25), 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()

      // 5. Swaying wildflowers & grass tufts + fluttering butterflies
      ctx.save()
      const sway = Math.sin(this.worldClock * 2.0) * 3.5
      for (let i = 0; i < 24; i++) {
        const fx = 140 + ((i * 193) % (WORLD_W - 280))
        const fy = 440 + ((i * 131) % 620)
        // Small grass blades
        ctx.strokeStyle = phase === 'night' ? 'rgba(34, 197, 94, 0.35)' : 'rgba(101, 163, 13, 0.55)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(fx, fy)
        ctx.quadraticCurveTo(fx + sway * 0.5, fy - 7, fx + sway, fy - 13)
        ctx.moveTo(fx + 5, fy)
        ctx.quadraticCurveTo(fx + 6 + sway * 0.5, fy - 6, fx + 8 + sway, fy - 11)
        ctx.stroke()
        // Tiny flower head on every 2nd tuft
        if (i % 2 === 0) {
          ctx.fillStyle = i % 4 === 0 ? '#fef08a' : '#fda4af'
          ctx.beginPath()
          ctx.arc(fx + sway, fy - 14, 2.8, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (phase !== 'night') {
        for (let i = 0; i < 6; i++) {
          const bfx = 320 + i * 240 + Math.sin(this.worldClock * 1.1 + i * 2) * 55
          const bfy = 520 + (i % 3) * 140 + Math.cos(this.worldClock * 1.8 + i) * 28
          const wing = 2.5 + Math.abs(Math.sin(this.worldClock * 10 + i)) * 3.5
          ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f9a8d4'
          ctx.beginPath()
          ctx.ellipse(bfx - 2, bfy, wing, 2.5, -0.3, 0, Math.PI * 2)
          ctx.ellipse(bfx + 2, bfy, wing, 2.5, 0.3, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()

      // 6. Subtle fireflies at night
      if (phase === 'night') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.78)'
        for (let i = 0; i < 24; i++) {
          const fx = (i * 213 + Math.sin(this.worldClock + i) * 28) % WORLD_W
          const fy = 420 + ((i * 137 + Math.cos(this.worldClock * 0.8 + i) * 24) % 620)
          ctx.beginPath()
          ctx.arc(fx, fy, 2.5 + Math.sin(this.worldClock * 3 + i) * 1.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 7. Gentle vignette for depth
      const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.34, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.68)
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
      vig.addColorStop(1, 'rgba(10, 20, 14, 0.24)')
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, WORLD_W, WORLD_H)
      return
    }

    // Fallback vector sky gradient if WebP hasn't loaded yet
    const sky = ctx.createLinearGradient(0, 0, 0, 420)
    if (phase === 'night') {
      sky.addColorStop(0, '#0b132b')
      sky.addColorStop(0.6, '#1c2541')
      sky.addColorStop(1, '#3a506b')
    } else if (phase === 'afterhours') {
      sky.addColorStop(0, '#4c1d95')
      sky.addColorStop(0.5, '#db2777')
      sky.addColorStop(1, '#fbbf24')
    } else if (phase === 'premarket') {
      sky.addColorStop(0, '#38bdf8')
      sky.addColorStop(0.6, '#bae6fd')
      sky.addColorStop(1, '#fef3c7')
    } else {
      // Golden warm safari afternoon (matching concept image)
      sky.addColorStop(0, '#5b8fb9')
      sky.addColorStop(0.45, '#f6b365')
      sky.addColorStop(1, '#fde68a')
    }
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, WORLD_W, 430)

    // Sun or Moon
    if (phase === 'night') {
      ctx.fillStyle = '#fef9c3'
      ctx.beginPath()
      ctx.arc(960, 175, 42, 0, Math.PI * 2)
      ctx.fill()
      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      for (let i = 0; i < 40; i++) {
        const sx = (i * 197) % WORLD_W
        const sy = (i * 89) % 210
        ctx.fillRect(sx, sy, 2.2, 2.2)
      }
    } else {
      const sunGrad = ctx.createRadialGradient(960, 235, 10, 960, 235, 110)
      sunGrad.addColorStop(0, '#fffbeb')
      sunGrad.addColorStop(0.4, '#fde047')
      sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)')
      ctx.fillStyle = sunGrad
      ctx.beginPath()
      ctx.arc(960, 235, 110, 0, Math.PI * 2)
      ctx.fill()
    }

    // Distant mountains
    ctx.fillStyle = phase === 'night' ? '#1e293b' : '#7c6f82'
    ctx.beginPath()
    ctx.moveTo(0, 290)
    ctx.lineTo(280, 210)
    ctx.lineTo(540, 260)
    ctx.lineTo(860, 195)
    ctx.lineTo(1220, 255)
    ctx.lineTo(1560, 185)
    ctx.lineTo(WORLD_W, 250)
    ctx.lineTo(WORLD_W, 380)
    ctx.lineTo(0, 380)
    ctx.closePath()
    ctx.fill()

    // Savanna ground gradient (high ground -> lush meadow -> valley)
    const ground = ctx.createLinearGradient(0, 240, 0, WORLD_H)
    if (phase === 'night') {
      ground.addColorStop(0, '#1e3a2b')
      ground.addColorStop(0.5, '#14532d')
      ground.addColorStop(1, '#0f291e')
    } else {
      ground.addColorStop(0, '#a3b15b')
      ground.addColorStop(0.3, '#84a948')
      ground.addColorStop(0.65, '#65943c')
      ground.addColorStop(1, '#4b782b')
    }
    ctx.fillStyle = ground
    ctx.beginPath()
    ctx.moveTo(0, 275)
    ctx.quadraticCurveTo(480, 225, 960, 265)
    ctx.quadraticCurveTo(1440, 220, WORLD_W, 270)
    ctx.lineTo(WORLD_W, WORLD_H)
    ctx.lineTo(0, WORLD_H)
    ctx.closePath()
    ctx.fill()

    // Watering hole pond at bottom center
    ctx.fillStyle = phase === 'night' ? '#1e3a8a' : '#38bdf8'
    ctx.beginPath()
    ctx.ellipse(960, 995, 235, 76, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(960, 995, 200 + Math.sin(this.worldClock * 2) * 8, 56, 0, 0, Math.PI * 2)
    ctx.stroke()

    // Swaying acacia trees
    const sway = Math.sin(this.worldClock * 1.3) * 5
    for (const [tx, ty, sc] of [
      [120, 280, 1.15],
      [1800, 275, 1.2],
      [165, 620, 0.95],
      [1760, 650, 1.0],
      [620, 310, 0.72],
      [1310, 305, 0.75],
    ]) {
      this.drawAcaciaTree(ctx, tx, ty, sc, sway, phase)
    }
  }

  private drawAcaciaTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    sway: number,
    phase: string
  ): void {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.strokeStyle = '#5c4033'
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, 40)
    ctx.quadraticCurveTo(sway * 0.4, 0, sway, -38)
    ctx.stroke()

    ctx.fillStyle = phase === 'night' ? '#14532d' : '#3f6212'
    ctx.beginPath()
    ctx.ellipse(sway, -48, 58, 20, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = phase === 'night' ? '#166534' : '#4d7c0f'
    ctx.beginPath()
    ctx.ellipse(sway - 12, -55, 42, 15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  private drawLandmarks(ctx: CanvasRenderingContext2D, phase: string): void {
    // 1. Ant Colony Mound (개미굴)
    const anthillImg = this.sprites.get('env:anthill')
    if (anthillImg) {
      this.drawSpriteAnimated(ctx, anthillImg, ANT_COLONY.x, ANT_COLONY.y + 24, 88, 1, 0, 'idle', false, false)
    } else {
      ctx.fillStyle = '#92400e'
      ctx.beginPath()
      ctx.ellipse(ANT_COLONY.x, ANT_COLONY.y, 65, 26, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#451a03'
      ctx.beginPath()
      ctx.ellipse(ANT_COLONY.x, ANT_COLONY.y + 4, 18, 9, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    this.drawSignpost(ctx, ANT_COLONY.x, ANT_COLONY.y - 62, '개인(개미굴)', '#fef08a', '#78350f')

    // 3. Institution Ridge sign (기관)
    this.drawSignpost(ctx, INSTITUTION_RIDGE.x, INSTITUTION_RIDGE.y - 48, '기관 · 연기금', '#dbeafe', '#1e3a8a')

    // 4. Trade Stop Sanctuary (거래정지 보호구역)
    ctx.save()
    ctx.translate(TRADE_STOP_ZONE.x, TRADE_STOP_ZONE.y)
    ctx.strokeStyle = '#f59e0b'
    ctx.lineWidth = 4
    ctx.setLineDash([12, 8])
    ctx.beginPath()
    ctx.roundRect(-95, -55, 190, 90, 14)
    ctx.stroke()
    ctx.setLineDash([])
    this.drawSignpost(ctx, 0, 26, '⛔ 거래정지 보호구역', '#fef3c7', '#92400e')
    ctx.restore()

    // 5. Delisting Record Zone (상폐 기록 구역)
    ctx.save()
    ctx.translate(DELIST_ZONE.x, DELIST_ZONE.y)
    this.drawSignpost(ctx, 0, 20, '📜 상폐 기록 구역', '#e2e8f0', '#334155')
    ctx.restore()

    // 6. Safari Camp Tent (bottom right) & Safari Jeep (bottom left)
    const tentImg = this.sprites.get('env:safari_tent')
    if (tentImg) {
      this.drawSpriteAnimated(ctx, tentImg, 1775, 1055, 110, 1, 0, 'idle', false, false)
    } else {
      ctx.save()
      ctx.translate(1775, 1020)
      ctx.fillStyle = '#e7d3b0'
      ctx.beginPath()
      ctx.moveTo(-55, 25)
      ctx.lineTo(0, -35)
      ctx.lineTo(55, 25)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#78350f'
      ctx.beginPath()
      ctx.moveTo(-14, 25)
      ctx.lineTo(0, -5)
      ctx.lineTo(14, 25)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    if (phase === 'night') {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)'
      ctx.beginPath()
      ctx.arc(1735, 1042, 26, 0, Math.PI * 2)
      ctx.fill()
    }

    const jeepImg = this.sprites.get('env:safari_jeep')
    if (jeepImg) {
      this.drawSpriteAnimated(ctx, jeepImg, 215, 1040, 96, 1, 0, 'idle', false, false)
    }
  }

  private drawSignpost(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    bg: string,
    fg: string
  ): void {
    ctx.save()
    ctx.font = 'bold 13px "Noto Sans KR", sans-serif'
    const w = ctx.measureText(text).width + 20
    ctx.fillStyle = '#5c4033'
    ctx.fillRect(x - 3, y, 6, 22)
    ctx.fillStyle = bg
    ctx.strokeStyle = fg
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - 18, w, 26, 6)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y - 5)
    ctx.restore()
  }

  private drawAnimalLabel(ctx: CanvasRenderingContext2D, a: AnimalAgent): void {
    const rate = a.stock.changeRate
    // 한국 증시 색상 기준: 상승 = 빨간색, 하락 = 파란색, 보합 = 회색
    const badgeColor = a.stock.tradeStop
      ? '#475569'
      : rate > 0.05
        ? '#e11d48'
        : rate < -0.05
          ? '#2563eb'
          : '#475569'

    const isWatch = this.watchlist.has(a.stock.code)
    const rateStr = a.stock.tradeStop ? '정지' : `${rate > 0 ? '+' : ''}${rate.toFixed(2)}%`
    const label = `${isWatch ? '★ ' : ''}${a.stock.name} ${rateStr}`

    ctx.save()
    ctx.font = '700 13px "Noto Sans KR", sans-serif'
    const padX = 10
    const w = ctx.measureText(label).width + padX * 2
    const h = 24
    const lx = a.x - w / 2
    const ly = a.y + 24 * a.scale

    ctx.fillStyle = badgeColor
    ctx.beginPath()
    ctx.roundRect(lx, ly, w, h, 12)
    ctx.fill()
    ctx.strokeStyle = a.stock.code === this.selectedCode ? '#fde047' : 'rgba(255,255,255,0.85)'
    ctx.lineWidth = a.stock.code === this.selectedCode ? 2.5 : 1.4
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(label, a.x, ly + h / 2 + 0.5)
    ctx.restore()
  }

  private drawSantaEnvironment(ctx: CanvasRenderingContext2D, phase: Exclude<TimePhaseOverride, 'auto'>): void {
    const bgKey =
      phase === 'night'
        ? 'santa:bg:night'
        : phase === 'afterhours'
          ? 'santa:bg:sunset'
          : 'santa:bg:day'
    const bgImg = this.sprites.get(bgKey) ?? this.sprites.get('santa:bg:day') ?? this.sprites.get('bg:day')
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, WORLD_W, WORLD_H)
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H)
      grad.addColorStop(0, phase === 'night' ? '#0f172a' : '#dbeafe')
      grad.addColorStop(0.5, phase === 'night' ? '#1e293b' : '#f1f5f9')
      grad.addColorStop(1, phase === 'night' ? '#1e293b' : '#e2e8f0')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, WORLD_W, WORLD_H)
    }

    // Subtle day/night lighting tint & twinkling night stars
    if (phase === 'night') {
      ctx.save()
      for (let i = 0; i < 24; i++) {
        const sx = (i * 193 + 71) % WORLD_W
        const sy = 25 + ((i * 67) % 165)
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(this.worldClock * 1.8 + i))
        ctx.fillStyle = `rgba(254, 249, 195, ${twinkle.toFixed(2)})`
        ctx.beginPath()
        ctx.arc(sx, sy, i % 3 === 0 ? 2.4 : 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    } else {
      const sunGrad = ctx.createRadialGradient(960, 120, 20, 960, 160, 760)
      sunGrad.addColorStop(0, phase === 'afterhours' ? 'rgba(251, 146, 60, 0.22)' : 'rgba(254, 249, 195, 0.22)')
      sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)')
      ctx.fillStyle = sunGrad
      ctx.fillRect(0, 0, WORLD_W, WORLD_H)
    }

    // Frozen pond ice shimmer
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.lineWidth = 1.6
    for (const [px, py, rx, ry] of [
      [380, 920, 56, 16],
      [1460, 930, 62, 18],
    ]) {
      const pulse = (Math.sin(this.worldClock * 1.6 + px) + 1) * 0.5
      ctx.globalAlpha = 0.22 + pulse * 0.32
      ctx.beginPath()
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()

    // Santa's sleigh gliding across the sky
    const sleighX = ((this.worldClock * 68) % (WORLD_W + 320)) - 160
    const sleighY = 128 + Math.sin(this.worldClock * 1.4) * 18
    const sleighImg = this.sprites.get('santa:env:santa_sleigh')
    if (sleighImg) {
      ctx.save()
      for (let t = 1; t <= 4; t++) {
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.45 - t * 0.09).toFixed(2)})`
        ctx.beginPath()
        ctx.arc(sleighX - t * 24, sleighY + Math.sin(this.worldClock * 4 + t) * 4, 3.5 - t * 0.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.drawImage(sleighImg, sleighX - 68, sleighY - 46, 136, 92)
      ctx.restore()
    }
  }

  private drawSantaLandmarks(ctx: CanvasRenderingContext2D, phase: string): void {
    const signs = WORLDS.santa.signposts

    // 1. Santa's House (upper left hill) with chimney smoke
    const houseImg = this.sprites.get('santa:env:santa_house')
    if (houseImg) {
      this.drawSpriteAnimated(ctx, houseImg, 250, 320, 148, 1, 0, 'idle', false, false)
    }
    this.drawChimneySmoke(ctx, 290, 212)

    // 2. Gift Factory (upper right hill) with chimney smoke
    const factoryImg = this.sprites.get('santa:env:gift_factory')
    if (factoryImg) {
      this.drawSpriteAnimated(ctx, factoryImg, 1655, 330, 154, 1, 0, 'idle', false, false)
    }
    this.drawChimneySmoke(ctx, 1690, 218)

    // 3. Cozy Cottage (bottom right)
    const cottageImg = this.sprites.get('santa:env:cozy_cottage')
    if (cottageImg) {
      this.drawSpriteAnimated(ctx, cottageImg, 1765, 1020, 132, 1, 0, 'idle', false, false)
    }
    this.drawChimneySmoke(ctx, 1795, 925)
    if (phase === 'night') {
      ctx.save()
      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)'
      for (const [gx, gy, gr] of [
        [250, 285, 42],
        [1655, 295, 44],
        [1765, 985, 36],
      ]) {
        ctx.beginPath()
        ctx.arc(gx, gy, gr, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // 4. Christmas Trees with twinkling fairy lights
    const treeImg = this.sprites.get('santa:env:christmas_tree')
    for (const [tx, ty, size] of [
      [960, 520, 128],
      [525, 395, 96],
    ] as const) {
      if (treeImg) {
        this.drawSpriteAnimated(ctx, treeImg, tx, ty, size, 1, 0, 'idle', false, false)
      }
      ctx.save()
      const colors = ['#fde047', '#f87171', '#38bdf8', '#4ade80']
      for (let i = 0; i < 6; i++) {
        const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(this.worldClock * 3.2 + i * 1.1 + tx))
        ctx.globalAlpha = phase === 'night' ? twinkle : twinkle * 0.75
        ctx.fillStyle = colors[i % colors.length]
        const ox = ((i % 3) - 1) * (size * 0.16)
        const oy = -size * (0.28 + Math.floor(i / 3) * 0.22)
        ctx.beginPath()
        ctx.arc(tx + ox, ty + oy, 3.6, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // 5. Snowman
    const snowmanImg = this.sprites.get('santa:env:snowman')
    if (snowmanImg) {
      this.drawSpriteAnimated(ctx, snowmanImg, 640, 815, 76, 1, 0, 'idle', false, false)
    }

    // 6. Themed Signposts (preserving exact market zone coordinates)
    const giftImg = this.sprites.get('santa:prop:gift_box')
    if (giftImg) {
      this.drawSpriteAnimated(ctx, giftImg, ANT_COLONY.x, ANT_COLONY.y + 18, 56, 1, 0, 'idle', false, false)
    }
    this.drawSignpost(ctx, ANT_COLONY.x, ANT_COLONY.y - 54, signs.ants, '#fef2f2', '#991b1b')
    this.drawSignpost(ctx, INSTITUTION_RIDGE.x, INSTITUTION_RIDGE.y - 48, signs.institution, '#eff6ff', '#1e3a8a')

    ctx.save()
    ctx.translate(TRADE_STOP_ZONE.x, TRADE_STOP_ZONE.y)
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 3.5
    ctx.setLineDash([12, 8])
    ctx.beginPath()
    ctx.roundRect(-95, -55, 190, 90, 14)
    ctx.stroke()
    ctx.setLineDash([])
    this.drawSignpost(ctx, 0, 26, signs.tradeStop, '#fef3c7', '#92400e')
    ctx.restore()

    ctx.save()
    ctx.translate(DELIST_ZONE.x, DELIST_ZONE.y)
    this.drawSignpost(ctx, 0, 20, signs.delist, '#e2e8f0', '#334155')
    ctx.restore()

    // 7. Santa Manager Character (산타 관리인) with gentle idle animation & speech bubble
    const santaImg = this.sprites.get('santa:char:santa_manager')
    const santaX = 1060
    const santaY = 565
    if (santaImg) {
      this.drawSpriteAnimated(ctx, santaImg, santaX, santaY, 92, 1, this.worldClock * 2.2, 'idle', false, false)
    } else {
      ctx.save()
      ctx.fillStyle = '#dc2626'
      ctx.beginPath()
      ctx.arc(santaX, santaY - 26, 22, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    this.drawSignpost(ctx, santaX, santaY + 18, '🎅 산타 관리인', '#fee2e2', '#991b1b')
    if (this.santaBubbleVisible && this.santaBubbleText) {
      this.drawSantaBubble(ctx, santaX, santaY - 96, this.santaBubbleText)
    }
  }

  private drawChimneySmoke(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save()
    for (let i = 0; i < 4; i++) {
      const t = (this.worldClock * 0.42 + i * 0.25) % 1
      const sx = x + Math.sin(this.worldClock * 1.5 + i) * 10 + t * 14
      const sy = y - t * 52
      ctx.globalAlpha = (1 - t) * 0.42
      ctx.fillStyle = '#f8fafc'
      ctx.beginPath()
      ctx.arc(sx, sy, 6 + t * 10, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private drawSantaBubble(ctx: CanvasRenderingContext2D, x: number, y: number, text: string): void {
    ctx.save()
    ctx.font = '700 13px "Noto Sans KR", sans-serif'
    const maxW = 290
    const textW = Math.min(maxW, ctx.measureText(text).width)
    const padX = 14
    const w = textW + padX * 2
    const h = 34
    const bx = Math.max(20, Math.min(WORLD_W - w - 20, x - w / 2))
    const by = Math.max(20, y - h)

    ctx.fillStyle = 'rgba(255, 251, 235, 0.96)'
    ctx.strokeStyle = '#dc2626'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(bx, by, w, h, 12)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#7f1d1d'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5, maxW)
    ctx.restore()
  }

  private drawSantaAnimalAccessory(ctx: CanvasRenderingContext2D, a: AnimalAgent): void {
    const acc = getSantaAccessoryForStock(a.stock.code, a.profile.species)
    const bob = Math.abs(Math.sin(a.phase)) * 2.5
    const s = a.scale
    if (acc === 'santa_hat') {
      const img = this.sprites.get('santa:prop:santa_hat')
      if (img) {
        ctx.drawImage(img, a.x - 14 * s, a.y - 52 * s - bob, 28 * s, 26 * s)
      }
    } else if (acc === 'red_scarf') {
      const img = this.sprites.get('santa:prop:red_scarf')
      if (img) {
        ctx.drawImage(img, a.x - 15 * s, a.y - 16 * s - bob * 0.5, 30 * s, 18 * s)
      }
    } else if (acc === 'rudolph') {
      const img = this.sprites.get('santa:prop:rudolph_antlers')
      if (img) {
        ctx.drawImage(img, a.x - 16 * s, a.y - 54 * s - bob, 32 * s, 24 * s)
      }
    }
  }

  private drawSantaWeatherForeground(ctx: CanvasRenderingContext2D, phase: Exclude<TimePhaseOverride, 'auto'>): void {
    // Mobile-optimized snow count based on density
    const count = Math.round(65 * this.density)
    ctx.save()
    ctx.fillStyle = phase === 'night' ? 'rgba(241, 245, 249, 0.85)' : 'rgba(255, 255, 255, 0.88)'
    for (let i = 0; i < count; i++) {
      const speedY = 38 + (i % 5) * 14
      const sx = ((i * 197 + Math.sin(this.worldClock * 0.9 + i) * 34 + this.worldClock * 16) % (WORLD_W + 60)) - 30
      const sy = ((i * 113 + this.worldClock * speedY) % (WORLD_H + 40)) - 20
      const r = 1.8 + (i % 3) * 1.1
      ctx.beginPath()
      ctx.arc(sx < 0 ? sx + WORLD_W : sx, sy, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this.handleResize)
  }
}
