import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { useForestSupport } from './useForestSupport'
import { AdBanner } from './components/AdBanner'
import { DebugPanel } from './components/DebugPanel'
import { GlossaryModal } from './components/GlossaryModal'
import { MarketSummaryPanel } from './components/MarketSummaryPanel'
import { NewsTickerBar } from './components/NewsTickerBar'
import { ObservationControls } from './components/ObservationControls'
import { RateGauge } from './components/RateGauge'
import { StockDetailPanel } from './components/StockDetailPanel'
import { useForestTraffic } from './useForestTraffic'
import { SupportModal } from './components/SupportModal'
import { TopBar } from './components/TopBar'
import { getAnimalProfile } from './data/animals'
import { loadSavedMarket, saveSelectedMarket } from './data/markets'
import { createTestMarketSnapshot, type TestScenarioId } from './data/mockData'
import { SafariAudioManager } from './engine/audio'
import type { DialogueFrequency } from './engine/dialogueManager'
import { getKstTimePhase, resolveWeather, SafariEngine } from './engine/safariEngine'
import { loadSavedWorld, saveSelectedWorld, type ActiveWorldId } from './worlds/worldRegistry'
import type {
  MarketSnapshot,
  MarketType,
  ObservationTarget,
  StockItem,
  TimePhaseOverride,
  WeatherOverride,
} from './types/market'

const WATCHLIST_KEY = 'stocksafari_watchlist_v1'
const AUDIO_KEY = 'stocksafari_audio_v1'

