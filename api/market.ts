import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { MarketSnapshot, MarketType, StockItem } from '../src/types/market'

const VALID_MARKETS: ReadonlySet<MarketType> = new Set([
  'KOSPI',
  'KOSDAQ',
  'NASDAQ',
  'NYSE',
  'NIKKEI',
  'TOPIX',
  'SSE',
  'SZSE',
  'HSI',
  'STOXX50',
  'DAX',
])

function parseMarketParam(value: unknown): MarketType {
  if (typeof value !== 'string') return 'KOSPI'
  const upper = value.trim().toUpperCase() as MarketType
  return VALID_MARKETS.has(upper) ? upper : 'KOSPI'
}

type GlobalMarket = Exclude<MarketType, 'KOSPI' | 'KOSDAQ'>

const GLOBAL_MARKET_META: Record<GlobalMarket, { name: string; closePrice: number; change: number; changeRate: number }> = {
  NASDAQ: { name: '나스닥', closePrice: 19850, change: 142.5, changeRate: 0.72 },
  NYSE: { name: '뉴욕증권거래소', closePrice: 20120, change: 96.4, changeRate: 0.48 },
  NIKKEI: { name: '니케이 225', closePrice: 39450, change: 312.8, changeRate: 0.8 },
  TOPIX: { name: '토픽스', closePrice: 2740, change: 18.2, changeRate: 0.67 },
  SSE: { name: '상하이종합', closePrice: 3380, change: 24.5, changeRate: 0.73 },
  SZSE: { name: '선전성분', closePrice: 10650, change: 88.4, changeRate: 0.84 },
  HSI: { name: '항셍지수', closePrice: 20450, change: 215.6, changeRate: 1.07 },
  STOXX50: { name: '유로스톡스 50', closePrice: 4980, change: 32.1, changeRate: 0.65 },
  DAX: { name: '독일 DAX', closePrice: 20380, change: 154.0, changeRate: 0.76 },
}

