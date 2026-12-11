import { readForestTraffic } from './forest-traffic.js'
// Server only. Call after verifying administrator authorization; never expose import to Vite client.
// Vercel: FOREST_ANALYTICS_TOKEN (existing team access), optional FOREST_ANALYTICS_TEAM_ID
// and FOREST_ANALYTICS_PROJECT_ID overrides. Enable Web Analytics in the existing project.
// Google: FOREST_ADSENSE_ACCOUNT (pub-...), FOREST_ADSENSE_CLIENT_ID,
// FOREST_ADSENSE_CLIENT_SECRET and FOREST_ADSENSE_REFRESH_TOKEN granted by the publisher
// using the adsense.readonly scope. Use runtime secrets, never VITE_* vars.
// https://vercel.com/docs/analytics/web-analytics-api
// https://developers.google.com/adsense/management/reference/rest/v2/accounts.reports/generate
type Availability = 'connected' | 'unconnected' | 'error'
type Base = { status: Availability; updatedAt?: string }
type Counts = { visitors: number; pageviews: number }
type CountDay = Counts & { date: string }
type CountGroup = Counts & { name: string }
type AdRow = { date: string; earned: number; impressions: number; clicks: number; pageRpm: number | null; ctr: number | null }
export type ForestMetrics = {
  traffic: Base & { source?:'first-party'; today?: Counts; yesterday?: Counts; visitorChangePct?: number | null; recentHourVisitors?: number | null; trend7?: CountDay[]; trend30?: CountDay[]; devices?: CountGroup[]; referrers?: CountGroup[]; pages?: CountGroup[] }
  ads: Base & { currency?: string; timeZone?: string; today?: AdRow | null; yesterday?: AdRow | null; monthEarnings?: number | null; trend7?: AdRow[]; trend30?: AdRow[] }
}

