import { createSign } from 'node:crypto'
import { emailKey,expires,PLANS,validEmail,type Plan } from './forest-core.js'
import { db } from './forest-db.js'
const txt=(v:unknown)=>String(v??'').trim().normalize('NFC')
const cfg=()=>{
 const e=process.env
 return e.FOREST_SALES_LEDGER==='true' && e.FOREST_SHEET_ID && /^[\w-]{12,120}$/.test(e.FOREST_SHEET_ID) && e.FOREST_SHEET_TAB && e.FOREST_LEDGER_CLIENT && e.FOREST_LEDGER_KEY && e.FOREST_LEDGER_STATUS_HEADER && e.FOREST_LEDGER_PAID && e.FOREST_LEDGER_REFUNDED && e.FOREST_LEDGER_PAID!==e.FOREST_LEDGER_REFUNDED && e.FOREST_LEDGER_CATEGORY && Number.isFinite(Date.parse(e.FOREST_LEDGER_START??'')) ? {
 sheet:e.FOREST_SHEET_ID,tab:e.FOREST_SHEET_TAB,client:e.FOREST_LEDGER_CLIENT,key:e.FOREST_LEDGER_KEY,header:e.FOREST_LEDGER_STATUS_HEADER,paid:txt(e.FOREST_LEDGER_PAID),refunded:txt(e.FOREST_LEDGER_REFUNDED),category:txt(e.FOREST_LEDGER_CATEGORY),start:Date.parse(e.FOREST_LEDGER_START!)
 } : null
}
export const ledgerEnabled=()=>!!cfg()
type LedgerConfig=Pick<NonNullable<ReturnType<typeof cfg>>,'header'|'paid'|'refunded'|'category'|'start'>
const parseTimestamp=(v:string)=>{
 const m=v.match(/^(\d{10,24})(?=\s|\()\s*\(?((?:20)?\d\d)[.\/-]\s*(\d{1,2})[.\/-]\s*(\d{1,2})\s+(\d{1,2}):(\d\d)(?::(\d\d))?\)?$/)
 if(!m)return null
 const [,id,y,mo,d,h,min,sec='0']=m
 const a=[Number(y.length===2?'20'+y:y),+mo-1,+d,+h,+min,+sec] as const
 const check=new Date(Date.UTC(...a))
 if([check.getUTCFullYear(),check.getUTCMonth(),check.getUTCDate(),check.getUTCHours(),check.getUTCMinutes(),check.getUTCSeconds()].some((n,i)=>n!==a[i]))return null
 return {id,at:new Date(+check-9*3600000)}
}
// Littly's linked sheet prefixes settlement status with a Korean date.
// Do not match a substring or use a blank cell as proof of payment.
function ledgerStatus(value:unknown,cfg:LedgerConfig):'paid'|'refunded'|'held' {
 const raw=txt(value)
 if(raw===cfg.refunded)return 'refunded'
 if(raw===cfg.paid)return 'paid'
 if(cfg.header!=='정산 여부')return 'held'
 const m=raw.match(/^(20)?(\d{2})\.(\d{2})\.(\d{2})\(([일월화수목금토])\) (정산 예정|정산 완료|결제 취소)$/)
 if(!m)return 'held'
 const [,century,year,month,day,dow,label]=m
 const y=Number((century??'20')+year),date=new Date(Date.UTC(y,+month-1,+day))
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==+month-1||date.getUTCDate()!==+day||'일월화수목금토'[date.getUTCDay()]!==dow)return 'held'
 if(label==='결제 취소'&&cfg.refunded===label)return 'refunded'
 if(cfg.paid==='정산 예정'&&(label==='정산 예정'||label==='정산 완료'))return 'paid'
 return label===cfg.paid?'paid':'held'
}
type Order={id:string;email:string;plan:Plan;amount:number;at:Date;status:'paid'|'refunded'|'held';note:string}
export function parseLedger(values:unknown, config:LedgerConfig, now=Date.now()): Order[] {
 if(!Array.isArray(values)||!Array.isArray(values[0])||values.length>=1001)throw Error('ledger_invalid')
 const header=values[0].map(txt)
 const required=['주문번호(주문일시)','분류','이메일','상품명','총 결제 금액',config.header]
 if(new Set(required).size!==required.length||required.some(h=>header.filter(x=>x===h).length!==1))throw Error('ledger_headers')
 const [idc,cc,ec,pc,ac,sc]=required.map(h=>header.indexOf(h))
 const noteIndex=header.indexOf('비고')
 const records=new Map<string,Order[]>(), pending=new Set<string>()
 for(const row of values.slice(1)) {
  if(!Array.isArray(row))continue
  const plan=(Object.keys(PLANS) as Plan[]).find(k=>(k==='monthly'?'월간 사료 후원권 (30일)':'연간 사료 후원권 (365일)')===txt(row[pc]))
  const o=parseTimestamp(txt(row[idc]))
  if(!o||+o.at<config.start||+o.at>now)continue
  if(!plan||txt(row[cc])!==config.category)continue
  const email=emailKey(row[ec]), price=txt(row[ac]), status=ledgerStatus(row[sc],config)
  const amount=/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\s*(?:원|KRW))?$/.test(price)?Number(price.replace(/[,\s]|원|KRW/g,'')):NaN
  // If a provider ledger reports the net total after a full cancellation, a zero amount can only revoke.
  if(!validEmail(email)||(amount!==PLANS[plan].amount&&!(amount===0&&status==='refunded'))){pending.add(o.id);continue}
  const record={...o,email,plan,amount:PLANS[plan].amount,status,note:noteIndex>=0?txt(row[noteIndex]).slice(0,900):''} as const
  records.set(o.id,[...records.get(o.id)??[],record])
 }
 return [...records.values()].map(rows=>{
  const r=rows[0]
  if(pending.has(r.id)||rows.some(x=>x.email!==r.email||x.plan!==r.plan||+x.at!==+r.at))return {...r,status:'held'}
  return {...r,status:rows.some(x=>x.status==='refunded')?'refunded':rows.every(x=>x.status==='paid')?'paid':'held'}
 })
}
async function loadLedger() {
 const c=cfg();if(!c)throw Error('ledger_unconfigured')
 const endpoint='https://oauth2.googleapis.com/token', now=Math.floor(Date.now()/1000)
 const encode=(o:object)=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const jwt=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:c.client,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:endpoint,iat:now,exp:now+300})
 const signature=createSign('RSA-SHA256').update(jwt).end().sign(c.key.replace(/\\n/g,'\n'),'base64url')
 const token=await fetch(endpoint,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+signature}),signal:AbortSignal.timeout(3500)})
 if(!token.ok)throw Error('ledger_auth')
 const {access_token}=await token.json();if(typeof access_token!=='string')throw Error('ledger_auth')
 const range=encodeURIComponent("'"+c.tab.replace(/'/g,"''")+"'!A1:AZ1001")
 const report=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+c.sheet+'/values/'+range+'?valueRenderOption=FORMATTED_VALUE',{headers:{Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(3500)})
 if(!report.ok)throw Error('ledger_read')
 const {values}=await report.json()
 return parseLedger(values,c)
}
let last=0, job:Promise<number>|undefined
export async function reconcile(force=false) {
 if(!ledgerEnabled())throw Error('ledger_unconfigured')
 if(!force&&last>Date.now()-120000)return 0
 if(job)return job
 job=(async()=>{
  // Take timestamp BEFORE external read: an older parallel snapshot cannot overwrite a newer refund.
  const asOf=new Date(), orders=await loadLedger()
  await db().begin(async sql=>{
   for(const o of orders) {
    const [saved]=await sql`insert into stock_forest.orders(id,email,plan,amount,status,paid_at,checked_at)
       values(${o.id},${o.email},${o.plan},${o.amount},${o.status},${o.at},${asOf})
       on conflict(id) do update set status=case when stock_forest.orders.status='refunded' then 'refunded'
         when stock_forest.orders.email<>excluded.email or stock_forest.orders.plan<>excluded.plan or stock_forest.orders.paid_at<>excluded.paid_at then 'held' else excluded.status end,
         checked_at=excluded.checked_at where stock_forest.orders.checked_at<=excluded.checked_at returning status`
    if(saved?.status==='refunded') await sql`update stock_forest.grants set revoked_at=coalesce(revoked_at,now()) where order_id=${o.id}`
    if(saved?.status!=='paid')continue
    await sql`insert into stock_forest.grants(email,plan,starts_at,expires_at,source,order_id)
      values(${o.email},${o.plan},${o.at},${expires(o.at,o.plan)},'littly',${o.id}) on conflict(order_id) do nothing`
    const text=(re:RegExp,n:number)=>o.note.match(re)?.[1]?.trim().slice(0,n)??''
    const symbol=text(/(?:^|\n)희망 종목\s*[:：]\s*([^\n]+)/,80)
    const animal=text(/(?:^|\n)희망 동물\s*[:：]\s*([^\n]+)/,80)
    const reason=text(/(?:^|\n)신청 사유\s*[:：]\s*([^\n]+)/,400)
    if(symbol&&animal)await sql`insert into stock_forest.requests(email,order_id,symbol,animal,reason) values(${o.email},${o.id},${symbol},${animal},${reason}) on conflict(order_id) do nothing`
   }
  })
  last=Date.now()
  return orders.length
 })().finally(()=>{job=undefined})
 return job
}
