import {littlyAdminUrl} from './forest-core.js'
// The API verifies the administrator and CSRF token; the UI never determines access.
type Row = Record<string, unknown>
type Metric = Row & {status?: string}
type Support = {members?: number; all?: number; active?: number; monthly?: number; annual?: number; todayGross?: number; monthGross?: number; lifeGross?: number; refunds?: number; conversion?: number | null; expiring?: Row[]}
export type ForestAdminModel = {
  csrf: string; account: {email?: string};
  settings: {loginOpen?: boolean; salesOpen?: boolean; testMode?: boolean; releaseArmed?: boolean};
  support?: Support; grants?: Row[]; orders?: Row[]; requests?: Row[]; notices?: Row[];
  status?: {marketUpdatedAt?: unknown; marketStatus?: unknown; apiStatus?: unknown};
  metrics?: {traffic?: Metric; ads?: Metric}; audit?: Row[]; message?: string; ledgerReady?: boolean; catalogLinks?: {monthly?:string|null;annual?:string|null;test?:string|null}
}

const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch] ?? ch))
const plain = (v: unknown) => ['string','number','boolean'].includes(typeof v) && v !== '' ? escape(v) : '미연동'
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 2}).format(v) : '미연동'
const currency = (v: unknown, unit = '원') => typeof v === 'number' && Number.isFinite(v) ? num(v) + ' ' + escape(unit) : '미연동'
const percentage = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? num(v) + '%' : '미연동'
const fmtDate = (val: unknown) => {
  const d = typeof val === 'string' && val ? new Date(val) : null
  return d && !isNaN(d.getTime()) ? new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', dateStyle:'medium', timeStyle:'short'}).format(d) : '미연동'
}
const planName = (v: unknown) => v === 'monthly' ? '월간 · 30일' : v === 'annual' ? '연간 · 365일' : plain(v)
const rows = (value: unknown): Row[] => Array.isArray(value) ? value.filter((row): row is Row => !!row && typeof row === 'object' && !Array.isArray(row)) : []
const styles = `
:root{color-scheme:light;--text:#17372e;--muted:#4f665b;--line:#d7e4d7;--paper:#fffdf7;--wash:#eff4e8;--deep:#123b2f;--leaf:#d9ecb9;--accent:#2c683d;--warning:#865128;--pad:clamp(1rem,3vw,2rem);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
*{box-sizing:border-box}html{scroll-padding:1rem}body{margin:0;background:var(--wash);color:var(--text);line-height:1.55}a{color:var(--accent);text-underline-offset:3px}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #bc712d;outline-offset:2px}
.hero{background:var(--deep);color:#fff;padding:clamp(1.8rem,5vw,3.5rem) var(--pad);border-bottom:5px solid #b3cb89}.hero a{color:#e0f5ce}.hero-inner,.wrap{max-width:1180px;margin:auto}.hero-inner{display:flex;justify-content:space-between;gap:1rem;align-items:flex-end;flex-wrap:wrap}
.kicker{color:var(--leaf);letter-spacing:.08em;font-weight:700;font-size:.8rem}.hero h1{margin:.16em 0 .25em;line-height:1.15;font-size:clamp(1.95rem,5.8vw,3.5rem)}.hero p{margin:0;color:#e0ede2}.wrap{padding:var(--pad)}h2,h3{line-height:1.3}h2{margin:0 0 .7rem;font-size:1.45rem}h3{margin:1rem 0 .5rem;font-size:1.05rem}h3:first-child,p:first-child{margin-top:0}
nav{display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1rem}nav a,.pill,.state{border:1px solid var(--line);border-radius:999px;background:#fcfff7;color:#28553a;padding:.24rem .62rem;font-size:.84rem;text-decoration:none;font-weight:650}.pill-dark{background:#285349;color:#fff;border-color:#66887a}.pill-warn{background:#fff4e6;color:#6b3510;border-color:#edcfac}
section{background:var(--paper);border:1px solid var(--line);border-radius:16px;padding:var(--pad);margin-bottom:1rem;box-shadow:0 2px 2px #133b2210;min-width:0}.twocol{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.muted{color:var(--muted);font-size:.93rem}.message{padding:.8rem 1rem;background:#deefcc;border:1px solid #c4dcac;border-radius:10px}.stats{margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(140px,100%),1fr));gap:.6rem}.stats div{padding:.65rem;background:#edf4e8;border:1px solid #e0eadb;border-radius:10px;min-width:0}.stats dt{font-size:.83rem;color:var(--muted)}.stats dd{margin:.2rem 0 0;font-weight:750;font-size:1rem;overflow-wrap:anywhere}
table{width:100%;border-collapse:collapse;font-size:.91rem;text-align:left}th,td{padding:.58rem .48rem;border-bottom:1px solid var(--line);vertical-align:top;overflow-wrap:anywhere}th{color:#375747;background:#eef4e9}caption{text-align:left;font-weight:650;padding:.35rem 0}.scroll{overflow:auto;max-height:30rem}.scroll table{min-width:24rem}.compact-table tbody tr:nth-child(even){background:#f7f8f1}.stats dl{margin:0}.inline,.forms,.actions{display:flex;gap:.55rem;flex-wrap:wrap;align-items:flex-end}.forms{gap:.8rem;margin:.75rem 0}.actions{align-items:center}.inline label,.forms label{display:grid;gap:.2rem;color:#315744;font-size:.87rem}
.switches{display:grid;gap:.5rem}.switches label{display:flex;gap:.6rem;align-items:flex-start}.switches input{flex:none;margin-top:.35em;accent-color:#285e3f}.switches small{display:block;color:var(--muted)}
button,.button,input:not([type=checkbox]),select,textarea{font:inherit;border:1px solid #a9bdaa;border-radius:7px;padding:.42rem .55rem;max-width:100%}.button,button{background:var(--accent);color:#fff;font-weight:650;text-decoration:none;cursor:pointer;text-align:center;display:inline-block;border-color:transparent}.secondary{background:#eaf0e7;color:#194832;border-color:#b8cabb}.danger{background:#fbefe9;color:#732d23;border-color:#e1bfaf}.button[disabled],button[disabled]{opacity:.6;cursor:not-allowed}.hero button{background:#285349;border-color:#66887a}textarea{width:100%;min-height:3.5rem}.full{flex:1 1 16rem}.flow p{margin:.35rem 0;white-space:pre-wrap;overflow-wrap:anywhere}details{margin-top:.55rem}summary{cursor:pointer;color:var(--accent);font-weight:650}footer{color:var(--muted);font-size:.83rem;text-align:center;padding:0 1rem 2rem}.login{max-width:470px;margin:clamp(2rem,10vw,6rem) auto}.login .kicker{color:var(--accent)}.login h1{line-height:1.2;margin:.5rem 0}
@media(max-width:735px){.twocol{grid-template-columns:1fr}.wrap{padding:1rem}.scroll{max-height:24rem}}
`
const page = (body: string, title = '증권의 숲 관리사무소') => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${title}</title><style>${styles}</style></head><body>${body}</body></html>`
const grid = (items: [string,string][]) => '<dl class="stats">'+items.map(([a,b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')+'</dl>'
const panel = (id: string, title: string, body: string) => `<section id="${id}"><h2>${title}</h2>${body}</section>`
const field = (key: string, value: unknown) => `<input type="hidden" name="${key}" value="${escape(value)}">`
const cell = (v: unknown) => `<td>${v}</td>`
const table = (head: string[], data: string[][], empty='표시할 기록이 없어요.') => data.length ? `<div class="scroll" tabindex="0"><table class="compact-table"><thead><tr>${head.map(h=>'<th scope="col">'+h+'</th>').join('')}</tr></thead><tbody>${data.map(r=>'<tr>'+r.map(cell).join('')+'</tr>').join('')}</tbody></table></div>` : `<p class="muted">${empty}</p>`
const labelText = (k: string) => ({received:'접수',reviewing:'검토 중',planned:'영입 예정',done:'영입 완료',hold:'보류',active:'유효',expired:'만료',revoked:'회수',paid:'결제 완료',refunded:'환불',canceled:'취소',manual:'수동',littly:'리틀리',test:'시험'} as Record<string,string>)[k]
const translate = (v: unknown) => typeof v === 'string' ? escape(labelText(v) ?? v) : '미연동'
const actionLabels: Record<string,string> = {settings:'공개 설정',grant:'후원권 부여',revoke:'후원권 회수',expiry:'만료일 수정',request:'영입 신청 검토',notice:'공지 등록', 'notice-delete':'공지 삭제',reconcile:'결제 재확인',login:'관리자 로그인',logout:'관리자 로그아웃'}
const button = (label: string, cls='') => `<button type="submit" class="${cls}">${label}</button>`

export function renderForestLogin(afterGoogle = false): string {
  return page(`<main class="wrap"><section class="login">
    <div class="kicker">증권의 숲 · 관리자 전용</div><h1>증권의 숲 관리사무소</h1>
    <p class="muted">${afterGoogle?'Google에서 돌아왔지만 이 브라우저에서 세션을 확인할 수 없어요. 같은 브라우저 탭에서 로그인 버튼을 다시 눌러 주세요.':'등록된 관리자 Google 계정으로 로그인하세요.'}</p>
    <p><a class="button" href="/api/forest?action=login">Google로 관리자 로그인</a></p>
    <a href="/">증권의 숲으로 돌아가기</a></section></main>`)
}

const multi = (v: unknown) => typeof v === 'object' && v !== null ? v as Row : {}
function metricTable(value: unknown) {
  const rs = rows(value)
  return table(['항목','방문자','페이지뷰'], rs.map(r=>[plain(r.label ?? r.date ?? r.key ?? r.name),num(r.visitors),num(r.pageviews)]),'이 항목의 통계는 아직 연결되지 않았어요.')
}
function renderTraffic(t: Metric) {
  const today = multi(t.today), devices = rows(t.devices), trend = rows(t.trend30)
  const zone=t.source==='first-party'?'한국 시간':'UTC'
  const connected = t.status === 'connected'
  const counted = devices.filter(r=>typeof r.visitors==='number' && Number.isFinite(r.visitors))
  const devTotal = counted.reduce((total, r)=>total+Number(r.visitors),0)
  const deviceRatio = (pat: RegExp) => devTotal && counted.length ? percentage(100 * counted.filter(r=>typeof r.name==='string' && pat.test(r.name)).reduce((total, r)=>total+Number(r.visitors),0) / devTotal) : '미연동'
  return `<p><span class="state">${connected ? 'Vercel Web Analytics 연결됨' : t.status === 'error' ? 'Vercel 통계 조회 오류' : 'Vercel Web Analytics 미연동'}</span></p>
  ${t.source==='first-party'?'<p>실제 방문 기록 기준. 방문자는 익명 브라우저 탭 단위이며 이전 기록은 소급하지 않습니다.</p>':''}
  ${grid([['현재 접속자','미연동'],['최근 1시간 방문자',num(t.recentHourVisitors)],['오늘 방문자',num(today.visitors)],['오늘 페이지뷰',num(today.pageviews)],['어제 대비 방문자',percentage(t.visitorChangePct)],['평균 체류시간','미연동'],['PC 비율',deviceRatio(/^(?:desktop|pc)$/i)],['모바일 비율',deviceRatio(/^(?:mobile|phone)$/i)],['신규 방문자','미연동'],['재방문자','미연동']])}
  <details><summary>최근 7일 방문 추이 (${zone})</summary>${metricTable(t.trend7 ?? trend.slice(-7))}</details>
  <details><summary>최근 30일 방문 추이 (${zone})</summary>${metricTable(trend)}</details>
  <details><summary>인기 페이지 · 유입 경로</summary><h3>인기 페이지</h3>${metricTable(t.pages)}<h3>유입 경로</h3>${metricTable(t.referrers)}</details>`
}
function renderAds(a: Metric) {
  const connected = a.status === 'connected', unit = typeof a.currency === 'string' ? a.currency : '원'
  const today = multi(a.today), yesterday = multi(a.yesterday), trend = rows(a.trend30)
  const daily = (v: unknown) => table(['날짜','예상 수익','노출','클릭'],rows(v).map(r=>[plain(r.date),currency(r.earned,unit),num(r.impressions),num(r.clicks)]),'이 항목의 통계는 아직 연결되지 않았어요.')
  return `<p><span class="state">${connected ? 'Google AdSense 연결됨' : a.status === 'error' ? 'AdSense 통계 조회 오류' : 'Google AdSense 미연동'}</span></p>
  ${grid([['오늘 예상 수익',currency(today.earned,unit)],['어제 예상 수익',currency(yesterday.earned,unit)],['이번 달 예상 수익',currency(a.monthEarnings,unit)],['오늘 광고 노출',num(today.impressions)],['오늘 광고 클릭',num(today.clicks)],['페이지 RPM',currency(today.pageRpm,unit)],['광고 CTR',percentage(today.ctr)]])}
  <details><summary>최근 7일 수익 추이 (AdSense 계정 기준)</summary>${daily(a.trend7 ?? trend.slice(-7))}</details>
  <details><summary>최근 30일 수익 추이 (AdSense 계정 기준)</summary>${daily(trend)}</details>`
}

export function renderForestAdmin(model: ForestAdminModel): string {
  const {settings, account, support:s = {}, metrics, status = {}} = model
  const nav = [['traffic','관람객'],['ads','광고 수익'],['support','사료비'],['catalog','리틀리 상품'],['members','후원회원'],['animals','동물 영입'],['config','운영 설정'],['system','숲 건강']]
  const form = (action: string, inner: string, cls='') => `<form class="${cls}" method="post" action="/api/forest">${field('action',action)}${field('csrf',model.csrf)}${inner}</form>`
  const mark = (key: string, name: string, value: boolean | undefined, note: string, lock=false) => `<label><input type="checkbox" name="${key}" value="1" ${value?'checked':''} ${lock?'disabled':''}><span><strong>${name}</strong><small>${note}</small></span></label>`
  const cfg = form('settings',
    mark('loginOpen','일반 사용자 로그인 공개',settings.loginOpen,'구글 로그인 진입점을 일반 방문자에게 표시합니다.',!settings.releaseArmed) +
    mark('salesOpen','사료 후원권 판매 공개',settings.salesOpen,'로그인 공개와 판매 준비가 모두 완료되어야 구매를 노출합니다.',!settings.releaseArmed) +
    mark('testMode','관리자 테스트 모드',settings.testMode,'실제 결제 없이 운영 흐름을 확인하는 모드입니다.')+
    `<div>${button('운영 설정 저장')}</div>`, 'switches')
  const supp = grid([['전체 가입자',num(s.members)],['전체 후원회원',num(s.all)],['현재 유효 회원',num(s.active)],['월간 결제',num(s.monthly)],['연간 결제',num(s.annual)],['오늘 결제 매출',currency(s.todayGross)],['이달 결제 매출',currency(s.monthGross)],['누적 결제 매출',currency(s.lifeGross)],['취소·환불',num(s.refunds)],['후원 전환율',percentage(s.conversion)]]) +
    '<h3>만료 예정</h3>' + table(['계정','후원권','만료'],rows(s.expiring).map(r=>[plain(r.email),planName(r.plan),fmtDate(r.expires_at)]))
  const sharedCatalog = littlyAdminUrl(model.catalogLinks?.monthly)
  const sharedBlock = sharedCatalog && sharedCatalog === littlyAdminUrl(model.catalogLinks?.annual)
  const catalog = table(['상품','금액·기간','리틀리 링크'],([
   ['월간 사료 후원권','1,000원 · 30일',model.catalogLinks?.monthly],
   ['연간 사료 후원권','3,650원 · 365일',model.catalogLinks?.annual],
   ...(model.catalogLinks?.test ? [['0원 테스트 상품','0원 · 관리자 테스트',model.catalogLinks.test]] : []),
  ] as [string,string,string|null|undefined][]).map(([label,price,value])=>{
   const url=littlyAdminUrl(value)
   return [label,price,sharedBlock&&url===sharedCatalog?'같은 판매 블록':url?`<a class="button secondary" href="${escape(url)}" target="_blank" rel="noopener noreferrer">리틀리에서 열기 <span aria-hidden="true">↗</span></a>`:'미연결']
  }))
  const grantForm = form('grant',`<label>계정 이메일<input name="email" type="email" autocomplete="off" maxlength="254" required></label><label>후원권<select name="plan"><option value="monthly">월간 · 30일</option><option value="annual">연간 · 365일</option></select></label><label>만료일 (선택)<input name="expires" type="date"></label>${button('수동 부여')}`,'forms')
  const grants = table(['후원회원','후원권','만료','상태','관리'],rows(model.grants).map(r=>[
    plain(r.email),planName(r.plan),fmtDate(r.expires_at),translate(r.status)+' · '+translate(r.source),
    r.status==='revoked' ? '<span class="muted">회수 완료</span>' : `<div class="actions">${r.source==='manual'?form('expiry',field('id',r.id)+'<label>변경 만료일<input name="expires" type="date" required></label>'+button('저장','secondary'),'inline'):''}${form('revoke',field('id',r.id)+button('회수','danger'))}</div>`
  ]))
  const orders = table(['계정','상품','결제액','결제 시각','상태'],rows(model.orders).map(r=>[
    plain(r.email),planName(r.plan),currency(r.amount),fmtDate(r.paid_at),`${translate(r.status)}${form('reconcile',field('id',r.id)+button('결제 상태 확인','secondary'))}`
  ]))
  const animals = table(['신청자 · 신청일','희망 종목 · 동물','사유','진행 상태 · 메모'],rows(model.requests).map(r=>[
    `<div>${plain(r.email)}</div><div class="muted">${fmtDate(r.created_at)}</div>`,
    `${plain(r.symbol)} · ${plain(r.animal)}`,plain(r.reason),
    form('request',field('id',r.id)+`<label>처리 상태<select name="status">${['received','reviewing','planned','done','hold'].map(k=>`<option value="${k}" ${k===r.status?'selected':''}>${labelText(k)}</option>`).join('')}</select></label><label>관리자 메모<textarea name="note" maxlength="2000">${escape(r.note)}</textarea></label>`+button('신청서 저장','secondary'),'flow')
  ]))
  const notices = `<h3>공지사항</h3>`+form('notice',`<label class="full">제목<input name="title" required maxlength="120"></label><label class="full">본문<textarea name="body" maxlength="2000" required></textarea></label>${button('공지 저장')}`,'forms')+
    table(['제목 · 내용','작성일','관리'],rows(model.notices).map(r=>[`<strong>${plain(r.title)}</strong><p>${plain(r.body)}</p>`,fmtDate(r.created_at),form('notice-delete',field('id',r.id)+button('삭제','danger'))]))
  const system = grid([['주식 데이터 마지막 갱신',fmtDate(status.marketUpdatedAt)],['주식 데이터 상태',plain(status.marketStatus)],['API 호출·오류 현황',plain(status.apiStatus)]])+'<h3>최근 관리자 변경 이력</h3>'+
    table(['작업','일시'],rows(model.audit).map(r=>[typeof r.action==='string' ? escape(actionLabels[r.action] ?? r.action) : '미연동',fmtDate(r.created_at)]))
  return page(`<header class="hero"><div class="hero-inner"><div>
    <div class="kicker">증권의 숲 · 관리자 전용</div><h1>증권의 숲 관리사무소</h1>
    <p>관람객과 동물, 그리고 봉구의 오늘을 살핍니다.</p></div>
    <div class="actions"><span class="pill pill-dark">${escape(account.email)}</span>
    ${settings.testMode ? '<span class="pill pill-warn">관리자 테스트 모드</span>' : ''}
    ${form('logout',button('로그아웃'))}<a href="/">숲으로 돌아가기</a></div></div></header>
    <main class="wrap"><nav aria-label="관리사무소 바로가기">${nav.map(([id,name])=>`<a href="#${id}">${name}</a>`).join('')}</nav>
    ${model.message?'<p class="message" role="status">'+escape(model.message)+'</p>':''}
    <div class="twocol">${panel('traffic','관람객 현황',renderTraffic(metrics?.traffic ?? {}))}${panel('ads','숲 운영 수익',renderAds(metrics?.ads ?? {}))}</div>
    ${panel('support','사료비 현황',supp)}
    ${panel('catalog','리틀리 사료 후원권',`<p class="muted">관리자 전용 확인 링크예요. 기존 두 상품은 유료이고, 이 화면에서 링크를 여는 것으로 판매 설정이 바뀌지 않아요.</p>${catalog}${sharedBlock?`<p><a class="button secondary" href="${escape(sharedCatalog)}" target="_blank" rel="noopener noreferrer">월간·연간 판매 블록 관리 ↗</a></p>`:''}`)}
    ${panel('members','후원회원 명부',`<p class="muted">수동으로 부여한 후원권은 실제 결제 매출에 포함되지 않아요.</p>${grantForm}${grants}<h3>결제·취소 내역</h3>${model.ledgerReady?form('reconcile',button('리틀리 원장 동기화','secondary'))+orders:'<p class="muted">리틀리 주문 원장 미연동 · 결제 및 환불 수치는 표시하지 않아요.</p>'}`)}
    ${panel('animals','동물 영입 신청서',animals)}
    ${panel('config','운영 설정',`<p><span class="state">${settings.releaseArmed?'공개 설정 변경 가능':'공개 잠금 · 일반 방문자 기능 숨김'}</span></p>${cfg}${notices}`)}
    ${panel('system','숲 건강 상태',system)}</main><footer>증권의 숲 · 관리자 전용 · 시간은 한국시간 기준</footer>`)
}
