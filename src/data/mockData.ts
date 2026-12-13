import type { MarketSnapshot, MarketType, StockItem } from '../types/market'
import { getMarketOption } from './markets'

export type TestScenarioId =
  | 'bull'
  | 'bear'
  | 'antSurge'
  | 'foreignSell'
  | 'organBuy'
  | 'programSurge'
  | 'limitTest'

export const TEST_SCENARIOS: Array<{ id: TestScenarioId; label: string; desc: string }> = [
  { id: 'bull', label: '상승장 테스트', desc: '황소가 달리고 다수 종목이 빨간빛으로 언덕을 오르는 장세' },
  { id: 'bear', label: '하락장 테스트', desc: '곰이 등장하고 다수 종목이 파란빛으로 낮은 지대로 이동하는 장세' },
  { id: 'antSurge', label: '개인 순매수 급증', desc: '개미굴에서 개미 떼가 대거 출동하는 테스트' },
  { id: 'foreignSell', label: '외국인 순매도', desc: '독수리들이 숲을 떠나며 외인 자금이 이탈하는 테스트' },
  { id: 'organBuy', label: '기관 순매수', desc: '코끼리와 매머드 무리가 묵직하게 진입하는 테스트' },
  { id: 'programSurge', label: '프로그램 매매 증가', desc: '스캔 드론이 초원을 빠르게 가로지르는 테스트' },
  { id: 'limitTest', label: '상한가/하한가/정지', desc: '±30% 극단 구간과 거래정지 보호구역 테스트' },
]

const BASE_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: '005930', name: '삼성전자', price: 188700, change: 6300, changeRate: 3.45, marketCapEok: 11031928, volume: 12450000, tradingValueEok: 23490, tradeStop: false, delisting: false },
  { code: '000660', name: 'SK하이닉스', price: 242500, change: 11500, changeRate: 4.98, marketCapEok: 1765400, volume: 4120000, tradingValueEok: 9991, tradeStop: false, delisting: false },
  { code: '373220', name: 'LG에너지솔루션', price: 398000, change: -7500, changeRate: -1.85, marketCapEok: 931320, volume: 320000, tradingValueEok: 1273, tradeStop: false, delisting: false },
  { code: '207940', name: '삼성바이오로직스', price: 1012000, change: 18000, changeRate: 1.81, marketCapEok: 720280, volume: 112000, tradingValueEok: 1133, tradeStop: false, delisting: false },
  { code: '005380', name: '현대차', price: 264000, change: 8500, changeRate: 3.33, marketCapEok: 552800, volume: 980000, tradingValueEok: 2587, tradeStop: false, delisting: false },
  { code: '000270', name: '기아', price: 114200, change: 2400, changeRate: 2.15, marketCapEok: 454100, volume: 1450000, tradingValueEok: 1655, tradeStop: false, delisting: false },
  { code: '068270', name: '셀트리온', price: 194500, change: -2900, changeRate: -1.47, marketCapEok: 422100, volume: 670000, tradingValueEok: 1303, tradeStop: false, delisting: false },
  { code: '105560', name: 'KB금융', price: 98400, change: 1200, changeRate: 1.23, marketCapEok: 388200, volume: 1120000, tradingValueEok: 1102, tradeStop: false, delisting: false },
  { code: '035420', name: 'NAVER', price: 218000, change: 9500, changeRate: 4.56, marketCapEok: 345300, volume: 1520000, tradingValueEok: 3313, tradeStop: false, delisting: false },
  { code: '005490', name: 'POSCO홀딩스', price: 324000, change: -11500, changeRate: -3.43, marketCapEok: 267700, volume: 540000, tradingValueEok: 1749, tradeStop: false, delisting: false },
  { code: '035720', name: '카카오', price: 46850, change: -1650, changeRate: -3.40, marketCapEok: 207500, volume: 3200000, tradingValueEok: 1499, tradeStop: false, delisting: false },
  { code: '055550', name: '신한지주', price: 57200, change: 300, changeRate: 0.53, marketCapEok: 291000, volume: 1180000, tradingValueEok: 675, tradeStop: false, delisting: false },
  { code: '028260', name: '삼성물산', price: 141000, change: 1500, changeRate: 1.08, marketCapEok: 251000, volume: 310000, tradingValueEok: 437, tradeStop: false, delisting: false },
  { code: '012330', name: '현대모비스', price: 256000, change: 0, changeRate: 0.0, marketCapEok: 238000, volume: 220000, tradingValueEok: 563, tradeStop: false, delisting: false },
  { code: '051910', name: 'LG화학', price: 292000, change: -5500, changeRate: -1.85, marketCapEok: 206000, volume: 390000, tradingValueEok: 1138, tradeStop: false, delisting: false },
]

