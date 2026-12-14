import React, { useState } from 'react'
import { Gift, Heart, Mail, Sparkles } from 'lucide-react'
import type { ForestSupport } from '../useForestSupport'
import { WORLDS, type ActiveWorldId } from '../worlds/worldRegistry'

interface SupportModalProps {
  open: boolean
  worldId: ActiveWorldId
  account: ForestSupport | null
  onClose: () => void
  onSendSupport: () => void
}

export const SupportModal: React.FC<SupportModalProps> = ({
  open,
  worldId,
  account,
  onClose,
  onSendSupport,
}) => {
  const [sent, setSent] = useState(false)

  if (!open) return null
  const cfg = WORLDS[worldId]
  const isSanta = worldId === 'santa'
  const isAquarium = worldId === 'aquarium'
  const plans = Object.entries(account?.plans ?? {})
  const offerUrl = plans[0]?.[1].url
  const contact = account?.contactEmail
    ? 'mailto:'+account.contactEmail+'?subject='+encodeURIComponent('[증권의 숲] 사료 후원권 문의')
    : undefined

  const handleTrigger = () => {
    setSent(true)
    onSendSupport()
  }

  const handleClose = () => {
    setSent(false)
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div className={`watchlist-modal support-modal ${isSanta ? 'santa-theme' : isAquarium ? 'aquarium-theme' : ''}`} role="dialog" aria-modal="true" aria-labelledby="forest-gift-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title" id="forest-gift-title">{cfg.support.modalTitle}</div>
          <button className="icon-btn" aria-label="닫기" onClick={handleClose}>✕</button>
        </div>
        <div className="support-body">
          {cfg.support.voucherAsset && (
            <div className="support-voucher-wrap">
              <img
                src={cfg.support.voucherAsset}
                alt="크리스마스 후원권"
                className="support-voucher-img"
              />
            </div>
          )}

          {!sent ? (
            <>
              <p className="support-desc">{cfg.support.modalDesc}</p>
              <div className="support-perks">
                <div>✅ 사파리 · 산타마을 · 아쿠아리움 모든 월드 무료 개방</div>
                <div>✅ 후원권 및 광고 제거 권한은 모든 월드에 공통 적용</div>
                <div>✅ 후원 여부와 무관하게 실제 증시 데이터·등락률 동일 유지</div>
              </div>
              {(account?.login || account?.member || contact) && (
                <section className="support-membership" aria-label="광고 없는 후원권">
                  <h3>사료 후원권</h3>
                  {!account?.member && account?.login && (
                    <>
                      <a className="support-account-link" href="/api/forest?action=login&amp;from=public&amp;return=gift">Google로 로그인</a>
                      <p>후원권을 구매하려면 먼저 로그인해 주세요. 관람에는 로그인이나 결제가 필요 없어요.</p>
                    </>
                  )}
                  {account?.active && <p role="status"><strong>이미 후원자이시네요.</strong> 후원권 이용 중이라 모든 월드에서 광고를 표시하지 않아요.</p>}
                  {account?.member && !account.active && offerUrl && (
                    <>
                      <ul className="support-plan-list">
                        {plans.map(([id, plan]) => <li key={id}><b>{plan.title}</b><span>{plan.days}일 · {plan.amount.toLocaleString('ko-KR')}원</span></li>)}
                      </ul>
                      <p>자동 갱신되지 않아요. 리틀리 주문에는 방금 로그인한 구글 계정과 같은 이메일을 입력해 주세요.</p>
                      <a className="support-account-link" href={offerUrl} target="_blank" rel="noopener noreferrer">리틀리에서 후원권 선택·구매 ↗</a>
                    </>
                  )}
                  {account?.member && !offerUrl && !account.active && <p>지금은 후원권을 판매하고 있지 않아요.</p>}
                  <div className="support-utilities">
                    {contact && <a href={contact}><Mail size={14} aria-hidden="true" /> 문의 메일 보내기</a>}
                    {account?.csrf && <form method="post" action="/api/forest"><input type="hidden" name="action" value="logout" /><input type="hidden" name="csrf" value={account.csrf} /><button type="submit">로그아웃</button></form>}
                  </div>
                </section>
              )}
              <button className={`support-action-btn ${isSanta ? 'santa' : isAquarium ? 'aquarium' : ''}`} onClick={handleTrigger}>
                {isSanta ? <Gift size={16} /> : <Heart size={16} />}
                <span>
                  {isSanta
                    ? '무료로 크리스마스 선물 보내기'
                    : isAquarium
                      ? '무료로 진주 후원하기'
                      : '무료로 사료 보내기'}
                </span>
              </button>
            </>
          ) : (
            <div className="support-complete">
              <div className="support-complete-icon">
                <Sparkles size={26} />
              </div>
              <div className="support-complete-title">{cfg.support.completeTitle}</div>
              <p className="support-complete-msg">{cfg.support.completeMessage}</p>
              <button className="support-close-btn" onClick={handleClose}>
                확인
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
