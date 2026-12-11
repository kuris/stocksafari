import React, { useMemo, useState } from 'react'
import { Eye, EyeOff, Gift, Heart, Maximize2, Search, Settings, Star, Volume2, VolumeX, BookOpen } from 'lucide-react'
import type { MarketSnapshot, MarketType, StockItem } from '../types/market'
import { VISIBLE_WORLD_LIST, WORLDS, type ActiveWorldId } from '../worlds/worldRegistry'

interface TopBarProps {
  market: MarketType
  worldId: ActiveWorldId
  snapshot: MarketSnapshot | null
  searchQuery: string
  onSearchChange: (q: string) => void
  onSelectStock: (s: StockItem) => void
  onChangeMarket: (m: MarketType) => void
  onChangeWorld: (w: ActiveWorldId) => void
  onOpenSupport: () => void
  showForces: boolean
  onToggleForces: () => void
  watchlistCount: number
  onOpenWatchlist: () => void
  onOpenGlossary: () => void
  muted: boolean
  onToggleMute: () => void
  onToggleFullscreen: () => void
  onOpenSettings: () => void
}

export const TopBar: React.FC<TopBarProps> = ({
  market,
  worldId,
  snapshot,
  searchQuery,
  onSearchChange,
  onSelectStock,
  onChangeMarket,
  onChangeWorld,
  onOpenSupport,
  showForces,
  onToggleForces,
  watchlistCount,
  onOpenWatchlist,
  onOpenGlossary,
  muted,
  onToggleMute,
  onToggleFullscreen,
  onOpenSettings,
}) => {
  const [searchFocused, setSearchFocused] = useState(false)

  const searchResults = useMemo(() => {
    if (!snapshot || !searchQuery.trim()) return []
    const q = searchQuery.trim().toLowerCase()
    return snapshot.stocks.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    ).slice(0, 6)
  }, [snapshot, searchQuery])

  const idx = snapshot?.index
  const isUp = (idx?.changeRate ?? 0) > 0
  const isDown = (idx?.changeRate ?? 0) < 0

  const statusBadge = snapshot?.isTestData
    ? { label: `테스트 (${snapshot.testScenarioName})`, cls: 'badge-test' }
    : snapshot?.stale
      ? { label: '지연/캐시', cls: 'badge-warn' }
      : snapshot?.dataStatus === 'REALTIME'
        ? { label: '실시간', cls: 'badge-live' }
        : { label: '장마감', cls: 'badge-close' }

  const timeLabel = snapshot?.timestamp
    ? new Date(snapshot.timestamp).toLocaleTimeString('ko-KR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      })
    : '--:--:--'

  const activeWorld = WORLDS[worldId]

  return (
    <header className={`topbar world-${worldId}`} style={{ background: activeWorld.topBarBg }}>
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-emoji">{activeWorld.emoji}</span>
          <div>
            <div className="brand-title">{worldId === 'santa' ? '산타마을' : '증권의 숲'}</div>
            <div className="brand-sub">{activeWorld.subtitle}</div>
          </div>
        </div>

        <div className="market-switch" role="group" aria-label="증시 선택">
          <button
            className={market === 'KOSPI' ? 'active' : ''}
            onClick={() => onChangeMarket('KOSPI')}
          >
            KOSPI
          </button>
          <button
            className={market === 'KOSDAQ' ? 'active' : ''}
            onClick={() => onChangeMarket('KOSDAQ')}
          >
            KOSDAQ
          </button>
        </div>

        <div className="world-switch" role="group" aria-label="월드 선택">
          {VISIBLE_WORLD_LIST.map((w) => (
            <button
              key={w.id}
              className={worldId === w.id ? 'active' : ''}
              style={worldId === w.id ? { background: w.accentColor, color: '#fff' } : undefined}
              onClick={() => onChangeWorld(w.id as ActiveWorldId)}
              title={`${w.name} 월드로 전환`}
            >
              <span>{w.emoji}</span>
              <span>{w.name}</span>
            </button>
          ))}
        </div>

        {idx && (
          <div className="index-pill" title={`출처: ${snapshot?.source ?? ''}`}>
            <span className={`status-badge ${statusBadge.cls}`}>
              <span className="dot" />
              {statusBadge.label}
            </span>
            <span className="idx-val">{idx.closePrice.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}</span>
            <span className={`idx-rate ${isUp ? 'up' : isDown ? 'down' : ''}`}>
              {idx.changeRate > 0 ? '+' : ''}{idx.changeRate.toFixed(2)}%
            </span>
            <span className="idx-time hide-mobile">{timeLabel} 기준</span>
          </div>
        )}
      </div>

      <div className="topbar-right">
        <div className="search-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            placeholder="종목 이름/코드 검색"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          />
          {searchFocused && searchResults.length > 0 && (
            <div className="search-dropdown">
              {searchResults.map((s) => (
                <button
                  key={s.code}
                  className="search-item"
                  onMouseDown={() => {
                    onSelectStock(s)
                    onSearchChange('')
                  }}
                >
                  <span>{s.name} <small>({s.code})</small></span>
                  <span className={s.changeRate > 0 ? 'up' : s.changeRate < 0 ? 'down' : ''}>
                    {s.changeRate > 0 ? '+' : ''}{s.changeRate.toFixed(2)}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          className={`top-btn ${showForces ? 'active' : ''}`}
          onClick={onToggleForces}
          title="투자 세력(개미/독수리/코끼리/드론) 표시 전환"
        >
          {showForces ? <Eye size={15} /> : <EyeOff size={15} />}
          <span className="hide-mobile">세력 보기</span>
        </button>

        <button className="top-btn" onClick={onOpenWatchlist} title="관심 종목">
          <Star size={15} />
          <span className="hide-mobile">관심({watchlistCount})</span>
        </button>

        <button className="top-btn" onClick={onOpenGlossary} title="주식 기초 용어 학습">
          <BookOpen size={15} />
          <span className="hide-mobile">용어</span>
        </button>

        <button
          className={`top-btn support-btn ${worldId === 'santa' ? 'santa-support' : ''}`}
          onClick={onOpenSupport}
          title={activeWorld.support.modalTitle}
        >
          {worldId === 'santa' ? <Gift size={15} /> : <Heart size={15} />}
          <span className="hide-mobile">{activeWorld.support.buttonLabel}</span>
        </button>

        <button className="top-btn icon-only" onClick={onToggleMute} title={muted ? '소리 켜기' : '음소거'}>
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>

        <button className="top-btn icon-only hide-mobile" onClick={onToggleFullscreen} title="전체 화면">
          <Maximize2 size={16} />
        </button>

        <button className="top-btn icon-only" onClick={onOpenSettings} title="설정 및 디버그">
          <Settings size={16} />
        </button>
      </div>
    </header>
  )
}
