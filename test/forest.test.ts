import { OrderCancellationHelp } from '../src/components/OrderCancellationHelp'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SupportModal } from '../src/components/SupportModal'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {checkedDate,expires,isAdmin,isForestTester,forestTesterConfigured,open,seal,purchaseUrl} from '../lib/forest-core'
import {parseLedger} from '../lib/forest-orders'
import {renderForestAdmin,renderForestLogin} from '../lib/forest-admin-ui'
import forest from '../api/forest'
import {begin,completeForestLogin,config} from '../lib/forest-auth'

test('기간은 정확히 30/365일, KST 만료일 유효성 및 구매 도메인 확인',()=>{
 const start=new Date('2026-12-11T00:00:00Z')
 assert.equal((+expires(start,'monthly')-+start)/86400000,30)
 assert.equal((+expires(start,'annual')-+start)/86400000,365)
 assert.equal(checkedDate('2027-02-29'),null)
 assert.equal(checkedDate('2027-03-02')?.toISOString(),'2027-03-02T15:00:00.000Z')
 assert.ok(purchaseUrl('https://litt.ly/chatgpts/sale/z-test'))
 assert.equal(purchaseUrl('https://litt.ly.evil.test/chatgpts/sale/abc'),null)
})
test('관리자 allowlist는 전체 이메일 일치, OAuth 서명 변조 차단',()=>{
 process.env.FOREST_ADMIN_EMAILS=' owner@example.test '
 assert.ok(isAdmin('Owner@example.test'))
 assert.ok(!isAdmin('owner@example.test.attacker.test'))
 const token=seal({x:1},'secret');assert.deepEqual(open(token,'secret'),{x:1})
 assert.equal(open('A'+token,'secret'),null)
})
test('초대 계정은 만료되는 별도 목록이며 관리자 권한이 없다',()=>{
 const now=Date.parse('2026-12-11T00:00:00Z')
 const oldEmails=process.env.FOREST_TESTER_EMAILS
 const oldUntil=process.env.FOREST_TESTER_UNTIL
 try {
  process.env.FOREST_TESTER_EMAILS=' Tester@example.test , owner@example.test '
  process.env.FOREST_TESTER_UNTIL='2026-12-12T00:00:00Z'
  assert.equal(forestTesterConfigured(now),true)
  assert.equal(isForestTester('TESTER@example.test',now),true)
  assert.equal(isAdmin('tester@example.test'),false)
  assert.equal(isForestTester('owner@example.test',now),false)
  assert.equal(isForestTester('tester@example.test.attacker.test',now),false)
  assert.equal(isForestTester('tester@example.test',Date.parse('2026-12-12T00:00:00Z')),false)
 } finally {
  if(oldEmails===undefined)delete process.env.FOREST_TESTER_EMAILS; else process.env.FOREST_TESTER_EMAILS=oldEmails
  if(oldUntil===undefined)delete process.env.FOREST_TESTER_UNTIL; else process.env.FOREST_TESTER_UNTIL=oldUntil
 }
})
test('리틀리 결제, 중복 행, 환불 우선 및 금액 충돌',()=>{
 const head=['주문번호(주문일시)','분류','이메일','상품명','총 결제 금액','상태','비고']
 const cfg={header:'상태',paid:'결제완료',refunded:'결제취소',category:'재능',start:Date.parse('2026-12-11T00:00:00+09:00')}
 const a=['123456789123 (2026-12-11 10:05)','재능','owner@example.test','월간 사료 후원권 (30일)','1,000원','결제완료','희망 종목: 카카오']
 const now=Date.parse('2026-12-11T02:00:00Z')
 assert.equal(parseLedger([head,a,a],cfg,now).length,1)
 assert.equal(parseLedger([head,a,{...a,length:7}],cfg,now)[0].status,'paid')
 assert.equal(parseLedger([head,a,a.map((x,i)=>i===5?'결제취소':x)],cfg,now)[0].status,'refunded')
 assert.equal(parseLedger([head,a.map((x,i)=>i===4?'0원':x)],cfg,now).length,0)
 assert.equal(parseLedger([head,a,a.map((x,i)=>i===5?'결제취소':i===4?'0원':x)],cfg,now)[0].status,'refunded')
 assert.equal(parseLedger([head,a,a.map((x,i)=>i===4?'999':x)],cfg,now)[0].status,'held')
 assert.throws(()=>parseLedger([head.slice(0,-2),a],cfg,now))
})
test('실제 리틀리 시트 형식은 날짜 붙은 정산 상태와 붙여 쓴 주문번호를 처리',()=>{
 const h=['주문번호(주문일시)','분류','이메일','상품명','총 결제 금액','정산 여부']
 const cfg={header:'정산 여부',paid:'정산 예정',refunded:'결제 취소',category:'판매',start:Date.parse('2026-12-11T00:00:00+09:00')}
 const now=Date.parse('2026-12-11T02:00:00Z')
 const order=['123456789123(26.12.11 09:41)','판매','buyer@example.test','월간 사료 후원권 (30일)',1000,'26.12.18(금) 정산 예정']
 const edit=(v:unknown,a=1000,name=order[3])=>[...order.slice(0,3),name,a,v]
 assert.equal(parseLedger([h,order],cfg,now)[0].status,'paid')
 const liveName='월간 사료 후원권 (30일) [요청사항] 동물 영입 신청은 선택입니다.'
 assert.equal(parseLedger([h,edit('26.12.18(금) 정산 예정',1000,liveName)],cfg,now)[0].status,'paid')
 assert.equal(parseLedger([h,edit('26.12.11(금) 결제 취소',0,liveName)],cfg,now)[0].status,'refunded')
 assert.equal(parseLedger([h,edit('26.12.18(금) 정산 예정',1000,'월간 사료 후원권 (30일) 복제품 [요청사항] 선택')],cfg,now).length,0)
 assert.equal(parseLedger([h,edit('26.12.18(금) 정산 완료')],cfg,now)[0].status,'paid')
 assert.equal(parseLedger([h,order,edit('26.12.11(금) 결제 취소',0)],cfg,now)[0].status,'refunded')
 for(const bad of ['', '26.02.30(월) 정산 예정','26.12.18(월) 정산 예정','26.12.18(금) 정산 예정(보류)','취소 신청']) {
   assert.equal(parseLedger([h,edit(bad)],cfg,now)[0].status,'held')
 }
 assert.equal(parseLedger([h,edit('26.12.18(금) 정산 예정',0)],cfg,now).length,0)
 assert.equal(parseLedger([h,edit('26.12.11(금) 결제 취소',0,'[테스트] 월간 사료 후원권 (30일·0원)')],cfg,now).length,0)
})
test('관리자 HTML은 광고를 로드하지 않고 외부 입력을 이스케이프',()=>{
 const h=renderForestAdmin({account:{email:'<script>test</script>'},csrf:'check',settings:{},metrics:{ads:{},traffic:{}}})
 assert.match(h,/증권의 숲 관리사무소/);assert.match(h,/미연동/)
 assert.doesNotMatch(h+renderForestLogin(),/<script|adsbygoogle|https:\/\/pagead/)
 assert.doesNotMatch(readFileSync('index.html','utf8'),/adsbygoogle.js/)
 assert.match(readFileSync('src/App.tsx','utf8'),/safari-main-bottom/)
})
test('공개 게스트에게는 메뉴가 없고, API·POST·가짜 OAuth 콜백은 차단',async()=>{
 Object.assign(process.env,{FOREST_ORIGIN:'https://stock.chatgpts.kr',FOREST_SUPABASE_URL:'https://test.supabase.co',FOREST_SUPABASE_PUBLISHABLE_KEY:'test',FOREST_SIGNING_KEY:'a'.repeat(64),FOREST_ADMIN_EMAILS:'owner@example.test',FOREST_DATABASE_URL:'postgres://unused:invalid@127.0.0.1/test'})
 delete process.env.FOREST_PUBLIC_RELEASE
 const call=async(action:string,method='GET',extra={})=>{
  const rsp={code:0,headers:{} as Record<string,unknown>,body:null as unknown,status(c:number){this.code=c;return this},setHeader(k:string,v:unknown){this.headers[k]=v;return this},send(v:unknown){this.body=v;return this},json(v:unknown){this.body=v;return this},redirect(c:number,u:string){this.code=c;this.body=u;return this}}
  await forest({method,query:{action,...extra},headers:{host:'stock.chatgpts.kr'}} as never,rsp as never)
  return rsp
 }
 assert.deepEqual((await call('status')).body,{active:false})
 const a=await call('admin')
 assert.equal(a.code,401);assert.match(String(a.body),/Google/)
 assert.equal(a.headers['Referrer-Policy'],'same-origin')
 assert.equal((await call('admin','POST')).code,403)
 const invalidCallback=await call('callback','GET',{code:'fake'})
 assert.equal(invalidCallback.code,403);assert.equal(invalidCallback.headers['Referrer-Policy'],'no-referrer')
 assert.equal((await call('login','GET',{from:'public'})).code,403)
 assert.equal((await call('login','GET',{from:'test'})).code,403)
 const l={headers:{} as Record<string,unknown>,setHeader(k:string,v:unknown){this.headers[k]=v},redirect(code:number,url:string){return {code,url}}}
 const redir=begin({query:{}} as never,l as never,config()!) as unknown as {code:number;url:string}
 assert.equal(redir.code,303)
 assert.equal(new URL(redir.url).searchParams.get('redirect_to'),'https://stock.chatgpts.kr/auth/callback')
 assert.match(String(l.headers['Set-Cookie']),/HttpOnly/)
})

