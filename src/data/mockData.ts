import type { MarketSnapshot, MarketType, StockItem } from '../types/market'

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

export function createTestMarketSnapshot(market: MarketType, scenario: TestScenarioId): MarketSnapshot {
  const now = new Date().toISOString()
  const scenarioInfo = TEST_SCENARIOS.find((s) => s.id === scenario) ?? TEST_SCENARIOS[0]

  let personalEok = 1200
  let foreignEok = 1800
  let institutionalEok = 950
  let programTotalEok = 680
  let indexRate = 1.45

  const stocks: StockItem[] = BASE_STOCKS.map((s, idx) => {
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
      name: market === 'KOSPI' ? '코스피' : '코스닥',
      closePrice: market === 'KOSPI' ? Number((5260 * (1 + indexRate / 100)).toFixed(2)) : Number((725 * (1 + indexRate / 100)).toFixed(2)),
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