const US_NASDAQ_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: 'AAPL', name: 'Apple', price: 242, change: 4.5, changeRate: 1.89, marketCapEok: 36500000, volume: 48200000, tradingValueEok: 116600, tradeStop: false, delisting: false },
  { code: 'NVDA', name: 'NVIDIA', price: 138, change: 6.2, changeRate: 4.7, marketCapEok: 33800000, volume: 215000000, tradingValueEok: 296700, tradeStop: false, delisting: false },
  { code: 'MSFT', name: 'Microsoft', price: 446, change: 5.1, changeRate: 1.16, marketCapEok: 33100000, volume: 19400000, tradingValueEok: 86500, tradeStop: false, delisting: false },
  { code: 'AMZN', name: 'Amazon', price: 224, change: -2.8, changeRate: -1.23, marketCapEok: 23500000, volume: 34200000, tradingValueEok: 76600, tradeStop: false, delisting: false },
  { code: 'META', name: 'Meta', price: 618, change: 14.3, changeRate: 2.37, marketCapEok: 15600000, volume: 12800000, tradingValueEok: 79100, tradeStop: false, delisting: false },
  { code: 'GOOGL', name: 'Alphabet', price: 192, change: 2.1, changeRate: 1.11, marketCapEok: 23600000, volume: 24500000, tradingValueEok: 47000, tradeStop: false, delisting: false },
  { code: 'TSLA', name: 'Tesla', price: 412, change: -12.4, changeRate: -2.92, marketCapEok: 13200000, volume: 82400000, tradingValueEok: 339400, tradeStop: false, delisting: false },
  { code: 'AVGO', name: 'Broadcom', price: 234, change: 8.7, changeRate: 3.86, marketCapEok: 10900000, volume: 28100000, tradingValueEok: 65700, tradeStop: false, delisting: false },
  { code: 'COST', name: 'Costco', price: 965, change: 7.5, changeRate: 0.78, marketCapEok: 4280000, volume: 1950000, tradingValueEok: 18800, tradeStop: false, delisting: false },
  { code: 'NFLX', name: 'Netflix', price: 924, change: -9.2, changeRate: -0.99, marketCapEok: 3960000, volume: 3420000, tradingValueEok: 31600, tradeStop: false, delisting: false },
]

