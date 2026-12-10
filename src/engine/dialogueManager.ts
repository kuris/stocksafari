import dialoguesRaw from '../data/dialogues.json'
import type { AnimalSpecies, MarketSnapshot, TimePhaseOverride } from '../types/market'
import type { AnimalAgent } from './safariEngine'

export type DialogueFrequency = 'off' | 'low' | 'normal' | 'high'

export interface SpeechBubble {
  id: number
  code: string
  text: string
  isEdu: boolean
  elapsed: number
  duration: number
}

interface QueuedTurn {
  code: string
  text: string
  delay: number
  isEdu: boolean
}

const MAX_BUBBLES = 3
const RECENT_LIMIT = 35

const data = dialoguesRaw as {
  characters: Record<string, { name: string; categories: Record<string, string[]> }>
  banters: Array<{ id: string; species: string[]; turns: string[][] }>
  reactions: string[]
}

export class DialogueManager {
  private frequency: DialogueFrequency = 'normal'
  private bubbles: SpeechBubble[] = []
  private queue: QueuedTurn[] = []
  private recentTexts: string[] = []
  private nextId = 1
  private cooldown = 1.6
  private banterCooldown = 14

  setFrequency(freq: DialogueFrequency): void {
    this.frequency = freq
    if (freq === 'off') {
      this.bubbles = []
      this.queue = []
    }
  }

  getBubbles(): SpeechBubble[] {
    return this.bubbles
  }

  update(
    dt: number,
    animals: AnimalAgent[],
    snapshot: MarketSnapshot | null,
    phase: Exclude<TimePhaseOverride, 'auto'>
  ): void {
    if (this.frequency === 'off' || animals.length === 0) return

    // Update active bubbles & expire finished ones
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      this.bubbles[i].elapsed += dt
      if (this.bubbles[i].elapsed >= this.bubbles[i].duration) {
        this.bubbles.splice(i, 1)
      }
    }

    // Process queued banter/reaction turns
    for (let i = this.queue.length - 1; i >= 0; i--) {
      this.queue[i].delay -= dt
      if (this.queue[i].delay <= 0) {
        const turn = this.queue.splice(i, 1)[0]
        this.spawnBubble(turn.code, turn.text, turn.isEdu)
      }
    }

    // Trigger multi-turn banter occasionally
    this.banterCooldown -= dt
    if (this.banterCooldown <= 0 && this.queue.length === 0 && this.bubbles.length <= 1) {
      this.banterCooldown = this.frequency === 'high' ? 14 : this.frequency === 'low' ? 32 : 22
      if (this.tryStartBanter(animals)) {
        return
      }
    }

