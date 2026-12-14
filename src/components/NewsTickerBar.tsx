import React, { useEffect, useMemo, useState } from 'react'
import { Radio, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { buildAquariumNarrations, buildSafariNarrations, buildSantaNarrations } from '../data/narrator'
import type { ForestSupport } from '../useForestSupport'
import type { MarketSnapshot, TimePhaseOverride, WeatherOverride } from '../types/market'
import type { ActiveWorldId } from '../worlds/worldRegistry'

interface NewsTickerBarProps {
  forestSupport?: ForestSupport | null
  worldId: ActiveWorldId
  snapshot: MarketSnapshot | null
  phase: Exclude<TimePhaseOverride, 'auto'>
  weather: Exclude<WeatherOverride, 'auto'>
}

export const NewsTickerBar: React.FC<NewsTickerBarProps> = ({ worldId, snapshot, phase, weather, forestSupport }) => {
  const items = useMemo(
    () =>
      worldId === 'santa'
        ? buildSantaNarrations(snapshot, phase, weather)
        : worldId === 'aquarium'
          ? buildAquariumNarrations(snapshot, phase, weather)
          : buildSafariNarrations(snapshot, phase, weather),
    [worldId, snapshot, phase, weather]
  )
  const [idx, setIdx] = useState(0)
  const [ttsOn, setTtsOn] = useState(false)
  const [feedOpen, setFeedOpen] = useState(false)
  const [hovered, setHovered] = useState(false)

  const current = items[idx % Math.max(1, items.length)] ?? items[0]

  useEffect(() => {
    if (hovered || !current) return

    // If TTS is on, let utterance.onend advance to the next item after a short pause
    if (ttsOn && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(current.text)
      utter.lang = 'ko-KR'
      utter.rate = 0.98
      utter.pitch = 1.0
      let nextTimer: ReturnType<typeof setTimeout> | undefined
      utter.onend = () => {
        nextTimer = setTimeout(() => {
          setIdx((prev) => (prev + 1) % Math.max(1, items.length))
        }, 2500)
      }
      window.speechSynthesis.speak(utter)
      return () => {
        if (nextTimer) clearTimeout(nextTimer)
      }
    }

    // Generous reading duration: 15s ~ 22s based on sentence length
    const readMs = Math.max(15000, Math.min(22000, current.text.length * 260))
    const timer = setTimeout(() => {
      setIdx((prev) => (prev + 1) % Math.max(1, items.length))
    }, readMs)
    return () => clearTimeout(timer)
  }, [idx, items.length, hovered, ttsOn, current])

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const toggleTts = () => {
    const next = !ttsOn
    setTtsOn(next)
    if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  return (
    <div
      className="news-ticker-bar"
      aria-live="polite"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <span className="ticker-badge">
        <Radio size={12} /> {current?.tag ?? '시황'}
      </span>
      <span className="ticker-text">{current?.text}</span>
      <div className="ticker-actions">
        {forestSupport?.login && !forestSupport.member && <a className="ticker-btn" href="/api/forest?action=login&from=public">로그인</a>}
        {forestSupport?.showFeed && <button className="ticker-btn" aria-expanded={feedOpen} onClick={() => setFeedOpen(v=>!v)}>밥 주기</button>}
        {forestSupport?.showFeed && feedOpen && <div className="forest-feed-panel" role="dialog" aria-label="관리인 김봉구의 사료 후원 안내">
          <button className="ticker-btn forest-feed-close" aria-label="후원 안내 닫기" onClick={()=>setFeedOpen(false)}>✕</button>
          <strong>관리인 김봉구</strong>
          <p>밥을 주시면 광고를 치워드릴게요.</p>
          {forestSupport.active ? <p>이미 후원자이시네요. 광고는 제가 치워놓았습니다.</p>
            : forestSupport.expired ? <p>죄송합니다. 다시 광고를 주워 왔습니다.</p> : null}
          {!forestSupport.active && forestSupport.plans ? <ul>{Object.entries(forestSupport.plans).map(([id,p])=><li key={id}><a href={p.url} target="_blank" rel="noreferrer">{p.title} · {p.amount.toLocaleString('ko-KR')}원 / {p.days}일{id==='annual'?' (하루 10원)':''}</a></li>)}</ul>
            : !forestSupport.active && forestSupport.admin ? <p>관리자 테스트 중이에요. 실제 결제는 열려 있지 않아요.</p> : null}
          {forestSupport.admin && <a href="/admin">관리사무소</a>}
          {forestSupport.csrf && <form method="post" action="/api/forest">
            <input type="hidden" name="action" value="logout" /><input type="hidden" name="csrf" value={forestSupport.csrf} />
            <button className="ticker-btn" type="submit">로그아웃</button>
          </form>}
        </div>}
        <button
          className="ticker-btn"
          onClick={() => setIdx((i) => (i + 1) % Math.max(1, items.length))}
          title="다음 중계 보기"
        >
          <SkipForward size={12} />
        </button>
        <button
          className={`ticker-btn ticker-tts ${ttsOn ? 'active' : ''}`}
          onClick={toggleTts}
          title={ttsOn ? '음성 내레이션 끄기' : '음성 내레이션 켜기 (한국어 TTS)'}
        >
          {ttsOn ? <Volume2 size={12} /> : <VolumeX size={12} />}
          <span>{ttsOn ? '음성 ON' : '음성'}</span>
        </button>
      </div>
    </div>
  )
}
