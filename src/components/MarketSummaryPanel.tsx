import React, { useState } from 'react'
import { ChevronRight, ChevronLeft, TrendingUp, Flame } from 'lucide-react'
import type { MarketSnapshot, StockItem } from '../types/market'

interface MarketSummaryPanelProps {
  snapshot: MarketSnapshot | null
  onSelectStock: (s: StockItem) => void
}

function formatEok(v: number): string {
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toLocaleString('ko-KR')}억`
}

export const MarketSummaryPanel: React.FC<MarketSummaryPanelProps> = ({ snapshot, onSelectStock }) => {
  const [collapsed, setCollapsed] = useState(false)

  if (!snapshot) return null
  const { breadth, investorFlow, stocks } = snapshot

  const topTurnover = [...stocks]
    .sort((a, b) => b.tradingValueEok - a.tradingValueEok)
    .slice(0, 4)

  if (collapsed) {
    return (
      <button
        className="summary-expand-btn"
        onClick={() => setCollapsed(false)}
        title="시장 요약 패널 열기"
      >
        <ChevronLeft size={18} />
        <span>시장 요약</span>
      </button>
    )
  }

  return (
    <aside className="summary-panel">
      <div className="summary-header">
        <div className="summary-title">
          <TrendingUp size={15} />
          <span>시장 요약 ({snapshot.market})</span>
        </div>
        <button className="collapse-btn" onClick={() => setCollapsed(true)} title="패널 접기">
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="summary-card">
        <div className="breadth-row">
          <span className="up">🔴 상승 {breadth.rise.toLocaleString()}</span>
          <span className="flat">⚪ 보합 {breadth.steady.toLocaleString()}</span>
          <span className="down">🔵 하락 {breadth.fall.toLocaleString()}</span>
        </div>
        <div className="breadth-bar">
          <div className="bar-up" style={{ width: `${(breadth.rise / Math.max(1, breadth.total)) * 100}%` }} />
          <div className="bar-flat" style={{ width: `${(breadth.steady / Math.max(1, breadth.total)) * 100}%` }} />
          <div className="bar-down" style={{ width: `${(breadth.fall / Math.max(1, breadth.total)) * 100}%` }} />
        </div>
      </div>

      <div className="summary-card">
        <div className="card-subtitle">세력 동향 (시장 전체 순매수)</div>
        <div className="flow-list">
          <div className="flow-row">
            <span>🐜 개인 (개미)</span>
            <strong className={investorFlow.personalEok >= 0 ? 'up' : 'down'}>
              {formatEok(investorFlow.personalEok)}
            </strong>
          </div>
          <div className="flow-row">
            <span>🦅 외국인</span>
            <strong className={investorFlow.foreignEok >= 0 ? 'up' : 'down'}>
              {formatEok(investorFlow.foreignEok)}
            </strong>
          </div>
          <div className="flow-row">
            <span>🐘 기관 (연기금 포함)</span>
            <strong className={investorFlow.institutionalEok >= 0 ? 'up' : 'down'}>
              {formatEok(investorFlow.institutionalEok)}
            </strong>
          </div>
          <div className="flow-row">
            <span>🤖 프로그램 (별도)</span>
            <strong className={investorFlow.programTotalEok >= 0 ? 'up' : 'down'}>
              {formatEok(investorFlow.programTotalEok)}
            </strong>
          </div>
        </div>
        <p className="flow-note">{investorFlow.note}</p>
      </div>

      <div className="summary-card">
        <div className="card-subtitle">
          <Flame size={13} /> 거래대금 상위 종목
        </div>
        <div className="top-stocks-list">
          {topTurnover.map((s) => (
            <button key={s.code} className="top-stock-btn" onClick={() => onSelectStock(s)}>
              <div className="ts-name">
                <span>{s.name}</span>
                <small>{s.tradingValueEok.toLocaleString()}억</small>
              </div>
              <span className={s.changeRate > 0 ? 'up' : s.changeRate < 0 ? 'down' : ''}>
                {s.changeRate > 0 ? '+' : ''}{s.changeRate.toFixed(2)}%
              </span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