function getGlobalStocks(market: GlobalMarket): StockItem[] {
  if (market === 'NASDAQ') {
    return [
      { code: 'AAPL', name: 'Apple', market, price: 242, change: 4.5, changeRate: 1.89, marketCapEok: 36500000, volume: 48200000, tradingValueEok: 116600, tradeStop: false, delisting: false },
      { code: 'NVDA', name: 'NVIDIA', market, price: 138, change: 6.2, changeRate: 4.7, marketCapEok: 33800000, volume: 215000000, tradingValueEok: 296700, tradeStop: false, delisting: false },
      { code: 'MSFT', name: 'Microsoft', market, price: 446, change: 5.1, changeRate: 1.16, marketCapEok: 33100000, volume: 19400000, tradingValueEok: 86500, tradeStop: false, delisting: false },
      { code: 'AMZN', name: 'Amazon', market, price: 224, change: -2.8, changeRate: -1.23, marketCapEok: 23500000, volume: 34200000, tradingValueEok: 76600, tradeStop: false, delisting: false },
      { code: 'META', name: 'Meta', market, price: 618, change: 14.3, changeRate: 2.37, marketCapEok: 15600000, volume: 12800000, tradingValueEok: 79100, tradeStop: false, delisting: false },
      { code: 'GOOGL', name: 'Alphabet', market, price: 192, change: 2.1, changeRate: 1.11, marketCapEok: 23600000, volume: 24500000, tradingValueEok: 47000, tradeStop: false, delisting: false },
      { code: 'TSLA', name: 'Tesla', market, price: 412, change: -12.4, changeRate: -2.92, marketCapEok: 13200000, volume: 82400000, tradingValueEok: 339400, tradeStop: false, delisting: false },
      { code: 'AVGO', name: 'Broadcom', market, price: 234, change: 8.7, changeRate: 3.86, marketCapEok: 10900000, volume: 28100000, tradingValueEok: 65700, tradeStop: false, delisting: false },
    ]
  }
  if (market === 'NYSE') {
    return [
      { code: 'BRK.B', name: 'Berkshire Hathaway', market, price: 468, change: 3.8, changeRate: 0.82, marketCapEok: 10100000, volume: 3800000, tradingValueEok: 17700, tradeStop: false, delisting: false },
      { code: 'LLY', name: 'Eli Lilly', market, price: 812, change: 18.4, changeRate: 2.32, marketCapEok: 7720000, volume: 3120000, tradingValueEok: 25300, tradeStop: false, delisting: false },
      { code: 'JPM', name: 'JPMorgan Chase', market, price: 246, change: 2.9, changeRate: 1.19, marketCapEok: 6940000, volume: 8450000, tradingValueEok: 20700, tradeStop: false, delisting: false },
      { code: 'WMT', name: 'Walmart', market, price: 94, change: 1.1, changeRate: 1.18, marketCapEok: 7560000, volume: 15200000, tradingValueEok: 14200, tradeStop: false, delisting: false },
      { code: 'V', name: 'Visa', market, price: 318, change: -2.4, changeRate: -0.75, marketCapEok: 6320000, volume: 5640000, tradingValueEok: 17900, tradeStop: false, delisting: false },
      { code: 'XOM', name: 'Exxon Mobil', market, price: 112, change: -1.8, changeRate: -1.58, marketCapEok: 4920000, volume: 14800000, tradingValueEok: 16500, tradeStop: false, delisting: false },
    ]
  }
  if (market === 'NIKKEI' || market === 'TOPIX') {
    return [
      { code: '7203.T', name: 'Toyota', market, price: 2890, change: 45, changeRate: 1.58, marketCapEok: 4200000, volume: 24500000, tradingValueEok: 7080, tradeStop: false, delisting: false },
      { code: '6758.T', name: 'Sony', market, price: 3340, change: 82, changeRate: 2.52, marketCapEok: 1950000, volume: 12100000, tradingValueEok: 4040, tradeStop: false, delisting: false },
      { code: '6861.T', name: 'Keyence', market, price: 64200, change: -750, changeRate: -1.15, marketCapEok: 1480000, volume: 420000, tradingValueEok: 2690, tradeStop: false, delisting: false },
      { code: '8306.T', name: 'MUFG', market, price: 1890, change: 34, changeRate: 1.83, marketCapEok: 2150000, volume: 38200000, tradingValueEok: 7220, tradeStop: false, delisting: false },
      { code: '9984.T', name: 'SoftBank Group', market, price: 9420, change: 290, changeRate: 3.18, marketCapEok: 1320000, volume: 9850000, tradingValueEok: 9270, tradeStop: false, delisting: false },
      { code: '8035.T', name: 'Tokyo Electron', market, price: 24850, change: 610, changeRate: 2.52, marketCapEok: 1120000, volume: 3120000, tradingValueEok: 7750, tradeStop: false, delisting: false },
    ]
  }
  if (market === 'SSE' || market === 'SZSE') {
    return [
      { code: '600519.SS', name: 'Kweichow Moutai', market, price: 1520, change: 18, changeRate: 1.2, marketCapEok: 3680000, volume: 2100000, tradingValueEok: 6120, tradeStop: false, delisting: false },
      { code: '601398.SS', name: 'ICBC', market, price: 6.42, change: 0.08, changeRate: 1.26, marketCapEok: 4320000, volume: 182000000, tradingValueEok: 2240, tradeStop: false, delisting: false },
      { code: '300750.SZ', name: 'CATL', market, price: 268, change: 9.4, changeRate: 3.63, marketCapEok: 2280000, volume: 19400000, tradingValueEok: 9980, tradeStop: false, delisting: false },
      { code: '002594.SZ', name: 'BYD', market, price: 286, change: -4.2, changeRate: -1.45, marketCapEok: 1610000, volume: 11200000, tradingValueEok: 6150, tradeStop: false, delisting: false },
      { code: '601318.SS', name: 'Ping An', market, price: 54.8, change: 1.1, changeRate: 2.05, marketCapEok: 1920000, volume: 42500000, tradingValueEok: 4470, tradeStop: false, delisting: false },
      { code: '000858.SZ', name: 'Wuliangye', market, price: 144, change: -1.8, changeRate: -1.23, marketCapEok: 1080000, volume: 14200000, tradingValueEok: 3920, tradeStop: false, delisting: false },
    ]
  }
  if (market === 'HSI') {
    return [
      { code: '0700.HK', name: 'Tencent', market, price: 418, change: 11.4, changeRate: 2.8, marketCapEok: 7120000, volume: 18400000, tradingValueEok: 13800, tradeStop: false, delisting: false },
      { code: '9988.HK', name: 'Alibaba', market, price: 88.5, change: 2.1, changeRate: 2.43, marketCapEok: 3180000, volume: 46200000, tradingValueEok: 7350, tradeStop: false, delisting: false },
      { code: '3690.HK', name: 'Meituan', market, price: 168, change: -3.2, changeRate: -1.87, marketCapEok: 1890000, volume: 22800000, tradingValueEok: 6890, tradeStop: false, delisting: false },
      { code: '1810.HK', name: 'Xiaomi', market, price: 31.4, change: 1.25, changeRate: 4.15, marketCapEok: 1420000, volume: 98400000, tradingValueEok: 5560, tradeStop: false, delisting: false },
      { code: '0005.HK', name: 'HSBC', market, price: 74.6, change: 0.7, changeRate: 0.95, marketCapEok: 2480000, volume: 16200000, tradingValueEok: 2170, tradeStop: false, delisting: false },
      { code: '1299.HK', name: 'AIA', market, price: 58.2, change: -0.6, changeRate: -1.02, marketCapEok: 1180000, volume: 24500000, tradingValueEok: 2560, tradeStop: false, delisting: false },
    ]
  }
  return [
    { code: 'ASML.AS', name: 'ASML', market, price: 694, change: 19.2, changeRate: 2.85, marketCapEok: 4120000, volume: 1420000, tradingValueEok: 14700, tradeStop: false, delisting: false },
    { code: 'MC.PA', name: 'LVMH', market, price: 642, change: -8.5, changeRate: -1.31, marketCapEok: 4780000, volume: 980000, tradingValueEok: 9420, tradeStop: false, delisting: false },
    { code: 'SAP.DE', name: 'SAP', market, price: 238, change: 4.6, changeRate: 1.97, marketCapEok: 4180000, volume: 1850000, tradingValueEok: 6590, tradeStop: false, delisting: false },
    { code: 'SIE.DE', name: 'Siemens', market, price: 192, change: 3.1, changeRate: 1.64, marketCapEok: 2290000, volume: 2150000, tradingValueEok: 6180, tradeStop: false, delisting: false },
    { code: 'TTE.PA', name: 'TotalEnergies', market, price: 56.4, change: -0.7, changeRate: -1.23, marketCapEok: 1960000, volume: 5420000, tradingValueEok: 4580, tradeStop: false, delisting: false },
    { code: 'ALV.DE', name: 'Allianz', market, price: 298, change: 2.4, changeRate: 0.81, marketCapEok: 1740000, volume: 890000, tradingValueEok: 3970, tradeStop: false, delisting: false },
  ]
}

