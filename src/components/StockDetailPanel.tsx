import React, { useEffect, useState } from 'react'
import { X, Star, ExternalLink, Compass, BookOpen } from 'lucide-react'
import { getAnimalProfile } from '../data/animals'
import { buildBeginnerExplanations } from '../data/glossary'
import type { MarketInvestorFlow, StockDetailResponse, StockItem } from '../types/market'
import { AdBanner } from './AdBanner'

interface StockDetailPanelProps {
  stock: StockItem
  marketFlow: MarketInvestorFlow
  isTestData: boolean
  isWatchlisted: boolean
  onToggleWatchlist: (code: string) => void
  onFollowStock: (code: string) => void
  onOpenGlossary: () => void
  onClose: () => void
}

function formatCap(eok: number): string {
  if (eok >= 10000) {
    const jo = Math.floor(eok / 10000)
    const rem = eok % 10000
    return rem > 0 ? `${jo.toLocaleString()}조 ${rem.toLocaleString()}억` : `${jo.toLocaleString()}조`
  }
  return `${eok.toLocaleString()}억`
}

export const StockDetailPanel: React.FC<StockDetailPanelProps> = ({
  stock,
  marketFlow,
  isTestData,
  isWatchlisted,
  onToggleWatchlist,
  onFollowStock,
  onOpenGlossary,
  onClose,
}) => {
  const [detail, setDetail] = useState<StockDetailResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const profile = getAnimalProfile(stock.code, stock.name)

  useEffect(() => {
    if (isTestData) {
      setDetail(null)
      return
    }
    let cancelled = false
    setLoading(true)
    fetch(`/api/stock?code=${encodeURIComponent(stock.code)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled) setDetail(d)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [stock.code, isTestData])

  const recentFlow = detail?.dealTrendInfos?.[0]
  const explanations = buildBeginnerExplanations(stock, profile.speciesKo, marketFlow, recentFlow)

  const chartPts = detail?.chart ?? []
  const minP = chartPts.length ? Math.min(...chartPts.map((c) => c.close)) : 0
  const maxP = chartPts.length ? Math.max(...chartPts.map((c) => c.close)) : 1
  const svgPoints =
    chartPts.length > 1
      ? chartPts
          .map((pt, idx) => {
            const x = (idx / (chartPts.length - 1)) * 280
            const y = 64 - ((pt.close - minP) / Math.max(1, maxP - minP)) * 54
            return `${x.toFixed(1)},${y.toFixed(1)}`
          })
          .join(' ')
      : ''

  return (
    <aside className="detail-panel" role="dialog" aria-label={`${stock.name} 상세 정보`}>
      <div className="detail-header">
        <div className="detail-title-group">
          <span className="detail-emoji">{profile.emoji}</span>
          <div>
            <div className="detail-name">
              {stock.name} <span className="detail-code">{stock.code}</span>
            </div>
            <div className="detail-species">
              {profile.speciesKo} 캐릭터 · {detail?.sector ?? profile.sector}
            </div>
          </div>
        </div>
        <div className="detail-actions">
          <button
            className={`icon-btn ${isWatchlisted ? 'starred' : ''}`}
            onClick={() => onToggleWatchlist(stock.code)}
            title="관심 종목 등록/해제"
          >
            <Star size={17} fill={isWatchlisted ? 'currentColor' : 'none'} />
          </button>
          <button
            className="icon-btn"
            onClick={() => onFollowStock(stock.code)}
            title="카메라로 따라가기"
          >
            <Compass size={17} />
          </button>
          <button className="icon-btn" onClick={onClose} title="닫기">
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="detail-price-box">
        <div className="price-main">{stock.price.toLocaleString()}원</div>
        <div className={`price-rate ${stock.changeRate > 0 ? 'up' : stock.changeRate < 0 ? 'down' : ''}`}>
          {stock.change > 0 ? '+' : ''}{stock.change.toLocaleString()}원 ({stock.changeRate > 0 ? '+' : ''}{stock.changeRate.toFixed(2)}%)
        </div>
      </div>

      <div className="detail-grid">
        <div className="dg-item">
          <span>시가총액</span>
          <strong>{formatCap(stock.marketCapEok)}</strong>
        </div>
        <div className="dg-item">
          <span>거래량</span>
          <strong>{stock.volume.toLocaleString()}주</strong>
        </div>
        <div className="dg-item">
          <span>거래대금</span>
          <strong>{formatCap(stock.tradingValueEok)}</strong>
        </div>
        <div className="dg-item">
          <span>외인소진율</span>
          <strong>{detail?.foreignRate ?? '-'}</strong>
        </div>
      </div>

      <div className="detail-section beginner-box">
        <div className="section-title-row">
          <span>🌱 초보 투자자를 위한 쉬운 설명</span>
          <button className="mini-link-btn" onClick={onOpenGlossary}>
            <BookOpen size={13} /> 용어 사전
          </button>
        </div>
        <ul className="beginner-list">
          {explanations.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      {chartPts.length > 1 && (
        <div className="detail-section">
          <div className="section-title-row">
            <span>📈 최근 30일 일봉 추이</span>
            <small>{minP.toLocaleString()} ~ {maxP.toLocaleString()}원</small>
          </div>
          <svg viewBox="0 0 280 72" className="mini-chart-svg">
            <polyline
              fill="none"
              stroke={stock.changeRate >= 0 ? '#e11d48' : '#2563eb'}
              strokeWidth="2.2"
              points={svgPoints}
            />
          </svg>
        </div>
      )}

      {recentFlow && (
        <div className="detail-section">
          <div className="section-title-row">
            <span>🧭 종목별 수급 (확정 일별)</span>
            <small>{recentFlow.bizdate}</small>
          </div>
          <div className="flow-mini-grid">
            <div>
              <span>🐜 개인</span>
              <strong className={recentFlow.individualShares >= 0 ? 'up' : 'down'}>
                {recentFlow.individualShares > 0 ? '+' : ''}{recentFlow.individualShares.toLocaleString()}주
              </strong>
            </div>
            <div>
              <span>🦅 외국인</span>
              <strong className={recentFlow.foreignShares >= 0 ? 'up' : 'down'}>
                {recentFlow.foreignShares > 0 ? '+' : ''}{recentFlow.foreignShares.toLocaleString()}주
              </strong>
            </div>
            <div>
              <span>🐘 기관</span>
              <strong className={recentFlow.organShares >= 0 ? 'up' : 'down'}>
                {recentFlow.organShares > 0 ? '+' : ''}{recentFlow.organShares.toLocaleString()}주
              </strong>
            </div>
          </div>
        </div>
      )}

      <div className="detail-section">
        <div className="section-title-row">
          <span>🐾 {profile.speciesKo} & 기업 소개</span>
        </div>
        <p className="detail-desc">{profile.personality}</p>
        <p className="detail-desc muted">
          {loading ? '기업 정보를 불러오는 중...' : (detail?.description ?? '실제 데이터 모드에서 기업 개요가 표시됩니다.')}
        </p>
      </div>

      {detail?.news && detail.news.length > 0 && (
        <div className="detail-section">
          <div className="section-title-row">
            <span>📰 관련 뉴스</span>
          </div>
          <div className="news-list">
            {detail.news.map((n, idx) => (
              <a key={idx} href={n.url} target="_blank" rel="noreferrer" className="news-item">
                <span>
                  {n.title} <small style={{ color: '#94a3b8' }}>({n.officeName})</small>
                </span>
                <ExternalLink size={13} style={{ flexShrink: 0 }} />
              </a>
            ))}
          </div>
        </div>
      )}

      <AdBanner slotName="stock-detail-bottom" variant="panel" />
    </aside>
  )
}
