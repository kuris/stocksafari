import postgres from 'postgres'
import {timeLimit} from './forest-core.js'
import { X509Certificate } from 'node:crypto'
type Sql = ReturnType<typeof postgres>
let client:Sql|undefined, resolving:Promise<Sql>|undefined
export function db() {
 if(!client)throw Error('db_unavailable')
 return client
}
function endpoints(configured:string):string[] {
 const u=new URL(configured)
 if(!/^aws-[01]-ap-northeast-2\.pooler\.supabase\.com$/.test(u.hostname))return [configured]
 // The managed Supavisor pooler allocates Seoul projects to aws-0 or aws-1.
 const alt=new URL(u);alt.hostname=u.hostname.replace(/^aws-([01])-/,(_,n)=>'aws-'+(n==='0'?'1':'0')+'-')
 return [configured,alt.href]
}
let cachedCa:string|undefined
async function trustedSupabaseCa(){
 if(cachedCa)return cachedCa
 // Supabase publishes this trust anchor for all managed shared poolers. The fetch uses normal HTTPS verification.
 const res=await fetch('https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt',{redirect:'error',signal:AbortSignal.timeout(4500)})
 if(!res.ok)throw Error('ca_unavailable')
 const pem=await res.text()
 const cert=new X509Certificate(pem)
 if(!cert.ca||!cert.checkIssued(cert)||!cert.verify(cert.publicKey))throw Error('ca_invalid')
 return cachedCa=pem
}
export async function readyDb():Promise<Sql> {
 if(client)return client
 const configured=process.env.FOREST_DATABASE_URL
 if(!configured)throw Error('db_unconfigured')
 if(!resolving)resolving=(async()=>{
  const ca=await trustedSupabaseCa().catch(()=>{console.warn('Forest database CA download failed'); throw Error('ca_unavailable')})
  const choices=endpoints(configured).map(url=>postgres(url,{max:2,idle_timeout:15,connect_timeout:4,prepare:false,ssl:{ca,rejectUnauthorized:true,servername:new URL(url).hostname}}))
  try {
   const winner=await timeLimit(Promise.any(choices.map(async sql=>{await sql`select singleton from stock_forest.settings where singleton`;return sql})),5500,'pooler_timeout')
   client=winner
   return winner
  } catch (e) {
   const safeCode=(v:unknown)=>typeof v==='string'&&/^[A-Z0-9_]{2,32}$/.test(v)?v:'UNKNOWN'
   const codes=e instanceof AggregateError?e.errors.map(x=>safeCode(x?.code)):[]
   console.warn('Forest database preflight failed: '+codes.join(','))
   throw Error('db_unavailable')
  } finally {for(const sql of choices)if(sql!==client)void sql.end({timeout:0}).catch(()=>{})}
 })().finally(()=>{resolving=undefined})
 return resolving
}
export async function settings() {
 const [s]=await (await readyDb())`select login_open as "loginOpen",sales_open as "salesOpen",test_mode as "testMode" from stock_forest.settings where singleton`
 return {loginOpen:s?.loginOpen===true,salesOpen:s?.salesOpen===true,testMode:s?.testMode!==false}
}
export async function supportFor(email:string) {
 const [r]=await (await readyDb())`select max(g.expires_at) filter(where g.revoked_at is null and g.starts_at<=now() and g.expires_at>now() and (g.source='manual' or (o.status='paid' and o.checked_at>now()-interval '10 minutes'))) as expiry,
   coalesce(bool_or(g.expires_at<=now() or g.revoked_at is not null),false) as expired,
   coalesce(bool_or(o.status='refunded'),false) as refunded from stock_forest.grants g left join stock_forest.orders o on o.id=g.order_id where g.email=${email}`
 return {active:!!r?.expiry, expiresAt:r?.expiry??null, expired:r?.expired===true||r?.refunded===true}
}
