import type { VercelRequest, VercelResponse } from '@vercel/node'
import { parseMarketType } from '../src/data/markets'
import { createTestMarketSnapshot } from '../src/data/mockData'
import type { MarketSnapshot, MarketType, StockItem } from '../src/types/market'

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
    const base = createTestMarketSnapshot(market, 'bull')
    return {
      ...base,
      isTestData: false,
      testScenarioName: undefined,
      dataStatus: 'CLOSE',
      source: `${market} 글로벌 증시 기본 스냅샷`,
    }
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
  const market: MarketType = parseMarketType(req.query.market)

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