test('Google 복귀 응답은 세션 쿠키 하나를 먼저 저장하고 같은 사이트의 관리사무소로 이동',()=>{
 const response={h:new Map<string,string>(),code:0,setHeader(key:string,v:string){this.h.set(key,v)},status(n:number){this.code=n;return this},send(s:string){return s}}
 const secret='x'.repeat(43)
 const html=String(completeForestLogin(response as never,secret,true))
 const cookie=response.h.get('Set-Cookie')
 assert.equal(response.code,200)
 assert.equal(typeof cookie,'string')
 assert.match(cookie!,/^__Host-forest-session=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800$/)
 assert.doesNotMatch(html,new RegExp(secret))
 assert.match(html,/href="\/admin\?from=google"/)
 const gift=String(completeForestLogin(response as never,secret,false,true))
 assert.ok(gift.includes('href="/?panel=gift"'))
 assert.doesNotMatch(gift,/관리사무소/)
})

test('회수된 행에는 다시 회수하거나 만료를 변경하는 버튼이 없다',()=>{
 const headers={account:{email:'owner@example.test'},csrf:'check',settings:{}}
 const r={id:'abcd',email:'owner@example.test',source:'manual',plan:'monthly'}
 const a=renderForestAdmin({...headers,grants:[{...r,status:'active'}]})
 assert.match(a,/name="action" value="revoke"/)
 const b=renderForestAdmin({...headers,grants:[{...r,status:'revoked'}]})
 assert.match(b,/회수 완료/)
 assert.doesNotMatch(b,/name="action" value="(?:revoke|expiry)"/)
})

