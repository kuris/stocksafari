import React from 'react'
import { X, BookOpen } from 'lucide-react'
import { GLOSSARY_ITEMS } from '../data/glossary'

interface GlossaryModalProps {
  open: boolean
  onClose: () => void
}

export const GlossaryModal: React.FC<GlossaryModalProps> = ({ open, onClose }) => {
  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="glossary-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <BookOpen size={17} />
            <span>증권의 숲 — 초보 투자자 금융 용어 사전</span>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="glossary-list">
          {GLOSSARY_ITEMS.map((item) => (
            <div key={item.term} className="glossary-card">
              <div className="gl-head">
                <strong>{item.term}</strong>
                <span className="gl-cat">{item.category}</span>
              </div>
              <p className="gl-desc">{item.shortDesc}</p>
              <p className="gl-analogy">🌿 사파리 비유: {item.safariAnalogy}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