const US_NYSE_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: 'BRK.B', name: 'Berkshire Hathaway', price: 468, change: 3.8, changeRate: 0.82, marketCapEok: 10100000, volume: 3800000, tradingValueEok: 17700, tradeStop: false, delisting: false },
  { code: 'LLY', name: 'Eli Lilly', price: 812, change: 18.4, changeRate: 2.32, marketCapEok: 7720000, volume: 3120000, tradingValueEok: 25300, tradeStop: false, delisting: false },
  { code: 'JPM', name: 'JPMorgan Chase', price: 246, change: 2.9, changeRate: 1.19, marketCapEok: 6940000, volume: 8450000, tradingValueEok: 20700, tradeStop: false, delisting: false },
  { code: 'WMT', name: 'Walmart', price: 94, change: 1.1, changeRate: 1.18, marketCapEok: 7560000, volume: 15200000, tradingValueEok: 14200, tradeStop: false, delisting: false },
  { code: 'V', name: 'Visa', price: 318, change: -2.4, changeRate: -0.75, marketCapEok: 6320000, volume: 5640000, tradingValueEok: 17900, tradeStop: false, delisting: false },
  { code: 'XOM', name: 'Exxon Mobil', price: 112, change: -1.8, changeRate: -1.58, marketCapEok: 4920000, volume: 14800000, tradingValueEok: 16500, tradeStop: false, delisting: false },
  { code: 'UNH', name: 'UnitedHealth', price: 518, change: -8.5, changeRate: -1.61, marketCapEok: 4780000, volume: 4120000, tradingValueEok: 21300, tradeStop: false, delisting: false },
  { code: 'MA', name: 'Mastercard', price: 528, change: 4.9, changeRate: 0.94, marketCapEok: 4860000, volume: 2650000, tradingValueEok: 13900, tradeStop: false, delisting: false },
  { code: 'JNJ', name: 'Johnson & Johnson', price: 148, change: 0.6, changeRate: 0.41, marketCapEok: 3560000, volume: 6820000, tradingValueEok: 10100, tradeStop: false, delisting: false },
  { code: 'KO', name: 'Coca-Cola', price: 63, change: 0.3, changeRate: 0.48, marketCapEok: 2720000, volume: 13900000, tradingValueEok: 8700, tradeStop: false, delisting: false },
]

const JP_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: '7203.T', name: 'Toyota', price: 2890, change: 45, changeRate: 1.58, marketCapEok: 4200000, volume: 24500000, tradingValueEok: 7080, tradeStop: false, delisting: false },
  { code: '6758.T', name: 'Sony', price: 3340, change: 82, changeRate: 2.52, marketCapEok: 1950000, volume: 12100000, tradingValueEok: 4040, tradeStop: false, delisting: false },
  { code: '6861.T', name: 'Keyence', price: 64200, change: -750, changeRate: -1.15, marketCapEok: 1480000, volume: 420000, tradingValueEok: 2690, tradeStop: false, delisting: false },
  { code: '8306.T', name: 'MUFG', price: 1890, change: 34, changeRate: 1.83, marketCapEok: 2150000, volume: 38200000, tradingValueEok: 7220, tradeStop: false, delisting: false },
  { code: '9984.T', name: 'SoftBank Group', price: 9420, change: 290, changeRate: 3.18, marketCapEok: 1320000, volume: 9850000, tradingValueEok: 9270, tradeStop: false, delisting: false },
  { code: '8035.T', name: 'Tokyo Electron', price: 24850, change: 610, changeRate: 2.52, marketCapEok: 1120000, volume: 3120000, tradingValueEok: 7750, tradeStop: false, delisting: false },
]

const CN_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: '600519.SS', name: 'Kweichow Moutai', price: 1520, change: 18, changeRate: 1.2, marketCapEok: 3680000, volume: 2100000, tradingValueEok: 6120, tradeStop: false, delisting: false },
  { code: '601398.SS', name: 'ICBC', price: 6.42, change: 0.08, changeRate: 1.26, marketCapEok: 4320000, volume: 182000000, tradingValueEok: 2240, tradeStop: false, delisting: false },
  { code: '300750.SZ', name: 'CATL', price: 268, change: 9.4, changeRate: 3.63, marketCapEok: 2280000, volume: 19400000, tradingValueEok: 9980, tradeStop: false, delisting: false },
  { code: '002594.SZ', name: 'BYD', price: 286, change: -4.2, changeRate: -1.45, marketCapEok: 1610000, volume: 11200000, tradingValueEok: 6150, tradeStop: false, delisting: false },
  { code: '601318.SS', name: 'Ping An', price: 54.8, change: 1.1, changeRate: 2.05, marketCapEok: 1920000, volume: 42500000, tradingValueEok: 4470, tradeStop: false, delisting: false },
  { code: '000858.SZ', name: 'Wuliangye', price: 144, change: -1.8, changeRate: -1.23, marketCapEok: 1080000, volume: 14200000, tradingValueEok: 3920, tradeStop: false, delisting: false },
]

