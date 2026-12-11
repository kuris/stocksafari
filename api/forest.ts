import type { VercelRequest,VercelResponse } from '@vercel/node'
import { account,begin,config,csrfFor,finish,hasSession,logout } from '../lib/forest-auth.js'
import { checkedDate,emailKey,expires,isAdmin,isForestTester,forestTesterConfigured,isPlan,PLANS,purchaseUrl,releaseArmed,littlyAdminUrl,secretMatch,timeLimit,validEmail } from '../lib/forest-core.js'
import { db,settings,supportFor,withForestDb } from '../lib/forest-db.js'
import { ledgerEnabled,reconcile } from '../lib/forest-orders.js'
import { getForestMetrics } from '../lib/forest-metrics.js'
import { forestPageView,recordForestPageView } from '../lib/forest-traffic.js'
import { renderForestAdmin,renderForestLogin,type ForestAdminModel } from '../lib/forest-admin-ui.js'
import { getMarketSnapshot } from './market.js'

const policy="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
const json=(res:VercelResponse,s:number,body:object)=>res.status(s).json(body)
const fail=(res:VercelResponse,status=403)=>json(res,status,{error:status===503?'잠시 후 다시 시도해 주세요.':'접근 권한이 없습니다.'})
const str=(v:unknown,n=300)=>typeof v==='string'?v.trim().slice(0,n):''
const idFormat=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
function form(req:VercelRequest):Record<string,unknown> {
 if (typeof req.body==='string') return Object.fromEntries(new URLSearchParams(req.body))
 return req.body&&typeof req.body==='object'&&!Array.isArray(req.body)?req.body:{}
}
const dateString=(row:Record<string,unknown>)=>Object.fromEntries(Object.entries(row).map(([k,v])=>[k,v instanceof Date?v.toISOString():v]))
let marketChecked:Awaited<ReturnType<typeof getMarketSnapshot>>|null=null, marketAt=0
async function checkMarket(){
 if(Date.now()-marketAt>60000){
  marketAt=Date.now()
  marketChecked=await getMarketSnapshot('KOSPI').catch(()=>null)
 }
 return {marketUpdatedAt:marketChecked?.fetchedAt,marketStatus:marketChecked?.dataStatus??'확인 실패',apiStatus:!marketChecked?'최근 점검 실패':marketChecked.stale?'최근 정상 데이터 사용 중':'최근 점검 성공 · 누적 호출·오류 수 미연동'}
}
const plans=()=>Object.fromEntries(Object.entries(PLANS).map(([p,v])=>[p,{...v,url:purchaseUrl(process.env['FOREST_LITTLY_'+p.toUpperCase()+'_URL'])}]))
const salesReady=()=>ledgerEnabled()&&Object.values(plans()).every(x=>x.url)
const supportContact=()=>{
 const email=str(process.env.FOREST_SUPPORT_EMAIL,254)
 return /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)?{contactEmail:email}:{}
}
async function dashboard(who:{email:string;hash:string},cfg:NonNullable<ReturnType<typeof config>>, req:VercelRequest){
 const sql=db()
 const [[result],metrics,status]=await Promise.all([
  sql`select jsonb_build_object(
    'flags',(select to_jsonb(f) from (select login_open as "loginOpen",sales_open as "salesOpen",test_mode as "testMode" from stock_forest.settings where singleton) f),
    'grants', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select id,email,plan,expires_at,created_at,source,case when revoked_at is not null then 'revoked' when expires_at<=now() then 'expired' else 'active' end status from stock_forest.grants order by created_at desc limit 100) widget),
    'orders', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select id,email,plan,amount,status,paid_at from stock_forest.orders order by paid_at desc limit 100) widget),
    'requests', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select id,email,created_at,symbol,animal,reason,status,note from stock_forest.requests order by created_at desc limit 100) widget),
    'notices', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select id,title,body,created_at from stock_forest.notices order by created_at desc limit 100) widget),
    'audit', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select action,created_at from stock_forest.audit order by id desc limit 60) widget),
    'counts', (select to_jsonb(widget) from (with dates as (
    select date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' as today,
           date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul' as this_month
   )
   select (select count(*)::integer from stock_forest.members) members,
    (select count(distinct email)::integer from stock_forest.grants) "all",
    (select count(distinct g.email)::integer from stock_forest.grants g left join stock_forest.orders o on o.id=g.order_id
       where g.revoked_at is null and g.starts_at<=now() and g.expires_at>now() and (g.source='manual' or(o.status='paid' and o.checked_at>now()-interval '10 minutes'))) active,
    count(*) filter(where status='paid' and plan='monthly')::integer monthly,
    count(*) filter(where status='paid' and plan='annual')::integer annual,
    count(*) filter(where status='refunded')::integer refunds,
    count(distinct o.email) filter(where o.status='paid' and m.sub is not null)::integer converted,
    coalesce(sum(amount) filter(where status='paid' and paid_at>=today),0)::float "todayGross",
    coalesce(sum(amount) filter(where status='paid' and paid_at>=this_month),0)::float "monthGross",
    coalesce(sum(amount) filter(where status='paid'),0)::float "lifeGross"
    from stock_forest.orders o cross join dates left join stock_forest.members m on m.email=o.email) widget),
    'expiring', (select coalesce(jsonb_agg(widget),'[]'::jsonb) from (select g.email, (array_agg(g.plan order by g.expires_at desc))[1] as plan, max(g.expires_at) as expires_at from stock_forest.grants g left join stock_forest.orders o on o.id=g.order_id
     where g.revoked_at is null and g.starts_at<=now() and g.expires_at>now() and (g.source='manual' or(o.status='paid' and o.checked_at>now()-interval '10 minutes'))
     group by g.email having max(g.expires_at)<=now()+interval '7 days' order by max(g.expires_at) limit 100) widget)
  ) as snapshot`,
  timeLimit(getForestMetrics(),2200,'metrics_timeout').catch(()=>({traffic:{status:'error'},ads:{status:'error'}})),timeLimit(checkMarket(),1600,'market_timeout').catch(()=>({apiStatus:'최근 확인 지연'})),
 ])
 const v=result?.snapshot
 if(!v||!v.flags||!v.counts)throw Error('dashboard_snapshot')
 const {flags,grants,orders,requests,notices,audit,expiring,counts:row}=v as {
  flags:{loginOpen:boolean;salesOpen:boolean;testMode:boolean};grants:Record<string,unknown>[];orders:Record<string,unknown>[];
  requests:Record<string,unknown>[];notices:Record<string,unknown>[];audit:Record<string,unknown>[];
  expiring:Record<string,unknown>[];counts:Record<string,number>;
 }
 const model={account:{email:who.email},csrf:csrfFor(who.hash,cfg),settings:{...flags,releaseArmed:releaseArmed()},grants:grants.map(dateString),orders:orders.map(dateString),requests:requests.map(dateString),notices:notices.map(dateString),audit:audit.map(dateString),metrics,status,
  support:{members:row.members,all:row.all,active:row.active, ...(ledgerEnabled()?row:{}),expiring:expiring.map(dateString), conversion:ledgerEnabled()&&row.members>0 ? Number(row.converted)/Number(row.members)*100:null},ledgerReady:ledgerEnabled(),
  catalogLinks:{monthly:littlyAdminUrl(process.env.FOREST_LITTLY_ADMIN_MONTHLY_URL),annual:littlyAdminUrl(process.env.FOREST_LITTLY_ADMIN_ANNUAL_URL),test:littlyAdminUrl(process.env.FOREST_LITTLY_ADMIN_TEST_URL)},
  message:req.query.saved==='1'?'변경사항을 저장했습니다.':req.query.saved==='error'?'변경하지 못했습니다. 입력값과 연결 상태를 확인하세요.':undefined,
 } as unknown as ForestAdminModel
 return renderForestAdmin(model)
}
export default function handler(req:VercelRequest,res:VercelResponse) {return withForestDb(()=>handle(req,res))}
async function handle(req:VercelRequest,res:VercelResponse) {
 res.setHeader('Cache-Control','private, no-store, max-age=0')
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',policy)
 if(req.method!=='GET'&&req.method!=='POST')return fail(res,405)
 const action=typeof req.query.action==='string'?req.query.action:'admin'
 const cfg=config()
 try {
  if(req.method==='POST'&&action==='visit'){
   if(process.env.FOREST_VISITOR_LEDGER!=='true'||!cfg||req.headers.host!==new URL(cfg.url).host||req.headers.origin!==cfg.url||
    !/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')||Number(req.headers['content-length']??0)>1024)return fail(res)
   if(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return fail(res)
   const visit=forestPageView(req.body,cfg.key)
   if(!visit)return fail(res,400)
   await recordForestPageView(visit)
   return res.status(204).send('')
  }

  if(req.method==='GET'&&action==='status'){
   if(!cfg||(!hasSession(req)&&!releaseArmed()))return json(res,200,{active:false,...supportContact()})
   try {
    const who=await account(req)
    const tester=!!who&&isForestTester(who.email)
    const flags=who?.admin||tester||releaseArmed()?await settings():null
    const publicLogin=releaseArmed()&&flags?.loginOpen&&!flags.testMode
    const pilot=tester&&flags?.testMode
    if(!who||(!who.admin&&!pilot&&!publicLogin))return json(res,200,{active:false,login:!!publicLogin,...supportContact()})
    if(who.admin&&!flags?.testMode&&!publicLogin)return json(res,200,{active:false,admin:true})
    if(ledgerEnabled())await reconcile().catch(()=>null)
    const support=await supportFor(who.email)
    const canBuy=releaseArmed()&&flags?.salesOpen&&!flags.testMode&&salesReady()
    return json(res,200,{...support,member:true,admin:who.admin,showFeed:true,...supportContact(),
      plans:canBuy?plans():null,csrf:csrfFor(who.hash,cfg)})
   } catch {return json(res,503,{active:false})}
  }
  if(!cfg)return fail(res,503)
  if(req.headers.host!==new URL(cfg.url).host)return fail(res)
  if(req.method==='GET'&&action==='login'){
   if(req.query.from==='test'){
    if(!forestTesterConfigured()||!(await settings()).testMode)return fail(res)
   } else if(req.query.from==='public'){
    if(!releaseArmed())return fail(res)
    const s=await settings();if(!s.loginOpen||s.testMode)return fail(res)
   } 
   return begin(req,res,cfg)
  }
  if(req.method==='GET'&&action==='callback')return finish(req,res,cfg)
  const who=await timeLimit(account(req),11000,'account_timeout')
  if(req.method==='GET'){
   if(action!=='admin')return fail(res)
   // Under no-referrer, standard browser form navigation POSTs may serialize Origin as null.
   // Keep exact-Origin/CSRF enforcement, but let this same-origin document send its actual origin.
   res.setHeader('Referrer-Policy','same-origin')
   res.setHeader('Content-Type','text/html; charset=utf-8')
   if(!who)return res.status(401).send(renderForestLogin(req.query.from==='google'))
   if(!who.admin)return fail(res)
   try {return res.status(200).send(await timeLimit(dashboard(who,cfg,req),6200,'dashboard_timeout'))}
   catch(err){
    console.warn('Forest dashboard read did not finish',err instanceof Error && err.message==='dashboard_timeout'?'timeout':'read_error')
    return res.status(503).send('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>관리사무소 조회 지연</title></head><body style="font-family:system-ui;padding:2rem"><h1>관리사무소 자료를 불러오지 못했어요</h1><p>로그인 상태는 유지돼요. 잠시 뒤 다시 열어 주세요.</p><a href="/admin">관리사무소 다시 열기</a></body></html>')
   }
  }
  if(action!=='admin'||!who || req.headers.origin!==cfg.url||!/^application\/x-www-form-urlencoded(?:;|$)/.test(req.headers['content-type']??'')||Number(req.headers['content-length']??0)>8192)return fail(res)
  const input=form(req), op=str(input.action,30)
  if(!secretMatch(str(input.csrf,512),csrfFor(who.hash,cfg)))return fail(res)
  if(op==='logout'){await logout(res,who.hash);return res.redirect(303,who.admin?'/admin':'/')}
  if(!who.admin)return fail(res)
  const id=str(input.id,60), email=emailKey(input.email), plan=input.plan
  try {
   if(op==='reconcile') {
    await reconcile(true)
    await db()`insert into stock_forest.audit(actor,action,target) values(${who.email},${op},'littly')`
    return res.redirect(303,'/admin?saved=1')
   }
   await db().begin(async sql=>{
    let target=''
    if(op==='settings'){
     const t=input.testMode==='1', l=releaseArmed()&&input.loginOpen==='1', s=releaseArmed()&&input.salesOpen==='1'
     if(s&&(!l||t||!salesReady()))throw Error('release_closed')
     await sql`update stock_forest.settings set login_open=${l},sales_open=${s},test_mode=${t} where singleton`
     target=[l,s,t].map(Number).join('/')
    } else if(op==='grant'){
     if(!validEmail(email)||!isPlan(plan)||(!releaseArmed()&&!isAdmin(email)))throw Error('grant_invalid')
     const date=str(input.expires,11), now=new Date(), until=date?checkedDate(date):expires(now,plan)
     if(!until||+until<=+now||+until>+now+366*86400000)throw Error('grant_date')
     const [r]=await sql`insert into stock_forest.grants(email,plan,starts_at,expires_at,source)
       values(${email},${plan},${now},${until},'manual') returning id`
     target=String(r!.id)
    } else if(op==='revoke'&&idFormat.test(id)){
     const r=await sql`update stock_forest.grants set revoked_at=now() where id=${id} and revoked_at is null returning id`
     if(!r.length){
      const [existing]=await sql`select id from stock_forest.grants where id=${id} and revoked_at is not null`
      if(!existing)throw Error('not_found')
      return // Already revoked; do not change the timestamp or append another audit entry.
     }
     target=id
    } else if(op==='expiry'&&idFormat.test(id)){
     const until=checkedDate(str(input.expires,11))
     if(!until||+until>Date.now()+366*86400000)throw Error('expiry_invalid')
     const r=await sql`update stock_forest.grants set expires_at=${until} where id=${id} and starts_at<${until} and revoked_at is null and source='manual' returning id`
     if(!r.length)throw Error('not_found');target=id
    } else if(op==='request'&&idFormat.test(id)){
     const s=str(input.status,20);if(!['received','reviewing','planned','done','hold'].includes(s))throw Error('request_invalid')
     const r=await sql`update stock_forest.requests set status=${s},note=${str(input.note,1000)} where id=${id} returning id`
     if(!r.length)throw Error('not_found');target=id
    } else if(op==='notice'){
     const title=str(input.title,120),body=str(input.body,4000);if(!title||!body)throw Error('notice_invalid')
     const [r]=await sql`insert into stock_forest.notices(title,body) values(${title},${body}) returning id`
     target=String(r!.id)
    } else if(op==='notice-delete'&&idFormat.test(id)){
     const r=await sql`delete from stock_forest.notices where id=${id} returning id`; if(!r.length)throw Error('not_found');target=id
    } else throw Error('action_invalid')
    await sql`insert into stock_forest.audit(actor,action,target) values(${who.email},${op},${target})`
   })
   return res.redirect(303,'/admin?saved=1')
  } catch {return res.redirect(303,'/admin?saved=error')}
 } catch (err){if(action==='admin')console.warn('Forest admin request failed',err instanceof Error && err.message==='account_timeout'?'session_lookup_timeout':'database_or_runtime');return fail(res,503)}
}
