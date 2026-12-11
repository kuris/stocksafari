import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const PLANS = {
  monthly: { title: '월간 사료 후원권', amount: 1000, days: 30 },
  annual: { title: '연간 사료 후원권', amount: 3650, days: 365 },
} as const
export type Plan = keyof typeof PLANS
export const isPlan = (p: unknown): p is Plan => p === 'monthly' || p === 'annual'
export const emailKey = (s: unknown) => typeof s === 'string' ? s.trim().toLowerCase() : ''
export const validEmail = (s: string) => s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)
export const random = () => randomBytes(32).toString('base64url')
export const digest = (s: string) => createHash('sha256').update(s).digest('base64url')
export const secretMatch = (a: string, b: string) => a.length === b.length && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b))
export const expires = (start: Date, plan: Plan) => new Date(start.valueOf() + PLANS[plan].days * 86400000)
export const releaseArmed = () => process.env.FOREST_PUBLIC_RELEASE === 'true'
export const isAdmin = (email: string) => validEmail(emailKey(email)) && (process.env.FOREST_ADMIN_EMAILS ?? '').split(',').some(e => emailKey(e) === emailKey(email))
export const forestTesterConfigured = (now=Date.now()) =>
  Date.parse(process.env.FOREST_TESTER_UNTIL??'')>now &&
  (process.env.FOREST_TESTER_EMAILS??'').split(',').some(e=>validEmail(emailKey(e)))
export function isForestTester(email:string,now=Date.now()){
  const normalized=emailKey(email)
  return !isAdmin(normalized)&&validEmail(normalized)&&forestTesterConfigured(now)&&
    (process.env.FOREST_TESTER_EMAILS??'').split(',').some(e=>emailKey(e)===normalized)
}
export const purchaseUrl = (s: string|undefined) => {
  try {
    const u = new URL(s ?? '')
    if (u.protocol === 'https:' && u.hostname === 'litt.ly' && !u.username && !u.password && !u.port && /^\/[\w.-]+\/sale\/[\w-]+\/?$/.test(u.pathname) && !u.search && !u.hash) return u.href
  } catch {}
  return null
}
export function seal<T>(contents:T,key:string) {
  const data=Buffer.from(JSON.stringify(contents)).toString('base64url')
  return data+'.'+createHmac('sha256',key).update(data).digest('base64url')
}
export function open<T>(raw:string,key:string):T|null {
  if (raw.length>2048 || !/^[\w-]+\.[\w-]{43}$/.test(raw)) return null
  const [data, mac] = raw.split('.')
  if (!secretMatch(mac,createHmac('sha256',key).update(data).digest('base64url'))) return null
  try{return JSON.parse(Buffer.from(data,'base64url').toString()) as T}catch{return null}
}
export function checkedDate(s:string):Date|null {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null
  const day = new Date(s+'T00:00:00Z')
  if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==s) return null
  return new Date(+day + 15*3600000) // inclusive through the chosen calendar date (KST)
}

export function timeLimit<T>(operation:PromiseLike<T>,ms:number,step:string):Promise<T>{
 let timer:ReturnType<typeof setTimeout>
 return Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error(step)),ms)})]).finally(()=>clearTimeout(timer))
}

export function littlyAdminUrl(value:unknown):string|null {
 if(typeof value!=='string')return null
 const direct=purchaseUrl(value)
 if(direct)return direct
 try {
  const u=new URL(value)
  if(u.protocol==='https:'&&u.hostname==='app.litt.ly'&&!u.username&&!u.password&&!u.port
    &&/^\/(?:page|sales?|manage|management|product|products|order|orders)(?:\/[\w.-]+)*\/?$/.test(u.pathname)
    &&[...u.searchParams].every(([k,v])=>/^(?:id|productId|saleId|blockId|tab|type|product|sale|block|pageId|section)$/.test(k)&&/^[\w.-]{1,100}$/.test(v))&&!u.hash)return u.href
 }catch{}
 return null
}