const HK_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: '0700.HK', name: 'Tencent', price: 418, change: 11.4, changeRate: 2.8, marketCapEok: 7120000, volume: 18400000, tradingValueEok: 13800, tradeStop: false, delisting: false },
  { code: '9988.HK', name: 'Alibaba', price: 88.5, change: 2.1, changeRate: 2.43, marketCapEok: 3180000, volume: 46200000, tradingValueEok: 7350, tradeStop: false, delisting: false },
  { code: '3690.HK', name: 'Meituan', price: 168, change: -3.2, changeRate: -1.87, marketCapEok: 1890000, volume: 22800000, tradingValueEok: 6890, tradeStop: false, delisting: false },
  { code: '1810.HK', name: 'Xiaomi', price: 31.4, change: 1.25, changeRate: 4.15, marketCapEok: 1420000, volume: 98400000, tradingValueEok: 5560, tradeStop: false, delisting: false },
  { code: '0005.HK', name: 'HSBC', price: 74.6, change: 0.7, changeRate: 0.95, marketCapEok: 2480000, volume: 16200000, tradingValueEok: 2170, tradeStop: false, delisting: false },
  { code: '1299.HK', name: 'AIA', price: 58.2, change: -0.6, changeRate: -1.02, marketCapEok: 1180000, volume: 24500000, tradingValueEok: 2560, tradeStop: false, delisting: false },
]

const EU_STOCKS: Array<Omit<StockItem, 'market'>> = [
  { code: 'ASML.AS', name: 'ASML', price: 694, change: 19.2, changeRate: 2.85, marketCapEok: 4120000, volume: 1420000, tradingValueEok: 14700, tradeStop: false, delisting: false },
  { code: 'MC.PA', name: 'LVMH', price: 642, change: -8.5, changeRate: -1.31, marketCapEok: 4780000, volume: 980000, tradingValueEok: 9420, tradeStop: false, delisting: false },
  { code: 'SAP.DE', name: 'SAP', price: 238, change: 4.6, changeRate: 1.97, marketCapEok: 4180000, volume: 1850000, tradingValueEok: 6590, tradeStop: false, delisting: false },
  { code: 'SIE.DE', name: 'Siemens', price: 192, change: 3.1, changeRate: 1.64, marketCapEok: 2290000, volume: 2150000, tradingValueEok: 6180, tradeStop: false, delisting: false },
  { code: 'TTE.PA', name: 'TotalEnergies', price: 56.4, change: -0.7, changeRate: -1.23, marketCapEok: 1960000, volume: 5420000, tradingValueEok: 4580, tradeStop: false, delisting: false },
  { code: 'ALV.DE', name: 'Allianz', price: 298, change: 2.4, changeRate: 0.81, marketCapEok: 1740000, volume: 890000, tradingValueEok: 3970, tradeStop: false, delisting: false },
]

const MARKET_STOCKS_MAP: Partial<Record<MarketType, Array<Omit<StockItem, 'market'>>>> = {
  NASDAQ: US_NASDAQ_STOCKS,
  NYSE: US_NYSE_STOCKS,
  NIKKEI: JP_STOCKS,
  TOPIX: JP_STOCKS,
  SSE: CN_STOCKS,
  SZSE: CN_STOCKS,
  HSI: HK_STOCKS,
  STOXX50: EU_STOCKS,
  DAX: EU_STOCKS,
}

