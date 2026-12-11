import type { VercelRequest,VercelResponse } from '@vercel/node'
import { digest,emailKey,isAdmin,isForestTester,open,random,releaseArmed,seal,validEmail } from './forest-core.js'
import { db,readyDb,settings } from './forest-db.js'

const sessions='__Host-forest-session', flowCookie='__Host-forest-oauth'
export function config(){
 const url=(process.env.FOREST_ORIGIN ?? (process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_URL ? "https://"+process.env.VERCEL_URL : "")), authUrl=process.env.FOREST_SUPABASE_URL, publicKey=process.env.FOREST_SUPABASE_PUBLISHABLE_KEY, key=process.env.FOREST_SIGNING_KEY
 if(!url||!authUrl||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(authUrl)||!publicKey||!key||key.length<43||!process.env.FOREST_ADMIN_EMAILS?.split(',').some(e=>validEmail(emailKey(e)))||!process.env.FOREST_DATABASE_URL)return null
 try {const u=new URL(url);if(u.origin!==url||u.protocol!=='https:'||!(u.hostname==='stock.chatgpts.kr'||(process.env.VERCEL_ENV!=='production'&&u.hostname.endsWith('.vercel.app'))))return null} catch{return null}
 return {url,authUrl,publicKey,key,callback:url+'/auth/callback'}
}
function cookie(req:VercelRequest,name:string) {
 const matches=(req.headers.cookie??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='))
 return matches.length===1 ? matches[0].slice(name.length+1) : ''
}
const setCookie=(name:string,value:string,age:number)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age
type Flow={verifier:string;until:number;admin:boolean;pilot?:boolean;gift?:boolean}
export function begin(req:VercelRequest,res:VercelResponse,cfg:NonNullable<ReturnType<typeof config>>){
 const f:Flow={verifier:random(),until:Date.now()+600000,admin:req.query.from!=='public'&&req.query.from!=='test',pilot:req.query.from==='test',gift:req.query.from==='public'&&req.query.return==='gift'}
 res.setHeader('Set-Cookie',setCookie(flowCookie,seal(f,cfg.key),600))
 const q=new URLSearchParams({provider:'google',redirect_to:cfg.callback,code_challenge:digest(f.verifier),code_challenge_method:'s256',prompt:'select_account'})
 return res.redirect(303,cfg.authUrl+'/auth/v1/authorize?'+q)
}
export async function finish(req:VercelRequest,res:VercelResponse,cfg:NonNullable<ReturnType<typeof config>>) {
 const f=open<Flow>(cookie(req,flowCookie),cfg.key)
 res.setHeader('Set-Cookie',setCookie(flowCookie,'',0))
 if(!f||f.until<Date.now()||typeof req.query.code!=='string'||!req.query.code||req.query.code.length>2048) return res.status(403).send('로그인을 완료하지 못했습니다.')
 const token=await fetch(cfg.authUrl+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{apikey:cfg.publicKey,'Content-Type':'application/json'},body:JSON.stringify({auth_code:req.query.code,code_verifier:f.verifier}),signal:AbortSignal.timeout(5000)})
 if(!token.ok)return res.status(403).send('로그인을 완료하지 못했습니다.')
 const t:{access_token?:unknown}=await token.json()
 if(typeof t.access_token!=='string')return res.status(403).send('로그인을 완료하지 못했습니다.')
 const verified=await fetch(cfg.authUrl+'/auth/v1/user',{headers:{apikey:cfg.publicKey,Authorization:'Bearer '+t.access_token},signal:AbortSignal.timeout(4500)})
 if(!verified.ok)return res.status(403).send('로그인을 완료하지 못했습니다.')
 const user:{id?:string;email?:string;email_confirmed_at?:string;identities?:Array<{provider:string; identity_data?:{email?:string;email_verified?:boolean}}>}=await verified.json()
 const email=emailKey(user.email)
 if(!user.id||!user.email_confirmed_at||!validEmail(email)||!user.identities?.some(i=>i.provider==='google'&&i.identity_data?.email_verified===true&&emailKey(i.identity_data.email)===email))return res.status(403).send('로그인을 완료하지 못했습니다.')
 if(f.pilot) {
  if(!isForestTester(email)||!(await settings()).testMode)return res.status(403).send('접근 권한이 없습니다.')
 } else if(!isAdmin(email)) {
  if(f.admin||!releaseArmed())return res.status(403).send('접근 권한이 없습니다.')
  const s=await settings()
  if(!s.loginOpen||s.testMode)return res.status(403).send('접근 권한이 없습니다.')
 }
 const live=await readyDb(), id=random(), hash=digest(id)
 await live.begin(async sql=>{
  await sql`insert into stock_forest.members(sub,email) values(${user.id!},${email}) on conflict(sub) do update set email=excluded.email`
  await sql`delete from stock_forest.sessions where sub=${user.id!} and expires_at<=now()`
  await sql`insert into stock_forest.sessions(hash,sub,expires_at) values(${hash},${user.id!},now()+interval '8 hours')`
 })
 return completeForestLogin(res,id,f.admin,f.gift===true)
}
// Commit the first-party session before leaving the cross-site OAuth callback.
export function completeForestLogin(res:VercelResponse,id:string,admin:boolean,gift=false) {
 const dest=admin?'/admin?from=google':gift?'/?panel=gift':'/'
 res.setHeader('Set-Cookie',setCookie(sessions,id,28800))
 res.setHeader('Content-Type','text/html; charset=utf-8')
 return res.status(200).send('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="1;url='+dest+'"><title>증권의 숲 로그인 완료</title></head><body style="font-family:system-ui;padding:2rem"><h1>Google 로그인을 완료했어요</h1><p><a href="'+dest+'">'+(admin?'관리사무소 열기':'증권의 숲 열기')+'</a></p></body></html>')
}
export function hasSession(req:VercelRequest) { return /^[\w-]{43}$/.test(cookie(req,sessions)) }
export async function account(req:VercelRequest) {
 if(!hasSession(req))return null
 const hash=digest(cookie(req,sessions))
 const [row]=await (await readyDb())`select m.email from stock_forest.sessions s join stock_forest.members m on s.sub=m.sub where s.hash=${hash} and s.expires_at>now()`
 return row&&typeof row.email==='string'?{ email:row.email,hash,admin:isAdmin(row.email)}:null
}
export function csrfFor(hash:string,cfg:NonNullable<ReturnType<typeof config>>) { return seal(hash,cfg.key) }
export async function logout(res:VercelResponse,hash:string) {
 await db()`delete from stock_forest.sessions where hash=${hash}`
 res.setHeader('Set-Cookie',setCookie(sessions,'',0))
}
