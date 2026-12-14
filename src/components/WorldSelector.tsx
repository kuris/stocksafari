import React, { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { VISIBLE_WORLD_LIST, WORLDS, type ActiveWorldId } from '../worlds/worldRegistry'

interface WorldSelectorProps {
  worldId: ActiveWorldId
  onChangeWorld: (worldId: ActiveWorldId) => void
}

export const WorldSelector: React.FC<WorldSelectorProps> = ({ worldId, onChangeWorld }) => {
  const [open, setOpen] = useState(false)
  const [mobileTop, setMobileTop] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const current = WORLDS[worldId]

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev
      if (next && triggerRef.current && window.innerWidth <= 768) {
        const rect = triggerRef.current.getBoundingClientRect()
        setMobileTop(Math.round(rect.bottom + 6))
      } else {
        setMobileTop(null)
      }
      return next
    })
  }

  const handleSelect = (nextWorld: ActiveWorldId) => {
    setOpen(false)
    if (nextWorld !== worldId) {
      onChangeWorld(nextWorld)
    }
  }

  return (
    <div className="market-selector world-selector" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`market-selector-btn ${open ? 'open' : ''}`}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="테마 선택"
        title={`현재 테마: ${current.dropdownName}`}
      >
        <span className="market-flag" aria-hidden="true">{current.dropdownEmoji}</span>
        <span className="market-name">{current.dropdownName}</span>
        <ChevronDown size={14} className={`market-chevron ${open ? 'rotated' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <>
          <div className="market-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            className="market-dropdown world-dropdown"
            role="listbox"
            aria-label="테마 목록"
            style={mobileTop !== null ? { top: `${mobileTop}px` } : undefined}
          >
            <div className="market-group">
              <div className="market-group-label">
                <span>월드 테마</span>
              </div>
              <div className="market-group-items">
                {VISIBLE_WORLD_LIST.map((w) => {
                  const isSelected = w.id === worldId
                  return (
                    <button
                      key={w.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`market-option ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelect(w.id as ActiveWorldId)}
                    >
                      <span className="market-option-info">
                        <span aria-hidden="true">{w.dropdownEmoji}</span>
                        <span className="market-option-name">{w.dropdownName}</span>
                      </span>
                      {isSelected && <Check size={14} className="market-check" aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