test('관리사무소에 리틀리 링크만 노출하고 외부 사이트는 차단한다',()=>{
 const html=renderForestAdmin({account:{email:'owner@example.test'},csrf:'check',settings:{},catalogLinks:{
  monthly:'https://litt.ly/chatgpts/sale/dummy-a',annual:'https://litt.ly.invalid/sale/nope',
 }})
 assert.match(html,/리틀리 사료 후원권/)
 assert.match(html,/https:\/\/litt.ly\/chatgpts\/sale\/dummy-a/)
 assert.doesNotMatch(html,/littly.invalid|sale\/nope/)
 assert.match(html,/미연결/)
})

test('선물 보내기는 기존 후원자 구매 링크를 숨기고 무료 선물·문의·로그아웃을 유지',()=>{
 const props={open:true,worldId:'santa' as const,onClose:()=>{},onSendSupport:()=>{}}
 const guest=renderToStaticMarkup(createElement(SupportModal,{...props,account:{active:false,login:true,contactEmail:'support@example.test'}}))
 assert.match(guest,/Google로 로그인/);assert.match(guest,/mailto:support@example.test/)
 assert.match(guest,/무료로 크리스마스 선물 보내기/);assert.doesNotMatch(guest,/리틀리에서 후원권 선택/)
 const plans={monthly:{title:'월간',days:30,amount:1000,url:'https://litt.ly/example/sale/passes'},annual:{title:'연간',days:365,amount:3650,url:'https://litt.ly/example/sale/passes'}}
 const member=renderToStaticMarkup(createElement(SupportModal,{...props,account:{active:false,member:true,plans}}))
 assert.match(member,/1,000원/);assert.match(member,/3,650원/);assert.match(member,/리틀리에서 후원권 선택/);assert.doesNotMatch(member,/이미 후원자이시네요/);assert.doesNotMatch(member,/Google로 로그인/)
 const supporter=renderToStaticMarkup(createElement(SupportModal,{...props,account:{active:true,member:true,plans,contactEmail:'support@example.test',csrf:'test-token'}}))
 assert.match(supporter,/이미 후원자이시네요/);assert.match(supporter,/후원권 이용 중/)
 assert.match(supporter,/무료로 크리스마스 선물 보내기/);assert.match(supporter,/문의 메일 보내기/);assert.match(supporter,/로그아웃/)
 assert.doesNotMatch(supporter,/리틀리에서 후원권 선택|example\/sale\/passes/)
})