export function createTestMarketSnapshot(market: MarketType, scenario: TestScenarioId): MarketSnapshot {
  const now = new Date().toISOString()
  const scenarioInfo = TEST_SCENARIOS.find((s) => s.id === scenario) ?? TEST_SCENARIOS[0]
  const marketInfo = getMarketOption(market)
  const sourceStocks = MARKET_STOCKS_MAP[market] ?? BASE_STOCKS

  let personalEok = 1200
  let foreignEok = 1800
  let institutionalEok = 950
  let programTotalEok = 680
  let indexRate = 1.45

  const stocks: StockItem[] = sourceStocks.map((s, idx) => {
    let rate = s.changeRate
    let tradeStop = false
    let tradeStopText: string | undefined

    if (scenario === 'bull') {
      rate = Math.abs(rate) + 1.8 + (idx % 4) * 1.1
      indexRate = 2.68
      personalEok = 2450
      foreignEok = 4320
      institutionalEok = 2890
      programTotalEok = 1650
    } else if (scenario === 'bear') {
      rate = -(Math.abs(rate) + 1.7 + (idx % 4) * 1.2)
      indexRate = -2.84
      personalEok = 3100
      foreignEok = -5420
      institutionalEok = -2980
      programTotalEok = -1820
    } else if (scenario === 'antSurge') {
      personalEok = 7850
      foreignEok = -2100
      institutionalEok = -1400
      programTotalEok = 320
      indexRate = 0.84
    } else if (scenario === 'foreignSell') {
      personalEok = 2900
      foreignEok = -6450
      institutionalEok = 820
      programTotalEok = -1240
      indexRate = -1.32
      rate = rate - 2.1
    } else if (scenario === 'organBuy') {
      personalEok = -3200
      foreignEok = 1200
      institutionalEok = 6400
      programTotalEok = 1100
      indexRate = 1.92
      rate = Math.abs(rate) + 0.9
    } else if (scenario === 'programSurge') {
      personalEok = -800
      foreignEok = 1450
      institutionalEok = 1100
      programTotalEok = 4950
      indexRate = 1.65
    } else if (scenario === 'limitTest') {
      if (idx === 0) rate = 29.95
      if (idx === 1) rate = 15.4
      if (idx === 2) rate = -29.85
      if (idx === 5) rate = -14.8
      if (idx === 10) {
        rate = 0
        tradeStop = true
        tradeStopText = '매매거래정지 (테스트)'
      }
      indexRate = 0.42
    }

    const newPrice = Math.max(1000, Math.round(s.price * (1 + (rate - s.changeRate) / 100)))
    return {
      ...s,
      market,
      price: newPrice,
      change: Math.round((newPrice * rate) / 100),
      changeRate: Number(rate.toFixed(2)),
      tradeStop,
      tradeStopText,
    }
  })

  const rise = stocks.filter((s) => s.changeRate > 0.2).length * 42
  const fall = stocks.filter((s) => s.changeRate < -0.2).length * 39
  const steady = Math.max(20, 900 - rise - fall)

  return {
    market,
    isTestData: true,
    testScenarioName: scenarioInfo.label,
    dataStatus: 'TEST',
    source: `테스트 시뮬레이션 모드 (${scenarioInfo.label})`,
    timestamp: now,
    fetchedAt: now,
    cached: false,
    stale: false,
    index: {
      code: market,
      name: marketInfo.koreanName,
      closePrice: Number((marketInfo.defaultIndexValue * (1 + indexRate / 100)).toFixed(2)),
      change: Number((52.4 * (indexRate / 1.5)).toFixed(2)),
      changeRate: indexRate,
      marketStatus: 'TEST',
      localTradedAt: now,
    },
    breadth: {
      upper: scenario === 'limitTest' ? 3 : scenario === 'bull' ? 8 : 1,
      rise,
      steady,
      fall,
      lower: scenario === 'limitTest' ? 2 : scenario === 'bear' ? 5 : 0,
      total: rise + steady + fall,
    },
    investorFlow: {
      bizdate: now.slice(0, 10).replace(/-/g, ''),
      personalEok,
      foreignEok,
      institutionalEok,
      programDiffEok: Math.round(programTotalEok * 0.25),
      programBiDiffEok: Math.round(programTotalEok * 0.75),
      programTotalEok,
      note: '※ 테스트 모드 시뮬레이션 데이터입니다 (실제 시장 데이터 아님).',
    },
    stocks,
  }
}