const day = 86_400_000
const host = 'stock.chatgpts.kr'
const datePattern = /^\d{4}-\d{2}-\d{2}$/
const adMetrics = ['ESTIMATED_EARNINGS', 'IMPRESSIONS', 'CLICKS', 'PAGE_VIEWS_RPM', 'IMPRESSIONS_CTR'] as const
const record = (x: unknown): Record<string, unknown> => x && typeof x === 'object' && !Array.isArray(x) ? x as Record<string, unknown> : {}
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null
function asCounts(x: unknown): Counts | undefined {
  const o = record(x), visitors = num(o.visitors), pageviews = num(o.pageviews)
  if (visitors === null || pageviews === null) return
  return { visitors, pageviews }
}
const isoDay = (time: number) => new Date(time).toISOString().slice(0,10)
function dayInZone(now: Date, timeZone: string) {
  const values = new Intl.DateTimeFormat('en-GB',{timeZone, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now)
  return ['year','month','day'].map(k => values.find(v => v.type === k)?.value ?? '').join('-')
}
async function json(url: URL | string, init?: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(url,{ ...init, signal:AbortSignal.timeout(4000), redirect:'error', cache:'no-store' })
  if (!res.ok) throw Error('Provider request failed')
  return record(await res.json())
}
function trafficRows(data: unknown, field: string): CountGroup[] | undefined {
  if (!Array.isArray(data)) return
  return data.flatMap(raw => {
    const row = record(raw), c = asCounts(raw), label = row[field]
    if (!c || (typeof label !== 'string' && label !== null && label !== undefined)) return []
    // Report routes and referrer hostnames only (provider dimensions, not raw URLs/personal identifiers).
    const name = typeof label === 'string' ? label.replace(/[\u0000-\u001f\u007f].*$/, '').split(/[?#]/,1)[0].slice(0,160) || '직접·미분류' : '직접·미분류'
    return [{ name, ...c }]
  })
}
async function getTraffic(now: Date): Promise<ForestMetrics['traffic']> {
  const token = process.env.FOREST_ANALYTICS_TOKEN
  if (!token) return { status:'unconnected' }
  const teamId = process.env.FOREST_ANALYTICS_TEAM_ID || 'team_KwnuTwTSoigxNyBNhKLJduMN'
  const projectId = process.env.FOREST_ANALYTICS_PROJECT_ID || 'prj_QKzKRuyE92mDvhT0tka6Ka4dueb6'
  const nowMs = +now
  const utcStart = Math.floor(nowMs/day)*day
  const kstOffset = 9*3600_000
  const kstStart = Math.floor((nowMs+kstOffset)/day)*day-kstOffset
  async function query(by: string, since: number, until: number, limit = 12) {
    const url = new URL('https://api.vercel.com/v1/query/web-analytics/visits/aggregate')
    url.search = new URLSearchParams({ teamId, projectId, by, limit:String(limit), since:new Date(since).toISOString(), until:new Date(until).toISOString(), filter:"environment eq 'production' and not startswith(requestPath, '/admin') and not startswith(requestPath, '/api/')" }).toString()
    try { return (await json(url,{ headers:{ Authorization:'Bearer '+token } })).data } catch { return undefined }
  }
  const [todayRaw,yesterdayRaw,recentRaw,trends,deviceRows,referrerRows,pageRows] = await Promise.all([
    query('environment',kstStart,nowMs,2),query('environment',kstStart-day,kstStart-1,2),query('environment',nowMs-3600_000,nowMs,2),
    query('day',utcStart-29*day,nowMs,40),query('deviceType',kstStart-6*day,nowMs,12),
    query('referrerHostname',kstStart-6*day,nowMs,12),query('route',kstStart-6*day,nowMs,12),
  ])
  const whole = (data: unknown) => {
    if (!Array.isArray(data) || !data.length) return undefined
    return asCounts(data.find(x => record(x).environment === 'production') ?? (data.length === 1 ? data[0] : undefined))
  }
  const today = whole(todayRaw), yesterday = whole(yesterdayRaw), recent = whole(recentRaw)
  const trend30 = Array.isArray(trends) ? trends.flatMap(r => {
    const row = record(r), c = asCounts(r), date = typeof row.timestamp === 'string' ? row.timestamp.slice(0,10) : ''
    return c && datePattern.test(date) ? [{ date,...c }] : []
  }).sort((a,b)=>a.date.localeCompare(b.date)) : undefined
  const devices = trafficRows(deviceRows,'deviceType'), referrers = trafficRows(referrerRows,'referrerHostname'), pages = trafficRows(pageRows,'route')
  if (!today && !yesterday && !recent && !trend30 && !devices && !referrers && !pages) return {status:'error'}
  return {
    status:'connected',updatedAt:now.toISOString(),today,yesterday,
    visitorChangePct:today && yesterday && yesterday.visitors > 0 ? (today.visitors-yesterday.visitors)/yesterday.visitors*100 : null,
    recentHourVisitors:recent?.visitors ?? null,trend30,trend7:trend30?.filter(x=>x.date>=isoDay(utcStart-6*day)),
    devices,referrers,pages,
  }
}
function stringNum(x: unknown): number | null {
  if (typeof x !== 'string' || !/^\d+(?:\.\d+)?$/.test(x)) return null
  return num(Number(x))
}
async function getAds(now: Date): Promise<ForestMetrics['ads']> {
  const {FOREST_ADSENSE_ACCOUNT:acct, FOREST_ADSENSE_CLIENT_ID:clientId, FOREST_ADSENSE_CLIENT_SECRET:secret, FOREST_ADSENSE_REFRESH_TOKEN:refresh} = process.env
  if (!acct || !clientId || !secret || !refresh) return {status:'unconnected'}
  if (!/^pub-\d+$/.test(acct)) return {status:'error'}
  try {
    const tokenResult = await json('https://oauth2.googleapis.com/token',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({client_id:clientId,client_secret:secret,refresh_token:refresh,grant_type:'refresh_token'}),
    })
    if (typeof tokenResult.access_token !== 'string' || !tokenResult.access_token) throw Error('Invalid provider response')
    const headers = {Authorization:'Bearer '+tokenResult.access_token}
    const endpoint = 'https://adsense.googleapis.com/v2/accounts/'+acct
    const account = await json(endpoint+'?fields=timeZone/id',{headers})
    const timeZone = record(account.timeZone).id
    if (typeof timeZone !== 'string') throw Error('Invalid reporting zone')
    const todayKey = dayInZone(now,timeZone)
    const dayStart = Date.parse(todayKey+'T00:00:00Z')
    const yesterdayKey = isoDay(dayStart-day), monthStart = todayKey.slice(0,7)+'-01', trendStart = isoDay(dayStart-29*day)
    const start = monthStart < trendStart ? monthStart : trendStart
    const url = new URL(endpoint+'/reports:generate')
    url.searchParams.set('dateRange','CUSTOM')
    for (const [param, date] of [['startDate',start],['endDate',todayKey]]) {
      const parts = date.split('-')
      for (const [i,key] of ['year','month','day'].entries()) url.searchParams.set(param+'.'+key,String(Number(parts[i])))
    }
    url.searchParams.set('reportingTimeZone','ACCOUNT_TIME_ZONE')
    url.searchParams.append('dimensions','DATE')
    url.searchParams.append('filters','DOMAIN_CODE=='+host)
    for (const m of adMetrics) url.searchParams.append('metrics',m)
    const payload = await json(url,{headers})
    if (!Array.isArray(payload.headers)) throw Error('Invalid report')
    const meta = payload.headers.map(record)
    const indexes = Object.fromEntries(['DATE', ...adMetrics].map(n=>[n,meta.findIndex(h=>h.name===n)]))
    if (Object.values(indexes).some(n=>n<0)) throw Error('Missing report column')
    const cur = meta[indexes.ESTIMATED_EARNINGS].currencyCode
    const currency = typeof cur === 'string' && /^[A-Z]{3}$/.test(cur) ? cur : undefined
    const received = payload.rows === undefined ? [] : payload.rows
    if (!Array.isArray(received)) throw Error('Invalid report rows')
    const rows: AdRow[] = received.map(raw => {
      const cells = record(raw).cells
      if (!Array.isArray(cells)) throw Error('Invalid report row')
      const field = (k: string) => record(cells[indexes[k]]).value
      const date = field('DATE'), earned = stringNum(field('ESTIMATED_EARNINGS'))
      const impressions = stringNum(field('IMPRESSIONS')), clicks = stringNum(field('CLICKS'))
      if (typeof date !== 'string' || !datePattern.test(date) || date < start || date > todayKey || earned===null || impressions===null || clicks===null) throw Error('Invalid report value')
      const ctr = stringNum(field('IMPRESSIONS_CTR'))
      return {date,earned,impressions,clicks,pageRpm:stringNum(field('PAGE_VIEWS_RPM')),ctr:ctr!==null?ctr*100:null}
    }).sort((a,b)=>a.date.localeCompare(b.date))
    const month = rows.filter(x=>x.date>=monthStart)
    return {
      status:'connected',updatedAt:now.toISOString(),currency,timeZone,
      today:rows.find(x=>x.date===todayKey)??null,yesterday:rows.find(x=>x.date===yesterdayKey)??null,
      monthEarnings:month.length?month.reduce((sum,x)=>sum+x.earned,0):null,
      trend7:rows.filter(x=>x.date>=isoDay(dayStart-6*day)),trend30:rows.filter(x=>x.date>=trendStart),
    }
  } catch { return {status:'error'} }
}

let cached: { value: ForestMetrics; expiresAt: number } | undefined
let pending: Promise<ForestMetrics> | undefined
export async function getForestMetrics(): Promise<ForestMetrics> {
  const now = new Date()
  if (cached && cached.expiresAt > +now) return cached.value
  if (!pending) {
    pending=Promise.all([process.env.FOREST_VISITOR_LEDGER==='true'?readForestTraffic(now):getTraffic(now),getAds(now)]).then(([traffic,ads])=>{
      const value = {traffic,ads}
      cached = {value,expiresAt:Date.now()+5*60_000}
      return value
    }).finally(()=>{pending=undefined})
  }
  return pending
}

