import type { AnimalSpecies } from '../types/market'

const SPECIES_TO_FILE: Partial<Record<AnimalSpecies, string>> = {
  lion: 'lion',
  cheetah: 'cheetah',
  wolf: 'wolf',
  rhino: 'rhino',
  fox: 'fox',
  parrot: 'parrot',
  whiteTiger: 'white_tiger',
  bison: 'buffalo',
  crane: 'crane',
  gazelle: 'antelope',
  owl: 'owl',
  deer: 'deer',
  hippo: 'hippo',
  giraffe: 'giraffe',
  zebra: 'zebra',
  flamingo: 'flamingo',
  panda: 'panda',
}

export class SpriteLoader {
  private cache = new Map<string, HTMLImageElement>()
  private failed = new Set<string>()

  preloadAll(): void {
    const urls: Array<[string, string]> = [
      ['bg:day', '/assets/backgrounds/forest_day.webp'],
      ['bg:morning', '/assets/backgrounds/forest_morning.webp'],
      ['bg:sunset', '/assets/backgrounds/forest_sunset.webp'],
      ['bg:night', '/assets/backgrounds/forest_night.webp'],
      ['bg:rain', '/assets/backgrounds/forest_rain.webp'],
      ['bg:cloudy', '/assets/backgrounds/forest_cloudy.webp'],
      ['inv:ant', '/assets/investors/ant.webp'],
      ['inv:eagle', '/assets/investors/eagle.webp'],
      ['inv:elephant', '/assets/investors/elephant.webp'],
      ['inv:mammoth', '/assets/investors/mammoth.webp'],
      ['inv:robot', '/assets/investors/robot.webp'],
      ['inv:bull', '/assets/investors/bull.webp'],
      ['inv:bear', '/assets/investors/bear.webp'],
      ['inv:shark', '/assets/investors/shark.webp'],
      ['env:anthill', '/assets/environments/anthill.webp'],
      ['env:safari_tent', '/assets/environments/safari_tent.webp'],
      ['env:safari_jeep', '/assets/environments/safari_jeep.webp'],
    ]

    for (const [, file] of Object.entries(SPECIES_TO_FILE)) {
      if (file) urls.push([`animal:${file}`, `/assets/animals/${file}.webp`])
    }

    for (const [key, url] of urls) {
      this.load(key, url)
    }
  }

  private load(key: string, url: string): void {
    if (this.cache.has(key) || this.failed.has(key)) return
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (img.naturalWidth > 0) {
        this.cache.set(key, img)
      }
    }
    img.onerror = () => {
      this.failed.add(key)
    }
    img.src = url
  }

  get(key: string): HTMLImageElement | null {
    const img = this.cache.get(key)
    return img && img.complete && img.naturalWidth > 0 ? img : null
  }

  getAnimalSprite(species: AnimalSpecies): HTMLImageElement | null {
    const file = SPECIES_TO_FILE[species]
    if (!file) return null
    return this.get(`animal:${file}`)
  }
}
