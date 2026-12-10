import React from 'react'
import { Pause, Play, RotateCcw, ZoomIn, ZoomOut, Compass, EyeOff, Eye, MessageCircle } from 'lucide-react'
import type { DialogueFrequency } from '../engine/dialogueManager'
import type { ObservationTarget } from '../types/market'

interface ObservationControlsProps {
  observation: ObservationTarget
  onChangeObservation: (t: ObservationTarget) => void
  autoTour: boolean
  onToggleAutoTour: () => void
  paused: boolean
  onTogglePause: () => void
  speed: number
  onChangeSpeed: (s: number) => void
  dialogueFreq: DialogueFrequency
  onToggleDialogue: () => void
  uiHidden: boolean
  onToggleUiHidden: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onReset: () => void
}

export const ObservationControls: React.FC<ObservationControlsProps> = ({
  observation,
  onChangeObservation,
  autoTour,
  onToggleAutoTour,
  paused,
  onTogglePause,
  speed,
  onChangeSpeed,
  dialogueFreq,
  onToggleDialogue,
  uiHidden,
  onToggleUiHidden,
  onZoomIn,
  onZoomOut,
  onReset,
}) => {
  if (uiHidden) {
    return (
      <button className="show-ui-fab" onClick={onToggleUiHidden} title="UI 다시 보기">
        <Eye size={16} /> UI 보기
      </button>
    )
  }

  return (
    <div className="obs-bar">
      <div className="obs-group">
        <button
          className={`obs-btn ${observation.type === 'overview' && !autoTour ? 'active' : ''}`}
          onClick={() => onChangeObservation({ type: 'overview' })}
        >
          전체 숲
        </button>
        <button
          className={`obs-btn ${observation.type === 'ants' ? 'active' : ''}`}
          onClick={() => onChangeObservation({ type: 'ants' })}
        >
          🐜 개미
        </button>
        <button
          className={`obs-btn ${observation.type === 'eagles' ? 'active' : ''}`}
          onClick={() => onChangeObservation({ type: 'eagles' })}
        >
          🦅 외국인
        </button>
        <button
          className={`obs-btn ${observation.type === 'elephants' ? 'active' : ''}`}
          onClick={() => onChangeObservation({ type: 'elephants' })}
        >
          🐘 기관
        </button>
        <button
          className={`obs-btn ${autoTour ? 'active' : ''}`}
          onClick={onToggleAutoTour}
          title="자동 사파리 투어"
        >
          <Compass size={14} /> 투어
        </button>
      </div>

      <div className="obs-divider" />

      <div className="obs-group">
        <button className="obs-btn icon" onClick={onTogglePause} title={paused ? '재생' : '일시정지'}>
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button
          className="obs-btn"
          onClick={() => onChangeSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)}
          title="애니메이션 속도"
        >
          {speed}x
        </button>
        <button
          className={`obs-btn ${dialogueFreq !== 'off' ? 'active' : ''}`}
          onClick={onToggleDialogue}
          title="동물 자동 대사 켜기/끄기"
        >
          <MessageCircle size={13} /> 대사
        </button>
        <button className="obs-btn icon" onClick={onZoomIn} title="확대">
          <ZoomIn size={14} />
        </button>
        <button className="obs-btn icon" onClick={onZoomOut} title="축소">
          <ZoomOut size={14} />
        </button>
        <button className="obs-btn icon" onClick={onReset} title="카메라 초기화">
          <RotateCcw size={14} />
        </button>
        <button className="obs-btn icon" onClick={onToggleUiHidden} title="UI 숨기고 감상하기">
          <EyeOff size={14} />
        </button>
      </div>
    </div>
  )
}
