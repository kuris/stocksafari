import {useEffect,useState} from 'react'
type Pass = {title:string;amount:number;days:number;url:string}
export type ForestSupport={active:boolean;member?:boolean;admin?:boolean;login?:boolean;showFeed?:boolean;expired?:boolean;expiresAt?:string|null;csrf?:string;contactEmail?:string;plans?:Record<string,Pass>|null}
let adStarted=false
function startAds(){
 if(adStarted)return
 adStarted=true
 const script=document.createElement('script')
 script.async=true
 script.crossOrigin='anonymous'
 script.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3321070604000141'
 document.head.append(script)
}
export function useForestSupport(){
 const [access,setAccess]=useState<ForestSupport|null>(null)
 useEffect(()=>{
  let alive=true, running=false, watch=false, delay:number|undefined
  const load=async()=>{
   if(running||!alive)return
   running=true
   try{
    const r=await fetch('/api/forest?action=status',{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(3500)})
    if(!r.ok)throw Error('membership_unavailable')
    const next:ForestSupport=await r.json()
    if(!alive)return
    // A loaded Auto Ads script cannot be reliably unloaded; restart with the now-valid entitlement.
    watch=next.member===true
    if(next.active&&adStarted){location.reload();return}
    if(!next.active)startAds()
    setAccess(next)
    if(next.active&&next.expiresAt){
     clearTimeout(delay)
     delay=window.setTimeout(load,Math.max(500,Math.min(2147483647,Date.parse(next.expiresAt)-Date.now()+1200)))
    }
   }catch {
    if(!alive)return
    setAccess(prev=>{
     if(prev?.active&&(!prev.expiresAt||Date.parse(prev.expiresAt)>Date.now()))return prev
     startAds()
     return prev ? {...prev,active:false,expired:prev.expired||prev.active} : {active:false}
    })
   }finally{running=false}
  }
  void load()
  const refresh=()=>{if(!document.hidden)void load()}
  const interval=window.setInterval(()=>{if(watch)refresh()},60000)
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  return ()=>{alive=false;clearInterval(interval);clearTimeout(delay);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('pageshow',refresh)}
 },[])
 return access
}
