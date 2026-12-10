import React from 'react'
import { GAUGE_TICKS } from '../engine/safariEngine'

export const RateGauge: React.FC = () => {
  return (
    <aside className="rate-gauge" aria-label="등락률 기준 눈금">
      <div className="gauge-bar">
        <div className="gauge-fill" />
      </div>
      <div className="gauge-ticks">
        {GAUGE_TICKS.map((t) => (
          <div
            key={t}
            className={`gauge-tick ${t > 0 ? 'up' : t < 0 ? 'down' : 'flat'}`}
          >
            <span className="tick-mark" />
            <span className="tick-label">{t > 0 ? `+${t}%` : `${t}%`}</span>
          </div>
        ))}
      </div>
    </aside>
  )
}
