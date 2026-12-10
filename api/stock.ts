import type { VercelRequest, VercelResponse } from '@vercel/node'
import type { PerStockInvestorFlow, StockChartPoint, StockDetailResponse, StockNewsItem } from '../src/types/market'

const CACHE_TTL_MS = 30_000
const detailCache = new Map<string, { data: StockDetailResponse; cachedAt: number }>()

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
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function getStockDetail(code: string): Promise<StockDetailResponse> {
  const now = Date.now()
  const cached = detailCache.get(code)
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    return cached.data
  }

  const [integration, chartRaw, newsRaw] = await Promise.all([
    fetchJson(`https://m.stock.naver.com/api/stock/${code}/integration`),
    fetchJson(`https://api.stock.naver.com/chart/domestic/item/${code}/day`).catch(() => []),
    fetchJson(`https://m.stock.naver.com/api/news/stock/${code}?pageSize=5&page=1`).catch(() => []),
  ])

  const totalInfos: any[] = Array.isArray(integration?.totalInfos) ? integration.totalInfos : []
  const findInfo = (c: string) => totalInfos.find((i) => i.code === c)?.value

  const dealTrendInfos: PerStockInvestorFlow[] = (Array.isArray(integration?.dealTrendInfos) ? integration.dealTrendInfos : [])
    .slice(0, 7)
    .map((d: any) => ({
      bizdate: String(d.bizdate ?? ''),
      individualShares: parseNum(d.individualPureBuyQuant),
      foreignShares: parseNum(d.foreignerPureBuyQuant),
      organShares: parseNum(d.organPureBuyQuant),
      foreignHoldRatio: typeof d.foreignerHoldRatio === 'string' ? d.foreignerHoldRatio : undefined,
      isDailySettled: true,
    }))

  const chart: StockChartPoint[] = (Array.isArray(chartRaw) ? chartRaw : []).slice(-30).map((pt: any) => ({
    date: String(pt.localDate ?? ''),
    close: parseNum(pt.closePrice),
    open: parseNum(pt.openPrice),
    high: parseNum(pt.highPrice),
    low: parseNum(pt.lowPrice),
    volume: parseNum(pt.accumulatedTradingVolume),
  }))

  const rawGroups = Array.isArray(newsRaw) ? newsRaw : Array.isArray(newsRaw?.items) ? newsRaw.items : []
  const flatArticles = rawGroups.flatMap((g: any) => (Array.isArray(g?.items) ? g.items : [g]))
  const news: StockNewsItem[] = flatArticles
    .filter((n: any) => n && (n.titleFull || n.title))
    .slice(0, 5)
    .map((n: any) => ({
      title: String(n.titleFull ?? n.title ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>'),
      officeName: String(n.officeName ?? n.mediaName ?? '뉴스'),
      datetime: String(n.datetime ?? ''),
      url:
        n.articleId && n.officeId
          ? `https://n.news.naver.com/mnews/article/${n.officeId}/${n.articleId}`
          : `https://m.stock.naver.com/domestic/stock/${code}/news`,
    }))

  const per = findInfo('per')
  const pbr = findInfo('pbr')
  const div = findInfo('dividendYieldRatio')
  const sectorName = integration?.industryCompareInfo?.[0]?.industryName
  const summaryParts = [
    sectorName ? `업종: ${sectorName}` : null,
    per ? `PER ${per}` : null,
    pbr ? `PBR ${pbr}` : null,
    div ? `배당수익률 ${div}` : null,
  ].filter(Boolean)

  const detail: StockDetailResponse = {
    code,
    name: String(integration?.stockName ?? code),
    isTestData: false,
    source: '네이버 금융 종목 상세 API',
    fetchedAt: new Date().toISOString(),
    description: integration?.description
      ? String(integration.description)
      : summaryParts.length > 0
        ? summaryParts.join(' · ')
        : `${String(integration?.stockName ?? code)} (${code}) 실시간 시세 및 수급 연동 중`,
    sector: sectorName,
    foreignRate: findInfo('foreignRate'),
    per,
    pbr,
    dividendYield: div,
    dealTrendInfos,
    chart,
    news,
  }

  detailCache.set(code, { data: detail, cachedAt: now })
  return detail
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const code = String(req.query.code ?? '').replace(/[^0-9A-Za-z]/g, '')
  if (!code) {
    return res.status(400).json({ error: '종목 코드(code)가 필요합니다.' })
  }

  try {
    const detail = await getStockDetail(code)
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60')
    return res.status(200).json(detail)
  } catch (err) {
    return res.status(502).json({
      error: '종목 상세 정보를 불러오지 못했습니다.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    })
  }
}
