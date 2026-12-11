import { useEffect } from 'react'
import type { ActiveWorldId } from './worlds/worldRegistry'

let session:string|undefined
let latest:ActiveWorldId|undefined
const storageKey='forest_traffic_tab_v1'
export function useForestTraffic(world:ActiveWorldId) {
 useEffect(()=>{
  const nav=navigator as Navigator & {globalPrivacyControl?:boolean}
  if(nav.globalPrivacyControl||nav.doNotTrack==='1'||location.hostname!=='stock.chatgpts.kr')return
  const send=()=>{
   if(document.visibilityState!=='visible'||latest===world)return
   latest=world
   try {
    session??=sessionStorage.getItem(storageKey)??crypto.randomUUID()
    sessionStorage.setItem(storageKey,session)
   }catch{session??=crypto.randomUUID()}
   let referrer=''
   try{
    const host=new URL(document.referrer).hostname
    if(host!==location.hostname)referrer=host
   }catch{}
   const device=matchMedia('(max-width: 767px) and (pointer: coarse)').matches?'mobile':'desktop'
   void fetch('/api/forest?action=visit',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({event:crypto.randomUUID(),session,world,referrer,device}),keepalive:true}).catch(()=>null)
  }
  send()
  document.addEventListener('visibilitychange',send)
  return ()=>document.removeEventListener('visibilitychange',send)
 },[world])
}
