import { createSign } from 'node:crypto'

const columns=['B','C','G','J','N','R','S']

export async function readForestLedger({sheet,tab,client,key}) {
 const endpoint='https://oauth2.googleapis.com/token', now=Math.floor(Date.now()/1000)
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const claim=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:client,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:endpoint,iat:now,exp:now+300})
 const signature=createSign('RSA-SHA256').update(claim).end().sign(key.replace(/\\n/g,'\n'),'base64url')
 const token=await fetch(endpoint,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:claim+'.'+signature}),signal:AbortSignal.timeout(4500)})
 if(!token.ok)throw Error('ledger_auth_'+token.status)
 const {access_token}=await token.json()
 if(typeof access_token!=='string')throw Error('ledger_auth')
 const q=new URLSearchParams({valueRenderOption:'FORMATTED_VALUE',majorDimension:'COLUMNS'})
 for(const col of columns)q.append('ranges',"'"+tab.replace(/'/g,"''")+"'!"+col+"1:"+col)
 const report=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(sheet)+'/values:batchGet?'+q,{headers:{Authorization:'Bearer '+access_token},signal:AbortSignal.timeout(5000)})
 if(!report.ok)throw Error('ledger_read_'+report.status)
 const {valueRanges}=await report.json()
 if(!Array.isArray(valueRanges)||valueRanges.length!==columns.length)throw Error('ledger_ranges')
 const values=valueRanges.map(r=>r?.values?.[0])
 if(values.some(v=>!Array.isArray(v)))throw Error('ledger_ranges')
 const size=Math.max(...values.map(c=>c.length))
 if(size>=1001)throw Error('ledger_limit')
 return Array.from({length:size},(_,i)=>values.map(c=>c[i]??''))
}
