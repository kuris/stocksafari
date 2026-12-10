import http from 'node:http'
import { URL } from 'node:url'
import { getMarketSnapshot } from '../api/market.ts'
import { getStockDetail } from '../api/stock.ts'
import type { MarketType } from '../src/types/market.ts'

const PORT = 3001

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  if (url.pathname === '/api/market') {
    const rawMarket = (url.searchParams.get('market') ?? 'KOSPI').toUpperCase()
    const market: MarketType = rawMarket === 'KOSDAQ' ? 'KOSDAQ' : 'KOSPI'
    try {
      const data = await getMarketSnapshot(market)
      res.writeHead(200)
      res.end(JSON.stringify(data))
    } catch (err) {
      res.writeHead(502)
      res.end(JSON.stringify({ error: '실제 시장 데이터를 불러오지 못했습니다.', detail: String(err) }))
    }
    return
  }

  if (url.pathname === '/api/stock') {
    const code = (url.searchParams.get('code') ?? '').replace(/[^0-9A-Za-z]/g, '')
    if (!code) {
      res.writeHead(400)
      res.end(JSON.stringify({ error: '종목 코드(code)가 필요합니다.' }))
      return
    }
    try {
      const data = await getStockDetail(code)
      res.writeHead(200)
      res.end(JSON.stringify(data))
    } catch (err) {
      res.writeHead(502)
      res.end(JSON.stringify({ error: '종목 상세 정보를 불러오지 못했습니다.', detail: String(err) }))
    }
    return
  }

  res.writeHead(404)
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(PORT, () => {
  console.log(`[StockSafari Dev API] listening on http://localhost:${PORT}`)
})
