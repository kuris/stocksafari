import React, { useEffect, useRef } from 'react'

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

interface AdBannerProps {
  slotName: string
  variant?: 'bottom' | 'panel'
}

/**
 * Google AdSense 광고 컴포넌트 (ca-pub-3321070604000141 / stock.chatgpts.kr)
 * - 사파리 핵심 화면을 가리거나 클릭을 유도하는 UI 없이 하단/패널 하단에 배치한다.
 */
export const AdBanner: React.FC<AdBannerProps> = ({ slotName, variant = 'bottom' }) => {
  const pushedRef = useRef(false)

  useEffect(() => {
    if (pushedRef.current) return
    pushedRef.current = true
    try {
      ;(window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {
      // 광고 차단기 또는 심사 대기 상태에서도 안전하게 무시
    }
  }, [])

  return (
    <div className={`ad-banner ad-${variant}`} aria-label="광고 영역">
      <ins
        className="adsbygoogle"
        style={{
          display: 'block',
          width: '100%',
          height: variant === 'bottom' ? '40px' : '60px',
        }}
        data-ad-client="ca-pub-3321070604000141"
        data-ad-slot={slotName}
        data-ad-format={variant === 'bottom' ? 'horizontal' : 'auto'}
        data-full-width-responsive="true"
      />
    </div>
  )
}
