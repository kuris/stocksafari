import type { ActiveWorldId } from '../worlds/worldRegistry'

export type AudioChannel = 'music' | 'sfx'

export interface AudioSettings {
  muted: boolean
  musicVolume: number // 0..100
  sfxVolume: number // 0..100
}

export type BgmMood = 'day' | 'night' | 'bull' | 'rain' | 'cloudy'
export type SfxName =
  | 'click'
  | 'ant_march'
  | 'lion'
  | 'eagle'
  | 'elephant'
  | 'drone'
  | 'market_open'
  | 'market_close'
  | 'world_switch'
  | 'gift_deliver'
  | 'santa_appear'
  | 'sleigh_bells'
  | 'bubble_pop'
  | 'whale_call'

export class SafariAudioManager {
  private settings: AudioSettings
  private unlocked = false
  private worldId: ActiveWorldId = 'safari'
  private bgmTrack: BgmMood = 'day'
  private ambienceKind: 'nature' | 'rain' | 'wind' | 'night' = 'nature'
  private bgm?: HTMLAudioElement
  private ambience?: HTMLAudioElement
  private effects = new Set<HTMLAudioElement>()
  private lastEffectAt = new Map<string, number>()

  constructor(settings: AudioSettings) {
    this.settings = settings
  }

  unlock(): void {
    if (this.unlocked) return
    this.unlocked = true
    this.startLoops()
  }

  setWorld(worldId: ActiveWorldId): void {
    if (this.worldId === worldId) return
    this.worldId = worldId
    if (this.bgm) {
      this.bgm.pause()
      this.bgm.src = ''
      this.bgm = undefined
    }
    if (this.ambience) {
      this.ambience.pause()
      this.ambience.src = ''
      this.ambience = undefined
    }
    if (this.unlocked) {
      this.startLoops()
    }
  }

  setTimeTrack(track: BgmMood): void {
    if (this.bgmTrack === track) return
    this.bgmTrack = track
    if (!this.unlocked || !this.bgm) return
    this.bgm.pause()
    this.bgm = undefined
    this.startLoops()
  }

  setAmbienceKind(kind: 'nature' | 'rain' | 'wind' | 'night'): void {
    if (this.ambienceKind === kind) return
    this.ambienceKind = kind
    if (!this.unlocked || !this.ambience) return
    this.ambience.pause()
    this.ambience = undefined
    this.startLoops()
  }

  configure(settings: AudioSettings): void {
    this.settings = settings
    if (this.bgm) {
      this.bgm.volume = Math.max(0, Math.min(1, (settings.musicVolume / 100) * 0.45))
      this.bgm.muted = settings.muted
    }
    if (this.ambience) {
      this.ambience.volume = Math.max(0, Math.min(1, (settings.sfxVolume / 100) * 0.38))
      this.ambience.muted = settings.muted
    }
    for (const fx of this.effects) {
      fx.volume = Math.max(0, Math.min(1, (settings.sfxVolume / 100) * 0.7))
      fx.muted = settings.muted
    }
  }

  private startLoops(): void {
    if (!this.bgm) {
      let bgmUrl: string
      if (this.worldId === 'santa') {
        bgmUrl =
          this.bgmTrack === 'night'
            ? '/assets/worlds/santa/music/santa_night.ogg'
            : '/assets/worlds/santa/music/santa_day.ogg'
      } else if (this.worldId === 'aquarium') {
        bgmUrl =
          this.bgmTrack === 'night'
            ? '/assets/worlds/aquarium/music/aquarium_night.ogg'
            : '/assets/worlds/aquarium/music/aquarium_day.ogg'
      } else {
        const bgmMap: Record<BgmMood, string> = {
          day: '/assets/music/safari_day.ogg',
          night: '/assets/music/safari_night.ogg',
          bull: '/assets/music/safari_bull.ogg',
          rain: '/assets/music/safari_rain.ogg',
          cloudy: '/assets/music/safari_cloudy.ogg',
        }
        bgmUrl = bgmMap[this.bgmTrack] ?? '/assets/music/safari_day.ogg'
      }
      const a = new Audio(bgmUrl)
      a.loop = true
      a.volume = Math.max(0, Math.min(1, (this.settings.musicVolume / 100) * 0.45))
      a.muted = this.settings.muted
      void a.play().catch(() => {})
      this.bgm = a
    }
    if (!this.ambience) {
      const ambFile =
        this.worldId === 'santa'
          ? '/assets/worlds/santa/sfx/winter_wind.ogg'
          : this.worldId === 'aquarium'
            ? '/assets/worlds/aquarium/sfx/underwater_ambience.ogg'
            : this.ambienceKind === 'rain'
            ? '/assets/sfx/rain_ambience.ogg'
            : this.ambienceKind === 'wind'
              ? '/assets/sfx/wind.ogg'
              : this.ambienceKind === 'night'
                ? '/assets/sfx/night_ambience.ogg'
                : '/assets/sfx/nature_ambience.ogg'
      const b = new Audio(ambFile)
      b.loop = true
      b.volume = Math.max(0, Math.min(1, (this.settings.sfxVolume / 100) * 0.38))
      b.muted = this.settings.muted
      void b.play().catch(() => {})
      this.ambience = b
    }
  }

  playEffect(name: SfxName): void {
    if (!this.unlocked || this.settings.muted || this.settings.sfxVolume <= 0) return
    const now = performance.now()
    const minGap = name === 'ant_march' ? 400 : name === 'click' ? 80 : 300
    if (now - (this.lastEffectAt.get(name) ?? -Infinity) < minGap) return
    this.lastEffectAt.set(name, now)

    const isSantaSfx =
      name === 'world_switch' || name === 'gift_deliver' || name === 'santa_appear' || name === 'sleigh_bells'
    const isAquariumSfx = name === 'bubble_pop' || name === 'whale_call'
    const sfxUrl = isSantaSfx
      ? `/assets/worlds/santa/sfx/${name}.ogg`
      : isAquariumSfx
        ? `/assets/worlds/aquarium/sfx/${name}.ogg`
        : `/assets/sfx/${name}.ogg`
    const audio = new Audio(sfxUrl)
    audio.volume = Math.max(0, Math.min(1, (this.settings.sfxVolume / 100) * 0.7))
    audio.muted = this.settings.muted
    this.effects.add(audio)
    audio.addEventListener('ended', () => this.effects.delete(audio), { once: true })
    void audio.play().catch(() => {
      this.effects.delete(audio)
    })
  }

  dispose(): void {
    this.bgm?.pause()
    this.ambience?.pause()
    for (const fx of this.effects) fx.pause()
    this.effects.clear()
  }
}
