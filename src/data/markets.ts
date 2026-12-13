import type { MarketType } from '../types/market'

export interface MarketOption {
  id: MarketType
  name: string
  koreanName: string
  countryCode: string
  countryName: string
  flag: string
  defaultIndexValue: number
}

export interface MarketCountryGroup {
  countryCode: string
  countryName: string
  flag: string
  markets: MarketOption[]
}

export const MARKET_STORAGE_KEY = 'stocksafari_market_v1'
export const DEFAULT_MARKET: MarketType = 'KOSPI'

/**
 * 국가별 증시 설정 데이터.
 * 향후 일본, 중국, 홍콩, 유럽 등 글로벌 증시를 추가할 때
 * 이 배열에만 항목을 추가하면 UI 구조 수정 없이 자동으로 반영됩니다.
 */
export const MARKET_GROUPS: MarketCountryGroup[] = [
  {
    countryCode: 'KR',
    countryName: '대한민국',
    flag: '🇰🇷',
    markets: [
      {
        id: 'KOSPI',
        name: 'KOSPI',
        koreanName: '코스피',
        countryCode: 'KR',
        countryName: '대한민국',
        flag: '🇰🇷',
        defaultIndexValue: 5260,
      },
      {
        id: 'KOSDAQ',
        name: 'KOSDAQ',
        koreanName: '코스닥',
        countryCode: 'KR',
        countryName: '대한민국',
        flag: '🇰🇷',
        defaultIndexValue: 725,
      },
    ],
  },
  {
    countryCode: 'US',
    countryName: '미국',
    flag: '🇺🇸',
    markets: [
      {
        id: 'NASDAQ',
        name: 'NASDAQ',
        koreanName: '나스닥',
        countryCode: 'US',
        countryName: '미국',
        flag: '🇺🇸',
        defaultIndexValue: 19850,
      },
      {
        id: 'NYSE',
        name: 'NYSE',
        koreanName: '뉴욕증권거래소',
        countryCode: 'US',
        countryName: '미국',
        flag: '🇺🇸',
        defaultIndexValue: 20120,
      },
    ],
  },
]

export const ALL_MARKETS: MarketOption[] = MARKET_GROUPS.flatMap((group) => group.markets)

const MARKET_MAP = new Map<MarketType, MarketOption>(ALL_MARKETS.map((m) => [m.id, m]))

export function isMarketType(value: unknown): value is MarketType {
  return typeof value === 'string' && MARKET_MAP.has(value as MarketType)
}

export function parseMarketType(value: unknown, fallback: MarketType = DEFAULT_MARKET): MarketType {
  if (typeof value !== 'string') return fallback
  const upper = value.trim().toUpperCase()
  return isMarketType(upper) ? upper : fallback
}

export function getMarketOption(market: MarketType): MarketOption {
  return MARKET_MAP.get(market) ?? ALL_MARKETS[0]
}

export function loadSavedMarket(): MarketType {
  try {
    const raw = localStorage.getItem(MARKET_STORAGE_KEY)
    return parseMarketType(raw, DEFAULT_MARKET)
  } catch {
    return DEFAULT_MARKET
  }
}

export function saveSelectedMarket(market: MarketType): void {
  try {
    localStorage.setItem(MARKET_STORAGE_KEY, market)
  } catch {
    // ignore storage quota errors
  }
}