    // Trigger solo situational dialogue
    this.cooldown -= dt
    if (this.cooldown <= 0 && this.bubbles.length < MAX_BUBBLES && this.queue.length === 0) {
      this.cooldown = this.frequency === 'high' ? 2.4 : this.frequency === 'low' ? 6.8 : 4.2
      this.trySpawnSolo(animals, snapshot, phase)
    }
  }

  private spawnBubble(code: string, text: string, isEdu: boolean): void {
    // Replace existing bubble on same animal so they don't stack
    this.bubbles = this.bubbles.filter((b) => b.code !== code)
    if (this.bubbles.length >= MAX_BUBBLES) {
      this.bubbles.shift()
    }
    this.bubbles.push({
      id: this.nextId++,
      code,
      text,
      isEdu,
      elapsed: 0,
      duration: 4.8,
    })
    this.recentTexts.push(text)
    if (this.recentTexts.length > RECENT_LIMIT) {
      this.recentTexts.shift()
    }
  }

  private tryStartBanter(animals: AnimalAgent[]): boolean {
    const bySpecies = new Map<AnimalSpecies, AnimalAgent>()
    for (const a of animals) {
      if (!bySpecies.has(a.profile.species)) {
        bySpecies.set(a.profile.species, a)
      }
    }
    const shuffled = [...data.banters].sort(() => Math.random() - 0.5)
    for (const b of shuffled) {
      const a1 = bySpecies.get(b.species[0] as AnimalSpecies)
      const a2 = bySpecies.get(b.species[1] as AnimalSpecies)
      if (!a1 || !a2) continue
      const firstKey = `${b.id}:${b.turns[0][1]}`
      if (this.recentTexts.includes(firstKey)) continue

      b.turns.forEach(([sp, text], idx) => {
        const speaker = sp === b.species[0] ? a1 : a2
        if (idx === 0) {
          this.spawnBubble(speaker.stock.code, text, false)
        } else {
          this.queue.push({
            code: speaker.stock.code,
            text,
            delay: idx * 3.1,
            isEdu: false,
          })
        }
      })
      return true
    }
    return false
  }

  private trySpawnSolo(
    animals: AnimalAgent[],
    snapshot: MarketSnapshot | null,
    phase: Exclude<TimePhaseOverride, 'auto'>
  ): void {
    const busy = new Set(this.bubbles.map((b) => b.code))
    const candidates = animals.filter((a) => !busy.has(a.stock.code))
    if (candidates.length === 0) return

    const speaker = candidates[Math.floor(Math.random() * candidates.length)]
    const { cat, isEdu } = this.pickCategory(speaker, snapshot, phase)
    const charEntry = data.characters[speaker.profile.species] ?? data.characters.generic
    const pool = charEntry.categories[cat] ?? charEntry.categories.idle ?? []
    const fresh = pool.filter((line) => !this.recentTexts.includes(line))
    const source = fresh.length > 0 ? fresh : pool
    if (source.length === 0) return

    const text = source[Math.floor(Math.random() * source.length)]
    this.spawnBubble(speaker.stock.code, text, isEdu)

    // Proximity reaction from a nearby animal (35% chance)
    if (Math.random() < 0.35 && candidates.length > 1) {
      const nearby = candidates.find(
        (other) =>
          other.stock.code !== speaker.stock.code &&
          Math.hypot(other.x - speaker.x, other.y - speaker.y) < 250
      )
      if (nearby) {
        const reactText = data.reactions[Math.floor(Math.random() * data.reactions.length)]
        this.queue.push({
          code: nearby.stock.code,
          text: reactText,
          delay: 1.9,
          isEdu: false,
        })
      }
    }
  }

  private pickCategory(
    a: AnimalAgent,
    snapshot: MarketSnapshot | null,
    phase: Exclude<TimePhaseOverride, 'auto'>
  ): { cat: string; isEdu: boolean } {
    if (Math.random() < 0.14) return { cat: 'edu', isEdu: true }
    if (phase === 'premarket') return { cat: 'premarket', isEdu: false }
    if (phase === 'afterhours') return { cat: 'afterhours', isEdu: false }
    if (phase === 'holiday') return { cat: 'holiday', isEdu: false }
    if (a.stock.tradingValueEok >= 2200 && Math.random() < 0.4) return { cat: 'volumeSurge', isEdu: false }
    if (a.stock.changeRate >= 1.5) return { cat: Math.random() < 0.35 ? 'signature' : 'bull', isEdu: false }
    if (a.stock.changeRate <= -1.5) return { cat: Math.random() < 0.35 ? 'signature' : 'bear', isEdu: false }
    if (Math.abs(a.stock.changeRate) < 0.35) return { cat: 'flat', isEdu: false }

    const flow = snapshot?.investorFlow
    if (flow && (flow.personalEok > 400 || flow.foreignEok > 400)) return { cat: 'netBuy', isEdu: false }
    if (flow && flow.personalEok < -400 && flow.foreignEok < -400) return { cat: 'netSell', isEdu: false }
    return { cat: Math.random() < 0.45 ? 'signature' : 'idle', isEdu: false }
  }
}
