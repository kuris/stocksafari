import React, { useEffect, useMemo, useState } from 'react'
import { Radio, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { buildSafariNarrations } from '../data/narrator'
import type { MarketSnapshot, TimePhaseOverride, WeatherOverride } from '../types/market'

interface NewsTickerBarProps {
  snapshot: MarketSnapshot | null
  phase: Exclude<TimePhaseOverride, 'auto'>
  weather: Exclude<WeatherOverride, 'auto'>
}

export const NewsTickerBar: React.FC<NewsTickerBarProps> = ({ snapshot, phase, weather }) => {
  const items = useMemo(() => buildSafariNarrations(snapshot, phase, weather), [snapshot, phase, weather])
  const [idx, setIdx] = useState(0)
  const [ttsOn, setTtsOn] = useState(false)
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
