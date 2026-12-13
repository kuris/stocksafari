export type MarketType =
  | 'KOSPI'
  | 'KOSDAQ'
  | 'NASDAQ'
  | 'NYSE'
  | 'NIKKEI'
  | 'TOPIX'
  | 'SSE'
  | 'SZSE'
  | 'HSI'
  | 'STOXX50'
  | 'DAX'

export type DataStatus = 'REALTIME' | 'DELAYED' | 'CLOSE' | 'HOLIDAY' | 'FALLBACK' | 'TEST'

export interface IndexInfo {
  code: MarketType
  name: string
  closePrice: number
  change: number
  changeRate: number
  marketStatus: string
  localTradedAt: string
}

export interface MarketBreadth {
  upper: number
  rise: number
  steady: number
  fall: number
  lower: number
  total: number
}

export interface MarketInvestorFlow {
  bizdate: string
  /** 개인 순매수 (억원) */
  personalEok: number
  /** 외국인 순매수 (억원) */
  foreignEok: number
  /** 기관 순매수 (억원, 연기금 포함) */
  institutionalEok: number
  /** 프로그램 차익 순매수 (억원) */
  programDiffEok: number
  /** 프로그램 비차익 순매수 (억원) */
  programBiDiffEok: number
  /** 프로그램 전체 순매수 (억원, 별도 매매방식) */
  programTotalEok: number
  note: string
}

export interface PerStockInvestorFlow {
  bizdate: string
  individualShares: number
  foreignShares: number
  organShares: number
  foreignHoldRatio?: string
  /** 일별 확정 수급 여부 (장중 실시간 수급이 아님을 명시) */
  isDailySettled: boolean
}

export interface StockItem {
  code: string
  name: string
  market: MarketType
  price: number
  change: number
  changeRate: number
  /** 시가총액 (억원) */
  marketCapEok: number
  /** 누적 거래량 (주) */
  volume: number
  /** 누적 거래대금 (억원) */
  tradingValueEok: number
  tradeStop: boolean
  tradeStopText?: string
  delisting: boolean
  miniChartUrl?: string
  perStockFlow?: PerStockInvestorFlow
}

export interface MarketSnapshot {
  market: MarketType
  isTestData: boolean
  testScenarioName?: string
  dataStatus: DataStatus
  source: string
  timestamp: string
  fetchedAt: string
  cached: boolean
  stale: boolean
  errorMessage?: string
  index: IndexInfo
  breadth: MarketBreadth
  investorFlow: MarketInvestorFlow
  stocks: StockItem[]
}

export interface StockChartPoint {
  date: string
  close: number
  open: number
  high: number
  low: number
  volume: number
}

export interface StockNewsItem {
  title: string
  officeName: string
  datetime: string
  url: string
}

export interface StockDetailResponse {
  code: string
  name: string
  isTestData: boolean
  source: string
  fetchedAt: string
  description: string
  sector?: string
  foreignRate?: string
  per?: string
  pbr?: string
  dividendYield?: string
  dealTrendInfos: PerStockInvestorFlow[]
  chart: StockChartPoint[]
  news: StockNewsItem[]
}

export type AnimalSpecies =
  | 'lion'
  | 'cheetah'
  | 'wolf'
  | 'rhino'
  | 'fox'
  | 'parrot'
  | 'whiteTiger'
  | 'bison'
  | 'crane'
  | 'gazelle'
  | 'zebra'
  | 'giraffe'
  | 'hippo'
  | 'flamingo'
  | 'owl'
  | 'panda'
  | 'bear'
  | 'deer'

export interface AnimalProfile {
  code: string
  name: string
  species: AnimalSpecies
  speciesKo: string
  emoji: string
  primaryColor: string
  accentColor: string
  personality: string
  sector: string
}

export type ObservationTarget =
  | { type: 'overview' }
  | { type: 'stock'; code: string }
  | { type: 'ants' }
  | { type: 'eagles' }
  | { type: 'elephants' }
  | { type: 'drones' }

export type TimePhaseOverride = 'auto' | 'premarket' | 'intraday' | 'afterhours' | 'night' | 'holiday'

export type WeatherOverride = 'auto' | 'clear' | 'cloudy' | 'rain' | 'windy' | 'foggy'