export const App: React.FC = () => {
  const forestSupport = useForestSupport()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<SafariEngine | null>(null)
  const audioRef = useRef<SafariAudioManager | null>(null)

  const [market, setMarket] = useState<MarketType>(() => loadSavedMarket())
  const [worldId, setWorldId] = useState<ActiveWorldId>(() => loadSavedWorld())
  useForestTraffic(worldId)
  const [worldTransition, setWorldTransition] = useState(false)
  const [supportOpen, setSupportOpen] = useState(() => new URLSearchParams(window.location.search).get('panel')==='gift')
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)

  const [isTestMode, setIsTestMode] = useState(false)
  const [testScenario, setTestScenario] = useState<TestScenarioId>('bull')
  const [timeOverride, setTimeOverride] = useState<TimePhaseOverride>('auto')
  const [weatherOverride, setWeatherOverride] = useState<WeatherOverride>('auto')
  const [dialogueFreq, setDialogueFreq] = useState<DialogueFrequency>('normal')

  const [selectedStock, setSelectedStock] = useState<StockItem | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [showForces, setShowForces] = useState(true)
  const [observation, setObservation] = useState<ObservationTarget>({ type: 'overview' })
  const [autoTour, setAutoTour] = useState(false)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [density, setDensity] = useState(1)
  const [uiHidden, setUiHidden] = useState(false)
  const [fps, setFps] = useState(60)

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WATCHLIST_KEY) || '["005930","000660"]')
    } catch {
      return ['005930', '000660']
    }
  })
  const [watchlistOpen, setWatchlistOpen] = useState(false)
  const [glossaryOpen, setGlossaryOpen] = useState(false)
  const [debugOpen, setDebugOpen] = useState(false)

  const [audioSettings, setAudioSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(AUDIO_KEY) || '{"muted":false,"musicVolume":55,"sfxVolume":65}')
    } catch {
      return { muted: false, musicVolume: 55, sfxVolume: 65 }
    }
  })

  // Initialize AudioManager
  useEffect(() => {
    const mgr = new SafariAudioManager(audioSettings)
    mgr.setWorld(worldId)
    audioRef.current = mgr
    const unlock = () => mgr.unlock()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      mgr.dispose()
    }
  }, [])

  useEffect(() => {
    audioRef.current?.configure(audioSettings)
    localStorage.setItem(AUDIO_KEY, JSON.stringify(audioSettings))
  }, [audioSettings])

  useEffect(() => {
    localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist))
    engineRef.current?.setWatchlist(watchlist)
  }, [watchlist])

  const handleSelectStock = useCallback((stock: StockItem) => {
    setSelectedStock(stock)
    engineRef.current?.setSelectedCode(stock.code)
    const profile = getAnimalProfile(stock.code, stock.name)
    if (profile.species === 'lion' || profile.species === 'whiteTiger') {
      audioRef.current?.playEffect('lion')
    } else if (profile.species === 'crane' || profile.species === 'flamingo' || profile.species === 'parrot') {
      audioRef.current?.playEffect('eagle')
    } else {
      audioRef.current?.playEffect('click')
    }
  }, [])

  // Initialize Canvas Engine
  useEffect(() => {
    if (!canvasRef.current) return
    const engine = new SafariEngine(canvasRef.current, {
      onSelectStock: handleSelectStock,
      onStats: (f) => setFps(f),
      onClickSanta: () => audioRef.current?.playEffect('santa_appear'),
    })
    engine.setWatchlist(watchlist)
    engine.setWorld(worldId)
    engineRef.current = engine
    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [handleSelectStock])

  const handleChangeWorld = useCallback((nextWorld: ActiveWorldId) => {
    if (nextWorld === worldId) return
    saveSelectedWorld(nextWorld)
    setWorldTransition(true)
    setWorldId(nextWorld)
    engineRef.current?.setWorld(nextWorld)
    audioRef.current?.setWorld(nextWorld)
    audioRef.current?.playEffect(
      nextWorld === 'santa' ? 'sleigh_bells' : nextWorld === 'aquarium' ? 'whale_call' : 'world_switch'
    )
    setTimeout(() => setWorldTransition(false), 360)
  }, [worldId])

  // Sync engine settings
  useEffect(() => {
    engineRef.current?.setShowForces(showForces)
  }, [showForces])
  useEffect(() => {
    engineRef.current?.setSpeed(speed)
  }, [speed])
  useEffect(() => {
    engineRef.current?.setPaused(paused)
  }, [paused])
  useEffect(() => {
    engineRef.current?.setDensity(density)
  }, [density])
  useEffect(() => {
    engineRef.current?.setDialogueFrequency(dialogueFreq)
  }, [dialogueFreq])
  useEffect(() => {
    engineRef.current?.setTimeOverride(timeOverride)
    engineRef.current?.setWeatherOverride(weatherOverride)
    const phase = getKstTimePhase(timeOverride)
    const weather = resolveWeather(weatherOverride, snapshot, phase)
    const rate = snapshot?.index.changeRate ?? 0
    const bgmMood =
      phase === 'night'
        ? 'night'
        : weather === 'rain' || rate <= -1.0
          ? 'rain'
          : weather === 'clear' && rate >= 1.0
            ? 'bull'
            : weather === 'cloudy' || weather === 'foggy'
              ? 'cloudy'
              : 'day'
    audioRef.current?.setTimeTrack(bgmMood)
    audioRef.current?.setAmbienceKind(
      weather === 'rain'
        ? 'rain'
        : weather === 'windy' || weather === 'cloudy'
          ? 'wind'
          : phase === 'night'
            ? 'night'
            : 'nature'
    )
  }, [timeOverride, weatherOverride, snapshot])

  // Keyboard shortcut Ctrl+Shift+D for Debug Panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault()
        setDebugOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Fetch Real Market Data or Apply Test Mode
  useEffect(() => {
    if (isTestMode) {
      const testSnap = createTestMarketSnapshot(market, testScenario)
      setSnapshot(testSnap)
      setApiError(null)
      engineRef.current?.setSnapshot(testSnap)
      return
    }

    let cancelled = false
    const load = async () => {
      try {
        const res = await fetch(`/api/market?market=${market}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data: MarketSnapshot = await res.json()
        if (cancelled) return
        setSnapshot(data)
        setApiError(data.stale ? data.errorMessage ?? '지연 데이터 표시 중' : null)
        engineRef.current?.setSnapshot(data)
        setSelectedStock((prev) => (prev ? data.stocks.find((s) => s.code === prev.code) ?? prev : null))
      } catch (err) {
        if (!cancelled) {
          setApiError(err instanceof Error ? err.message : '실제 데이터 연결 대기 중')
        }
      }
    }

    void load()
    const timer = setInterval(load, 20_000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [market, isTestMode, testScenario])

  const toggleWatchlist = (code: string) => {
    audioRef.current?.playEffect('click')
    setWatchlist((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]))
  }

  const handleChangeObservation = (target: ObservationTarget) => {
    setAutoTour(false)
    setObservation(target)
    engineRef.current?.setAutoTour(false)
    engineRef.current?.setObservation(target)
    if (target.type === 'ants') audioRef.current?.playEffect('ant_march')
    else if (target.type === 'eagles') audioRef.current?.playEffect('eagle')
    else if (target.type === 'elephants') audioRef.current?.playEffect('elephant')
    else audioRef.current?.playEffect('click')
  }

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {})
    } else {
      void document.exitFullscreen().catch(() => {})
    }
  }

  return (
    <div className="app-shell">
      <Analytics />
      {!uiHidden && (
        <TopBar
          market={market}
          worldId={worldId}
          snapshot={snapshot}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectStock={(s) => {
            handleSelectStock(s)
            handleChangeObservation({ type: 'stock', code: s.code })
          }}
          onChangeMarket={(m) => {
            if (m === market) return
            audioRef.current?.playEffect('click')
            saveSelectedMarket(m)
            setSelectedStock(null)
            setMarket(m)
          }}
          onChangeWorld={handleChangeWorld}
          onOpenSupport={() => {
            audioRef.current?.playEffect('click')
            setSupportOpen(true)
          }}
          showForces={showForces}
          onToggleForces={() => setShowForces((v) => !v)}
          watchlistCount={watchlist.length}
          onOpenWatchlist={() => setWatchlistOpen(true)}
          onOpenGlossary={() => setGlossaryOpen(true)}
          muted={audioSettings.muted}
          onToggleMute={() => setAudioSettings((s: typeof audioSettings) => ({ ...s, muted: !s.muted }))}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenSettings={() => setDebugOpen(true)}
        />
      )}

      <main className={`safari-stage ${worldTransition ? 'world-transitioning' : ''}`}>
        <canvas ref={canvasRef} className="safari-canvas" />

        {!uiHidden && <RateGauge />}

        {!uiHidden && (
          <NewsTickerBar
            forestSupport={forestSupport}
            worldId={worldId}
            snapshot={snapshot}
            phase={getKstTimePhase(timeOverride)}
            weather={resolveWeather(weatherOverride, snapshot, getKstTimePhase(timeOverride))}
          />
        )}

        {apiError && !uiHidden && (
          <div className="api-alert">
            ⚠️ {apiError} (마지막 정상 데이터 유지 또는 설정에서 테스트 모드 전환 가능)
          </div>
        )}

        {!uiHidden && !selectedStock && (
          <MarketSummaryPanel
            snapshot={snapshot}
            onSelectStock={(s) => {
              handleSelectStock(s)
              handleChangeObservation({ type: 'stock', code: s.code })
            }}
          />
        )}

        {!uiHidden && selectedStock && snapshot && (
          <StockDetailPanel
            stock={selectedStock}
            marketFlow={snapshot.investorFlow}
            isTestData={snapshot.isTestData}
            isWatchlisted={watchlist.includes(selectedStock.code)}
            onToggleWatchlist={toggleWatchlist}
            onFollowStock={(code) => handleChangeObservation({ type: 'stock', code })}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onClose={() => {
              setSelectedStock(null)
              engineRef.current?.setSelectedCode(null)
            }}
          />
        )}

        <ObservationControls
          observation={observation}
          onChangeObservation={handleChangeObservation}
          autoTour={autoTour}
          onToggleAutoTour={() => {
            const next = !autoTour
            setAutoTour(next)
            engineRef.current?.setAutoTour(next)
          }}
          paused={paused}
          onTogglePause={() => setPaused((p) => !p)}
          speed={speed}
          onChangeSpeed={setSpeed}
          dialogueFreq={dialogueFreq}
          onToggleDialogue={() => setDialogueFreq((f) => (f === 'off' ? 'normal' : 'off'))}
          uiHidden={uiHidden}
          onToggleUiHidden={() => setUiHidden((u) => !u)}
          onZoomIn={() => engineRef.current?.zoomBy(1.2)}
          onZoomOut={() => engineRef.current?.zoomBy(0.82)}
          onReset={() => {
            setAutoTour(false)
            setObservation({ type: 'overview' })
            engineRef.current?.resetCamera()
          }}
        />
      </main>

      {!uiHidden && forestSupport && !forestSupport.active && <AdBanner slotName="safari-main-bottom" variant="bottom" />}

      {watchlistOpen && snapshot && (
        <div className="modal-backdrop" onClick={() => setWatchlistOpen(false)}>
          <div className="watchlist-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">⭐ 관심 종목 ({watchlist.length})</div>
              <button className="icon-btn" onClick={() => setWatchlistOpen(false)}>✕</button>
            </div>
            <div className="watchlist-body">
              {snapshot.stocks.filter((s) => watchlist.includes(s.code)).length === 0 ? (
                <p className="muted-empty">현재 {market} 시가총액 상위 종목 중 관심 등록된 종목이 없습니다.</p>
              ) : (
                snapshot.stocks
                  .filter((s) => watchlist.includes(s.code))
                  .map((s) => (
                    <button
                      key={s.code}
                      className="top-stock-btn"
                      onClick={() => {
                        handleSelectStock(s)
                        handleChangeObservation({ type: 'stock', code: s.code })
                        setWatchlistOpen(false)
                      }}
                    >
                      <span>{getAnimalProfile(s.code, s.name).emoji} {s.name}</span>
                      <span className={s.changeRate > 0 ? 'up' : s.changeRate < 0 ? 'down' : ''}>
                        {s.price.toLocaleString()}원 ({s.changeRate > 0 ? '+' : ''}{s.changeRate.toFixed(2)}%)
                      </span>
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      <GlossaryModal open={glossaryOpen} onClose={() => setGlossaryOpen(false)} />

      <SupportModal
        open={supportOpen}
        worldId={worldId}
        account={forestSupport}
        onClose={() => {
          setSupportOpen(false)
          const url=new URL(window.location.href)
          if(url.searchParams.get('panel')==='gift'){
            url.searchParams.delete('panel')
            history.replaceState(history.state,'',url.pathname+url.search+url.hash)
          }
        }}
        onSendSupport={() => {
          audioRef.current?.playEffect(
            worldId === 'santa' ? 'gift_deliver' : worldId === 'aquarium' ? 'bubble_pop' : 'click'
          )
          engineRef.current?.triggerSupportCelebration()
        }}
      />

      <DebugPanel
        open={debugOpen}
        account={forestSupport}
        onClose={() => setDebugOpen(false)}
        isTestMode={isTestMode}
        scenario={testScenario}
        onSetRealMode={() => {
          setIsTestMode(false)
          setDebugOpen(false)
        }}
        onSelectScenario={(id) => {
          setIsTestMode(true)
          setTestScenario(id)
        }}
        timeOverride={timeOverride}
        onChangeTimeOverride={setTimeOverride}
        weatherOverride={weatherOverride}
        onChangeWeatherOverride={setWeatherOverride}
        dialogueFreq={dialogueFreq}
        onChangeDialogueFreq={setDialogueFreq}
        density={density}
        onChangeDensity={setDensity}
        speed={speed}
        onChangeSpeed={setSpeed}
        fps={fps}
        snapshot={snapshot}
        musicVol={audioSettings.musicVolume}
        sfxVol={audioSettings.sfxVolume}
        onChangeMusicVol={(v) => setAudioSettings((s: typeof audioSettings) => ({ ...s, musicVolume: v }))}
        onChangeSfxVol={(v) => setAudioSettings((s: typeof audioSettings) => ({ ...s, sfxVolume: v }))}
      />
    </div>
  )
}
export default App
