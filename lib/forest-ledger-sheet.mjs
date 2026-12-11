import { createPrivateKey,createSign } from 'node:crypto'

const columns=['B','C','G','J','N','R','S']

export function forestLedgerKey(raw,client) {
 if(typeof raw!=='string'||!raw.trim())throw Error('ledger_key_missing')
 let value=raw.trim().replace(/,$/,'')
 if(!value.startsWith('-----BEGIN ')&&value.includes('"private_key"')&&!value.startsWith('{'))value='{'+value+'}'
 if(/^[{"]/.test(value)) {
  try {
   const parsed=JSON.parse(value)
   if(typeof parsed==='object'&&parsed?.client_email&&parsed.client_email!==client) throw Error('ledger_key_account')
   value=typeof parsed==='string'?parsed:parsed?.private_key
  } catch(e) {
   if(e.message==='ledger_key_account')throw e
   throw Error('ledger_key_format')
  }
 }
 if(typeof value!=='string')throw Error('ledger_key_format')
 value=value.replace(/\\r\\n|\\n/g,'\n').trim()
 if(!/^-----BEGIN (?:RSA )?PRIVATE KEY-----\s+/.test(value)||!/\s+-----END (?:RSA )?PRIVATE KEY-----$/.test(value))throw Error('ledger_key_format')
 try {
  const decoded=createPrivateKey(value)
  if(decoded.asymmetricKeyType!=='rsa')throw Error()
  return decoded
 } catch {throw Error('ledger_key_format')}
}

export async function readForestLedger({sheet,tab,client,key}) {
 if(!sheet||!tab||!client)throw Error('ledger_config_missing')
 const material=forestLedgerKey(key,client)
 const endpoint='https://oauth2.googleapis.com/token', now=Math.floor(Date.now()/1000)
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const claim=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:client,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:endpoint,iat:now,exp:now+300})
 const signature=createSign('RSA-SHA256').update(claim).end().sign(material,'base64url')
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