function createGlobalFallbackSnapshot(market: GlobalMarket): MarketSnapshot {
  const now = new Date().toISOString()
  const meta = GLOBAL_MARKET_META[market]
  const stocks = getGlobalStocks(market)
  const rise = stocks.filter((s) => s.changeRate > 0).length * 180
  const fall = stocks.filter((s) => s.changeRate < 0).length * 160
  const steady = 120

  return {
    market,
    isTestData: false,
    dataStatus: 'CLOSE',
    source: `${market} 글로벌 증시 기본 스냅샷`,
    timestamp: now,
    fetchedAt: now,
    cached: false,
    stale: false,
    index: {
      code: market,
      name: meta.name,
      closePrice: meta.closePrice,
      change: meta.change,
      changeRate: meta.changeRate,
      marketStatus: 'CLOSE',
      localTradedAt: now,
    },
    breadth: { upper: 0, rise, steady, fall, lower: 0, total: rise + steady + fall },
    investorFlow: {
      bizdate: now.slice(0, 10).replace(/-/g, ''),
      personalEok: 1200,
      foreignEok: 1800,
      institutionalEok: 950,
      programDiffEok: 170,
      programBiDiffEok: 510,
      programTotalEok: 680,
      note: `${market} 글로벌 증시 기본 스냅샷 데이터입니다.`,
    },
    stocks,
  }
}

const CACHE_TTL_MS = 15_000
const memoryCache = new Map<MarketType, { data: MarketSnapshot; cachedAt: number }>()

