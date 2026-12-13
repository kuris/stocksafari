import React, { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { getMarketOption, MARKET_GROUPS } from '../data/markets'
import type { MarketType } from '../types/market'

interface MarketSelectorProps {
  market: MarketType
  onChangeMarket: (market: MarketType) => void
}

export const MarketSelector: React.FC<MarketSelectorProps> = ({ market, onChangeMarket }) => {
  const [open, setOpen] = useState(false)
  const [mobileTop, setMobileTop] = useState<number | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const current = getMarketOption(market)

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

  const handleSelect = (nextMarket: MarketType) => {
    setOpen(false)
    if (nextMarket !== market) {
      onChangeMarket(nextMarket)
    }
  }

  return (
    <div className="market-selector" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`market-selector-btn ${open ? 'open' : ''}`}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="증시 선택"
        title={`${current.countryName} ${current.name} (${current.koreanName})`}
      >
        <span className="market-flag" aria-hidden="true">{current.flag}</span>
        <span className="market-name">{current.name}</span>
        <ChevronDown size={14} className={`market-chevron ${open ? 'rotated' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <>
          <div className="market-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            className="market-dropdown"
            role="listbox"
            aria-label="국가별 증시 목록"
            style={mobileTop !== null ? { top: `${mobileTop}px` } : undefined}
          >
            {MARKET_GROUPS.map((group) => (
              <div key={group.countryCode} className="market-group">
                <div className="market-group-label">
                  <span aria-hidden="true">{group.flag}</span>
                  <span>{group.countryName}</span>
                </div>
                <div className="market-group-items">
                  {group.markets.map((item) => {
                    const isSelected = item.id === market
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={`market-option ${isSelected ? 'active' : ''}`}
                        onClick={() => handleSelect(item.id)}
                      >
                        <span className="market-option-info">
                          <span className="market-option-name">{item.name}</span>
                          <span className="market-option-sub">{item.koreanName}</span>
                        </span>
                        {isSelected && <Check size={14} className="market-check" aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
