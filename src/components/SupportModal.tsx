import React, { useState } from 'react'
import { Gift, Heart, Sparkles } from 'lucide-react'
import { WORLDS, type ActiveWorldId } from '../worlds/worldRegistry'

interface SupportModalProps {
  open: boolean
  worldId: ActiveWorldId
  onClose: () => void
  onSendSupport: () => void
}

export const SupportModal: React.FC<SupportModalProps> = ({
  open,
  worldId,
  onClose,
  onSendSupport,
}) => {
  const [sent, setSent] = useState(false)

  if (!open) return null
  const cfg = WORLDS[worldId]
  const isSanta = worldId === 'santa'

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
      <div className={`watchlist-modal support-modal ${isSanta ? 'santa-theme' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{cfg.support.modalTitle}</div>
          <button className="icon-btn" onClick={handleClose}>✕</button>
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
                <div>✅ 사파리 · 산타마을 모든 월드 무료 개방</div>
                <div>✅ 후원권 및 광고 제거 권한은 모든 월드에 공통 적용</div>
                <div>✅ 후원 여부와 무관하게 실제 증시 데이터·등락률 동일 유지</div>
              </div>
              <button className={`support-action-btn ${isSanta ? 'santa' : ''}`} onClick={handleTrigger}>
                {isSanta ? <Gift size={16} /> : <Heart size={16} />}
                <span>{isSanta ? '동물 친구들에게 크리스마스 선물 보내기' : '동물 친구들에게 사료 보내기'}</span>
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
