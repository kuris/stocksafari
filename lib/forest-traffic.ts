import { createHmac } from 'node:crypto'
import { readyDb } from './forest-db.js'
import type { ForestMetrics } from './forest-metrics.js'

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export function forestPageView(body:unknown,key:string){
 if(!body||typeof body!=='object'||Array.isArray(body))return null
 const o=body as Record<string,unknown>
 if(typeof o.event!=='string'||!uuid.test(o.event)||typeof o.session!=='string'||!uuid.test(o.session)||(o.world!=='safari'&&o.world!=='santa'))return null
 const ref=typeof o.referrer==='string'?o.referrer.toLowerCase().trim().slice(0,160):''
 const referrer=/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(ref)&&ref.includes('.')&&ref!=='stock.chatgpts.kr'&&!/^\d+(?:\.\d+)+$/.test(ref)?ref:''
 return {event:o.event,visitor:createHmac('sha256',key).update('stock-forest-traffic:'+o.session.toLowerCase()).digest('base64url'),
   world:o.world,device:o.device==='desktop'||o.device==='mobile'?o.device:'unknown',referrer}
}
export async function recordForestPageView(v:NonNullable<ReturnType<typeof forestPageView>>){
 const db=await readyDb()
 await db`insert into stock_forest.page_views(event_id,visitor,world,device,referrer_host)
    select ${v.event}::uuid,${v.visitor},${v.world},${v.device},${v.referrer}
    where not exists(select 1 from stock_forest.page_views where visitor=${v.visitor} and occurred_at>now()-interval '2 seconds')
    on conflict(event_id) do nothing`
}
const day=86400000
const dayKey=(ms:number)=>new Date(ms+9*3600000).toISOString().slice(0,10)
let lastPrune=0
export async function readForestTraffic(now:Date):Promise<ForestMetrics['traffic']>{
 try {
  const db=await readyDb(), kstStart=Date.parse(dayKey(+now)+'T00:00:00+09:00')
  const [r]=await db`with recent as materialized(
     select visitor, world, device, referrer_host, occurred_at,
      (occurred_at at time zone 'Asia/Seoul')::date as report_day
     from stock_forest.page_views where occurred_at>=${new Date(kstStart-29*day)}
   ), daily as (
     select to_char(report_day,'YYYY-MM-DD') as date,count(distinct visitor)::int as visitors,count(*)::int as pageviews
     from recent group by report_day
   ), window7 as (select * from recent where occurred_at>=${new Date(kstStart-6*day)})
   select
     coalesce((select jsonb_agg(to_jsonb(daily) order by date) from daily),'[]'::jsonb) as trend,
     (select count(distinct visitor)::int from recent where occurred_at>=${new Date(+now-3600000)}) as hour,
     coalesce((select jsonb_agg(x order by visitors desc) from (
       select device as name,count(distinct visitor)::int as visitors,count(*)::int as pageviews from window7 group by device) x),'[]'::jsonb) as devices,
     coalesce((select jsonb_agg(x order by visitors desc) from (
       select coalesce(nullif(referrer_host,''),'직접·미분류') as name,count(distinct visitor)::int as visitors,count(*)::int as pageviews
       from window7 group by referrer_host order by visitors desc limit 12) x),'[]'::jsonb) as referrers,
     coalesce((select jsonb_agg(x order by visitors desc) from (
       select case when world='santa' then '산타마을' else '사파리' end as name,
       count(distinct visitor)::int as visitors,count(*)::int as pageviews from window7 group by world) x),'[]'::jsonb) as pages`
  if(!r)return {status:'error'}
  if(+now-lastPrune>3600000){
   lastPrune=+now
   await db`delete from stock_forest.page_views where event_id in (
     select event_id from stock_forest.page_views where occurred_at<now()-interval '35 days' order by occurred_at limit 5000)`.catch(()=>null)
  }
  const trend30=r.trend as NonNullable<ForestMetrics['traffic']['trend30']>
  // Do not fabricate historical zero counts before this collector was installed.
  const today=trend30.find(x=>x.date===dayKey(+now))??{visitors:0,pageviews:0}
  const yesterday=trend30.find(x=>x.date===dayKey(+now-day))
  return {status:'connected',source:'first-party',updatedAt:now.toISOString(),today,yesterday,
   visitorChangePct:yesterday&&yesterday.visitors>0?(today.visitors-yesterday.visitors)/yesterday.visitors*100:null,
   recentHourVisitors:Number(r.hour),trend30,trend7:trend30.filter(x=>x.date>=dayKey(+now-6*day)),
   devices:r.devices,referrers:r.referrers,pages:r.pages}
 } catch {return {status:'error'}}
}
