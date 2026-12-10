import postgres from 'postgres'
let client:ReturnType<typeof postgres>|undefined
export function db() {
 const url=process.env.FOREST_DATABASE_URL
 if(!url) throw Error('db_unconfigured')
 return client ??= postgres(url,{max:2, idle_timeout:15, connect_timeout:5, prepare:false, ssl:{rejectUnauthorized:true}})
}
export async function settings() {
 const [s]=await db()`select login_open as "loginOpen",sales_open as "salesOpen",test_mode as "testMode" from stock_forest.settings where singleton`
 return {loginOpen:s?.loginOpen===true,salesOpen:s?.salesOpen===true,testMode:s?.testMode!==false}
}
export async function supportFor(email:string) {
 const [r]=await db()`select max(g.expires_at) filter(where g.revoked_at is null and g.starts_at<=now() and g.expires_at>now() and (g.source='manual' or (o.status='paid' and o.checked_at>now()-interval '10 minutes'))) as expiry,
   coalesce(bool_or(g.expires_at<=now() or g.revoked_at is not null),false) as expired,
   coalesce(bool_or(o.status='refunded'),false) as refunded from stock_forest.grants g left join stock_forest.orders o on o.id=g.order_id where g.email=${email}`
 return {active:!!r?.expiry, expiresAt:r?.expiry??null, expired:r?.expired===true||r?.refunded===true}
}
