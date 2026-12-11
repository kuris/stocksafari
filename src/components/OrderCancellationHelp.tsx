import { Mail } from 'lucide-react'

export function OrderCancellationHelp({contactEmail}:{contactEmail?:string}){
  const validContact=typeof contactEmail==='string'&&/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(contactEmail)
  const subject=encodeURIComponent('[증권의 숲] 사료 후원권 주문 취소 요청')
  const body=encodeURIComponent('리틀리 주문번호:\n결제할 때 사용한 이메일:\n취소 요청 내용:\n\n카드번호나 비밀번호는 보내지 마세요.')
  return (
    <details className="debug-section settings-cancel-details">
      <summary>주문 취소 안내</summary>
      <div className="settings-cancel-body">
      <p><strong>일반 취소 요청: 구매일로부터 7일 이내.</strong> 리틀리 주문번호와 결제 이메일을 알려주세요. 요청을 보내면 판매자가 주문을 확인하고 리틀리에서 처리해요.</p>
      <p>요청을 보낸 것만으로 결제가 취소되지는 않아요. 리틀리 결제 취소가 반영되면 해당 후원권이 회수돼요.</p>
      <p>표시·광고나 계약과 다르게 제공됐다면 7일이 지나도 문의해 주세요. 법정 기간은 공급받은 날부터 3개월 이내이면서, 그 사실을 알았거나 알 수 있었던 날부터 30일 이내예요.</p>
      {validContact&&<a className="settings-cancel-link" href={'mailto:'+contactEmail+'?subject='+subject+'&body='+body}><Mail size={15} aria-hidden="true" /> 취소 요청 메일 쓰기</a>}
      <div className="support-utilities"><a href="https://litt.ly/terms" target="_blank" rel="noopener noreferrer">리틀리 이용약관 ↗</a></div>
      </div>
    </details>
  )
}
