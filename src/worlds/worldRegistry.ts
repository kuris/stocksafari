import type { AnimalSpecies } from '../types/market'

export type WorldId = 'safari' | 'santa' | 'aquarium' | 'medieval' | 'voyage' | 'apocalypse'

export type ActiveWorldId = 'safari' | 'santa' | 'aquarium'

export type WorldAccessoryType =
  | 'santa_hat'
  | 'red_scarf'
  | 'rudolph'
  | 'gift_box'
  | 'holly'
  | 'diving_goggles'
  | 'bubble_aura'

export interface WorldConfig {
  id: WorldId
  visible: boolean
  name: string
  dropdownName: string
  subtitle: string
  emoji: string
  dropdownEmoji: string
  iconAsset?: string
  accentColor: string
  topBarBg: string
  signposts: {
    ants: string
    institution: string
    tradeStop: string
    delist: string
  }
  support: {
    buttonLabel: string
    modalTitle: string
    modalDesc: string
    completeTitle: string
    completeMessage: string
    voucherAsset?: string
  }
  narratorTag: string
  bgmPrefix: string
}

export const WORLD_STORAGE_KEY = 'stocksafari_world_v1'

export const WORLDS: Record<ActiveWorldId, WorldConfig> = {
  safari: {
    id: 'safari',
    visible: true,
    name: '사파리',
    dropdownName: '기본 사파리',
    subtitle: 'STOCK SAFARI',
    emoji: '🦁',
    dropdownEmoji: '🌳',
    accentColor: '#2563eb',
    topBarBg: 'rgba(15, 28, 22, 0.94)',
    signposts: {
      ants: '개인(개미굴)',
      institution: '기관 · 연기금',
      tradeStop: '⛔ 거래정지 보호구역',
      delist: '📜 상폐 기록 구역',
    },
    support: {
      buttonLabel: '사료 후원',
      modalTitle: '🦁 동물 친구들에게 사료 후원하기',
      modalDesc: '사파리 동물 친구들을 응원하고 쾌적한 관람 환경을 유지할 수 있습니다. (모든 월드는 무료로 개방되며, 후원 권한은 모든 월드에 공통 적용됩니다.)',
      completeTitle: '따뜻한 사료 후원 감사합니다!',
      completeMessage: '사자 대장과 사파리 친구들이 든든하게 사료를 나눠 먹었습니다.',
    },
    narratorTag: '다큐 내레이션',
    bgmPrefix: 'safari',
  },
  santa: {
    id: 'santa',
    visible: true,
    name: '산타마을',
    dropdownName: '크리스마스 산타마을',
    subtitle: 'SANTA VILLAGE',
    emoji: '🎅',
    dropdownEmoji: '🎄',
    iconAsset: '/assets/worlds/santa/ui/santa_theme_icon.webp',
    accentColor: '#dc2626',
    topBarBg: 'rgba(26, 20, 38, 0.94)',
    signposts: {
      ants: '요정 선물 창고',
      institution: '선물 썰매 기지',
      tradeStop: '⛔ 겨울 휴식 보호구역',
      delist: '📜 눈꽃 기록 보관소',
    },
    support: {
      buttonLabel: '선물 보내기',
      modalTitle: '🎁 동물 친구들에게 크리스마스 선물 보내기',
      modalDesc: '산타마을의 동물 친구들에게 따뜻한 크리스마스 선물을 전해보세요. (기존 후원 및 광고 제거 권한은 사파리와 산타마을에 동일하게 적용됩니다.)',
      completeTitle: '호호호! 따뜻한 선물 감사합니다!',
      completeMessage: '산타와 요정들이 동물 친구들에게 반짝이는 크리스마스 선물을 전달했어요!',
      voucherAsset: '/assets/worlds/santa/ui/christmas_gift_voucher.webp',
    },
    narratorTag: '산타 관리인',
    bgmPrefix: 'santa',
  },
  aquarium: {
    id: 'aquarium',
    visible: true,
    name: '아쿠아리움',
    dropdownName: '아쿠아리움',
    subtitle: 'AQUARIUM WORLD',
    emoji: '🐠',
    dropdownEmoji: '🐠',
    accentColor: '#0891b2',
    topBarBg: 'rgba(8, 28, 46, 0.94)',
    signposts: {
      ants: '산호초 개미굴',
      institution: '심해 기관 · 연기금',
      tradeStop: '⛔ 심해 보호구역',
      delist: '📜 침몰 기록 보관소',
    },
    support: {
      buttonLabel: '바다 후원',
      modalTitle: '🐠 아쿠아리움 친구들에게 바다 후원하기',
      modalDesc:
        '아쿠아리움의 동물 친구들이 쾌적한 수중 환경에서 헤엄칠 수 있도록 응원해 주세요. (기존 후원 및 광고 제거 권한은 모든 월드에 공통 적용됩니다.)',
      completeTitle: '반짝이는 진주 후원 감사합니다!',
      completeMessage: '바다 친구들과 동물 친구들에게 반짝이는 진주와 산호 선물이 전달되었어요!',
    },
    narratorTag: '아쿠아리움 큐레이터',
    bgmPrefix: 'aquarium',
  },
}

/**
 * Future worlds can be registered here without modifying core market/movement logic.
 */
export const VISIBLE_WORLD_LIST: WorldConfig[] = [WORLDS.safari, WORLDS.santa, WORLDS.aquarium]

export function loadSavedWorld(): ActiveWorldId {
  try {
    const raw = localStorage.getItem(WORLD_STORAGE_KEY)
    if (raw === 'santa' || raw === 'safari' || raw === 'aquarium') return raw
  } catch {
    // ignore storage errors
  }
  return 'safari'
}

export function saveSelectedWorld(worldId: ActiveWorldId): void {
  try {
    localStorage.setItem(WORLD_STORAGE_KEY, worldId)
  } catch {
    // ignore storage errors
  }
}

/**
 * Maps existing stock codes & animal species to Christmas costume/prop overlays
 * so existing 3D clay sprites are reused without duplicating every species asset.
 */
export function getSantaAccessoryForStock(code: string, species: AnimalSpecies): WorldAccessoryType {
  if (code === '005930' || species === 'lion') return 'santa_hat'
  if (code === '000660' || species === 'cheetah') return 'red_scarf'
  if (code === '005380' || species === 'wolf') return 'rudolph'
  if (species === 'deer' || species === 'gazelle' || species === 'zebra') return 'rudolph'
  if (species === 'fox' || species === 'panda' || species === 'giraffe' || species === 'hippo') return 'red_scarf'
  return 'santa_hat'
}

/**
 * Maps existing stock codes & animal species to subtle underwater accessories
 * so stock characters retain their original identity in Aquarium World.
 */
export function getAquariumAccessoryForStock(code: string, species: AnimalSpecies): WorldAccessoryType {
  if (
    code === '005930' ||
    code === '000660' ||
    species === 'lion' ||
    species === 'cheetah' ||
    species === 'whiteTiger' ||
    species === 'fox' ||
    species === 'panda' ||
    species === 'wolf'
  ) {
    return 'diving_goggles'
  }
  return 'bubble_aura'
}