test('설정의 주문 취소 안내는 7일을 알려주되 법정 권리나 요청 경로를 차단하지 않는다',()=>{
 const html=renderToStaticMarkup(createElement(OrderCancellationHelp,{contactEmail:'support@example.test'}))
 assert.match(html,/<details class="debug-section settings-cancel-details">/)
 assert.match(html,/<summary>주문 취소 안내<\/summary>/)
 assert.match(html,/구매일로부터 7일 이내/)
 assert.match(html,/7일이 지나도 문의/)
 assert.match(html,/보낸 것만으로 결제가 취소되지는/)
 assert.match(html,/mailto:support@example.test/)
 assert.match(html,/https:\/\/litt.ly\/terms/)
 const malformed=renderToStaticMarkup(createElement(OrderCancellationHelp,{contactEmail:'support@example.test?bcc=someone'}))
 assert.doesNotMatch(malformed,/mailto:/)
})

test('관람 기록은 익명 탭 ID를 해시하고 이메일·전체 유입 URL을 저장하지 않는다',async()=>{
 const {forestPageView}=await import('../lib/forest-traffic')
 const v={event:'a145e4f0-1234-4ab4-8765-e0bb1967a123',session:'dbacba74-1234-4ab4-a765-efbb1967a123',world:'safari',device:'mobile',referrer:'example.test',email:'user@example.test'}
 const parsed=forestPageView(v,'test signing key')
 assert.equal(parsed?.visitor.length,43)
 assert.notEqual(parsed?.visitor,v.session)
 assert.equal(parsed?.referrer,'example.test')
 assert.equal(parsed?.device,'mobile')
 assert.ok(!JSON.stringify(parsed).includes(v.email))
 assert.equal(forestPageView({...v,referrer:'https://example.test/account?personal=1'},'key')?.referrer,'')
 assert.equal(forestPageView({...v,world:'admin'},'key'),null)
 assert.equal(forestPageView({...v,event:'invalid'},'key'),null)
})
