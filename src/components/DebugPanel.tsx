import React from 'react'
import { X, Bug } from 'lucide-react'
import type { ForestSupport } from '../useForestSupport'
import { OrderCancellationHelp } from './OrderCancellationHelp'
import { TEST_SCENARIOS, type TestScenarioId } from '../data/mockData'
import type { DialogueFrequency } from '../engine/dialogueManager'
import type { MarketSnapshot, TimePhaseOverride, WeatherOverride } from '../types/market'

interface DebugPanelProps {
  open: boolean
  account: ForestSupport | null
  onClose: () => void
  isTestMode: boolean
  scenario: TestScenarioId
  onSetRealMode: () => void
  onSelectScenario: (id: TestScenarioId) => void
  timeOverride: TimePhaseOverride
  onChangeTimeOverride: (t: TimePhaseOverride) => void
  weatherOverride: WeatherOverride
  onChangeWeatherOverride: (w: WeatherOverride) => void
  dialogueFreq: DialogueFrequency
  onChangeDialogueFreq: (f: DialogueFrequency) => void
  density: number
  onChangeDensity: (d: number) => void
  speed: number
  onChangeSpeed: (s: number) => void
  fps: number
  snapshot: MarketSnapshot | null
  musicVol: number
  sfxVol: number
  onChangeMusicVol: (v: number) => void
  onChangeSfxVol: (v: number) => void
}

export const DebugPanel: React.FC<DebugPanelProps> = ({
  open,
  account,
  onClose,
  isTestMode,
  scenario,
  onSetRealMode,
  onSelectScenario,
  timeOverride,
  onChangeTimeOverride,
  weatherOverride,
  onChangeWeatherOverride,
  dialogueFreq,
  onChangeDialogueFreq,
  density,
  onChangeDensity,
  speed,
  onChangeSpeed,
  fps,
  snapshot,
  musicVol,
  sfxVol,
  onChangeMusicVol,
  onChangeSfxVol,
}) => {
  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="debug-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <Bug size={17} />
            <span>설정 & 개발자 디버그 패널</span>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {(account?.login || account?.member) && (
          <section className="debug-section settings-account-line" aria-label="계정">
            <span className="settings-account-label">계정</span>
            {account.member ? (
              <div className="support-utilities">
                <span>Google 로그인됨</span>
                {account.csrf && <form method="post" action="/api/forest"><input type="hidden" name="action" value="logout" /><input type="hidden" name="csrf" value={account.csrf} /><button type="submit">로그아웃</button></form>}
              </div>
            ) : <a className="settings-account-login" href="/api/forest?action=login&amp;from=public">Google로 로그인</a>}
          </section>
        )}

        <OrderCancellationHelp contactEmail={account?.contactEmail} />

        <div className="debug-section">
          <div className="debug-label">🔊 오디오 볼륨</div>
          <label className="slider-row">
            <span>배경음악 ({musicVol}%)</span>
            <input type="range" min={0} max={100} value={musicVol} onChange={(e) => onChangeMusicVol(Number(e.target.value))} />
          </label>
          <label className="slider-row">
            <span>자연·동물 효과음 ({sfxVol}%)</span>
            <input type="range" min={0} max={100} value={sfxVol} onChange={(e) => onChangeSfxVol(Number(e.target.value))} />
          </label>
        </div>

        <div className="debug-section">
          <div className="debug-label">📡 데이터 소스 전환</div>
          <div className="chip-grid">
            <button className={!isTestMode ? 'chip active' : 'chip'} onClick={onSetRealMode}>
              실제 국내 증시 데이터
            </button>
            {TEST_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                className={isTestMode && scenario === sc.id ? 'chip active-test' : 'chip'}
                onClick={() => onSelectScenario(sc.id)}
                title={sc.desc}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="debug-section">
          <div className="debug-label">🕒 시간대 / 장 운영 상태 시뮬레이션</div>
          <div className="chip-grid">
            {(
              [
                ['auto', '실제 KST 시간'],
                ['premarket', '장 시작 전'],
                ['intraday', '정규장 중'],
                ['afterhours', '장 마감·노을'],
                ['night', '야간 숲'],
                ['holiday', '휴장일'],
              ] as Array<[TimePhaseOverride, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                className={timeOverride === k ? 'chip active' : 'chip'}
                onClick={() => onChangeTimeOverride(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="debug-section">
          <div className="debug-label">🌦️ 날씨 · 사운드 환경 시뮬레이션</div>
          <div className="chip-grid">
            {(
              [
                ['auto', '자동 (장세 연동)'],
                ['clear', '☀️ 맑음'],
                ['cloudy', '☁️ 흐림'],
                ['rain', '🌧️ 비'],
                ['windy', '🍃 바람'],
                ['foggy', '🌫️ 안개'],
              ] as Array<[WeatherOverride, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                className={weatherOverride === k ? 'chip active' : 'chip'}
                onClick={() => onChangeWeatherOverride(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="debug-section">
          <div className="debug-label">💬 동물 자동 대사 빈도</div>
          <div className="chip-grid">
            {(
              [
                ['off', '끄기'],
                ['low', '낮음'],
                ['normal', '보통'],
                ['high', '자주'],
              ] as Array<[DialogueFrequency, string]>
            ).map(([k, label]) => (
              <button
                key={k}
                className={dialogueFreq === k ? 'chip active' : 'chip'}
                onClick={() => onChangeDialogueFreq(k)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="debug-section">
          <div className="debug-label">⚙️ 시뮬레이션 성능 & 밀도</div>
          <label className="slider-row">
            <span>세력 캐릭터 수 ({Math.round(density * 100)}%)</span>
            <input type="range" min={0.5} max={1.5} step={0.1} value={density} onChange={(e) => onChangeDensity(Number(e.target.value))} />
          </label>
          <label className="slider-row">
            <span>애니메이션 속도 ({speed}x)</span>
            <input type="range" min={0.5} max={3} step={0.5} value={speed} onChange={(e) => onChangeSpeed(Number(e.target.value))} />
          </label>
        </div>

        <div className="debug-status">
          <div>FPS: <strong>{fps}</strong></div>
          <div>상태: <strong>{snapshot?.dataStatus ?? 'LOADING'}</strong></div>
          <div>출처: <strong>{snapshot?.source ?? '-'}</strong></div>
          <div>캐시: <strong>{snapshot?.cached ? 'HIT' : 'FRESH'}</strong></div>
        </div>
      </div>
    </div>
  )
}