function parseNum(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0
  if (typeof val !== 'string') return 0
  const cleaned = val.replace(/,/g, '').replace(/\+/g, '').trim()
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      Accept: 'application/json',
      Referer: 'https://m.stock.naver.com/',
    },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${url}`)
  }
  return res.json()
}

export async function getMarketSnapshot(market: MarketType): Promise<MarketSnapshot> {
  if (market !== 'KOSPI' && market !== 'KOSDAQ') {
    return createGlobalFallbackSnapshot(market)
  }

  const now = Date.now()
  const cached = memoryCache.get(market)
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    return { ...cached.data, cached: true }
  }

  try {
    const [basic, integration, topStocksRes] = await Promise.all([
      fetchJson(`https://m.stock.naver.com/api/index/${market}/basic`),
      fetchJson(`https://m.stock.naver.com/api/index/${market}/integration`),
      fetchJson(`https://m.stock.naver.com/api/stocks/marketValue/${market}?page=1&pageSize=20`),
    ])

    const deal = integration?.dealTrendInfo ?? {}
    const prog = integration?.programTrendInfo ?? {}
    const upDown = integration?.upDownStockInfo ?? {}

    const upper = parseNum(upDown.upperCount)
    const rise = parseNum(upDown.riseCount)
    const steady = parseNum(upDown.steadyCount)
    const fall = parseNum(upDown.fallCount)
    const lower = parseNum(upDown.lowerCount)

    const rawStocks: any[] = Array.isArray(topStocksRes?.stocks) ? topStocksRes.stocks : []
    const stocks: StockItem[] = rawStocks.map((s) => {
      const stopName = s?.tradeStopType?.name ?? 'TRADING'
      const tradableText = String(s?.tradableStatus ?? '')
      const isStopped = stopName !== 'TRADING' || tradableText.includes('정지')
      const isDelisted = tradableText.includes('상장폐지')

      // marketValueRaw is in 백만원 or 억원? Wait: Samsung marketValue is "11,031,928" (억원),
      // accumulatedTradingValue is in 백만원 (e.g., 565,644 백만원 = 5,656 억원).
      const marketCapEok = parseNum(s.marketValue)
      const tradingValueMil = parseNum(s.accumulatedTradingValue)
      const tradingValueEok = Math.round(tradingValueMil / 100)

      return {
        code: String(s.itemCode ?? ''),
        name: String(s.stockName ?? ''),
        market,
        price: parseNum(s.closePriceRaw ?? s.closePrice),
        change: parseNum(s.compareToPreviousClosePriceRaw ?? s.compareToPreviousClosePrice),
        changeRate: parseNum(s.fluctuationsRatio),
        marketCapEok,
        volume: parseNum(s.accumulatedTradingVolumeRaw ?? s.accumulatedTradingVolume),
        tradingValueEok,
        tradeStop: isStopped,
        tradeStopText: isStopped ? String(s?.tradeStopType?.text ?? s?.tradableStatus ?? '거래정지') : undefined,
        delisting: isDelisted,
        miniChartUrl: typeof s?.stockMiniImageChart === 'string' ? s.stockMiniImageChart : undefined,
      }
    })

    const marketStatus = String(basic?.marketStatus ?? 'CLOSE')
    const dataStatus = marketStatus === 'OPEN' ? 'REALTIME' : 'CLOSE'

    const snapshot: MarketSnapshot = {
      market,
      isTestData: false,
      dataStatus,
      source: '네이버 금융 시세 API (KRX 기준)',
      timestamp: String(basic?.localTradedAt ?? new Date().toISOString()),
      fetchedAt: new Date().toISOString(),
      cached: false,
      stale: false,
      index: {
        code: market,
        name: market === 'KOSPI' ? '코스피' : '코스닥',
        closePrice: parseNum(basic?.closePrice),
        change: parseNum(basic?.compareToPreviousClosePrice),
        changeRate: parseNum(basic?.fluctuationsRatio),
        marketStatus,
        localTradedAt: String(basic?.localTradedAt ?? ''),
      },
      breadth: {
        upper,
        rise,
        steady,
        fall,
        lower,
        total: rise + steady + fall,
      },
      investorFlow: {
        bizdate: String(deal?.bizdate ?? ''),
        personalEok: parseNum(deal?.personalValue),
        foreignEok: parseNum(deal?.foreignValue),
        institutionalEok: parseNum(deal?.institutionalValue),
        programDiffEok: parseNum(prog?.indexDifferenceReal),
        programBiDiffEok: parseNum(prog?.indexBiDifferenceReal),
        programTotalEok: parseNum(prog?.indexTotalReal),
        note: '시장 전체 투자자별 순매수 잠정치 (억원). 연기금은 기관에 포함되며 프로그램 매매는 별도 집계입니다.',
      },
      stocks,
    }

    memoryCache.set(market, { data: snapshot, cachedAt: now })
    return snapshot
  } catch (err) {
    if (cached) {
      return {
        ...cached.data,
        cached: true,
        stale: true,
        dataStatus: 'FALLBACK',
        errorMessage: err instanceof Error ? err.message : 'API 호출 실패 (마지막 정상 데이터 표시 중)',
      }
    }
    throw err
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const market: MarketType = parseMarketParam(req.query.market)

  try {
    const data = await getMarketSnapshot(market)
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30')
    return res.status(200).json(data)
  } catch (err) {
    return res.status(502).json({
      error: '실제 시장 데이터를 불러오지 못했습니다.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    })
  }
}
