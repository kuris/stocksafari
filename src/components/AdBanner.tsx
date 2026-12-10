import React from 'react'

interface AdBannerProps {
  slotName: string
  variant?: 'bottom' | 'panel'
}

/**
 * Google AdSense 영역 (계정: ca-pub-3321070604000141)
 * - 도메인 승인 전까지는 개발/심사 대기 플레이스홀더로 표시하며,
 *   사파리 핵심 화면을 가리거나 클릭을 유도하는 UI를 사용하지 않는다.
 */
export const AdBanner: React.FC<AdBannerProps> = ({ slotName, variant = 'bottom' }) => {
  return (
    <div
      className={`ad-banner ad-${variant}`}
      data-ad-client="ca-pub-3321070604000141"
      data-ad-slot={slotName}
      aria-label="광고 영역"
    >
      <span className="ad-tag">AD</span>
      <span className="ad-text">
        Google AdSense ({slotName}) · 사파리 관찰을 방해하지 않는 안전한 광고 영역
      </span>
    </div>
  )
}
