import { readForestLedger } from '../lib/forest-ledger-sheet.mjs'
if(process.env.FOREST_LEDGER_VERIFY_BUILD==='true') {
 try {
  const e=process.env
  const rows=await readForestLedger({sheet:e.FOREST_SHEET_ID,tab:e.FOREST_SHEET_TAB,client:e.FOREST_LEDGER_CLIENT,key:e.FOREST_LEDGER_KEY})
  const header=rows[0]??[]
  const expected=['주문번호(주문일시)','분류','이메일','상품명','요청사항','총 결제 금액','정산 여부']
  if(!expected.every((h,i)=>header[i]===h))throw Error('ledger_headers')
  const found=rows.slice(1).filter(r=>/^(\[테스트\] 월간 사료 후원권 \(30일·0원\)|\[테스트\] 연간 사료 후원권 \(365일·0원\))$/.test(String(r[3]))&&Number(r[5])===0&&/\s결제 취소$/.test(String(r[6]))).length
  console.log('[forest-ledger] READ_OK canceled_test_rows='+found)
 } catch(err) {
  const msg=err instanceof Error?err.message:''
  console.log('[forest-ledger] READ_UNVERIFIED '+(/^ledger_[a-z_]+(?:_\d{3})?$/.test(msg)?msg:'authentication_or_transport'))
 }
}
