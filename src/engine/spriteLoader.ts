import type { AnimalSpecies } from '../types/market'
import type { ActiveWorldId } from '../worlds/worldRegistry'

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
  private loadedWorlds = new Set<ActiveWorldId>()

  preloadAll(): void {
    this.loadedWorlds.add('safari')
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

  preloadWorld(worldId: ActiveWorldId): void {
    if (this.loadedWorlds.has(worldId)) return
    this.loadedWorlds.add(worldId)

    if (worldId === 'santa') {
      const santaUrls: Array<[string, string]> = [
        ['santa:bg:day', '/assets/worlds/santa/backgrounds/santa_day.webp'],
        ['santa:bg:sunset', '/assets/worlds/santa/backgrounds/santa_sunset.webp'],
        ['santa:bg:night', '/assets/worlds/santa/backgrounds/santa_night.webp'],
        ['santa:env:santa_house', '/assets/worlds/santa/environments/santa_house.webp'],
        ['santa:env:gift_factory', '/assets/worlds/santa/environments/gift_factory.webp'],
        ['santa:env:cozy_cottage', '/assets/worlds/santa/environments/cozy_cottage.webp'],
        ['santa:env:christmas_tree', '/assets/worlds/santa/environments/christmas_tree.webp'],
        ['santa:env:snowman', '/assets/worlds/santa/environments/snowman.webp'],
        ['santa:env:santa_sleigh', '/assets/worlds/santa/environments/santa_sleigh.webp'],
        ['santa:char:santa_manager', '/assets/worlds/santa/characters/santa_manager.webp'],
        ['santa:prop:gift_box', '/assets/worlds/santa/props/gift_box.webp'],
        ['santa:prop:santa_hat', '/assets/worlds/santa/props/santa_hat.webp'],
        ['santa:prop:red_scarf', '/assets/worlds/santa/props/red_scarf.webp'],
        ['santa:prop:rudolph_antlers', '/assets/worlds/santa/props/rudolph_antlers.webp'],
      ]
      for (const [key, url] of santaUrls) {
        this.load(key, url)
      }
    } else if (worldId === 'aquarium') {
      const aquariumUrls: Array<[string, string]> = [
        ['aquarium:bg:day', '/assets/worlds/aquarium/backgrounds/aquarium_day.jpg'],
        ['aquarium:bg:night', '/assets/worlds/aquarium/backgrounds/aquarium_night.jpg'],
        ['aquarium:env:manta_ray', '/assets/worlds/aquarium/environments/manta_ray.png'],
        ['aquarium:env:sea_turtle', '/assets/worlds/aquarium/environments/sea_turtle.png'],
        ['aquarium:env:jellyfish', '/assets/worlds/aquarium/environments/jellyfish.png'],
        ['aquarium:env:tropical_fish', '/assets/worlds/aquarium/environments/tropical_fish.png'],
        ['aquarium:env:coral_reef', '/assets/worlds/aquarium/environments/coral_reef.png'],
        ['aquarium:prop:diving_goggles', '/assets/worlds/aquarium/props/diving_goggles.png'],
      ]
      for (const [key, url] of aquariumUrls) {
        this.load(key, url)
      }
      for (const [, file] of Object.entries(SPECIES_TO_FILE)) {
        if (file) {
          this.load(`aquarium:animal:${file}`, `/assets/worlds/aquarium/animals/${file}.png`)
        }
      }
      for (const inv of ['ant', 'eagle', 'elephant', 'mammoth', 'robot', 'bull', 'bear']) {
        this.load(`aquarium:inv:${inv}`, `/assets/worlds/aquarium/investors/${inv}.png`)
      }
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

  getAnimalSprite(species: AnimalSpecies, worldId?: ActiveWorldId): HTMLImageElement | null {
    const file = SPECIES_TO_FILE[species]
    if (!file) return null
    if (worldId === 'aquarium') {
      return this.get(`aquarium:animal:${file}`) ?? this.get(`animal:${file}`)
    }
    return this.get(`animal:${file}`)
  }

  getInvestorSprite(name: string, worldId?: ActiveWorldId): HTMLImageElement | null {
    if (worldId === 'aquarium') {
      return this.get(`aquarium:inv:${name}`) ?? this.get(`inv:${name}`)
    }
    return this.get(`inv:${name}`)
  }
}
