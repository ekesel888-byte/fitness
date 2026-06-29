import React from 'react'

type Tier = 'STOP' | 'CAUTION' | 'FREE'

interface Props {
  tier: Tier
}

const CONFIG: Record<Tier, { label: string; bg: string; color: string }> = {
  STOP:    { label: 'Стоп',      bg: '#450a0a', color: '#fca5a5' },
  CAUTION: { label: 'Осторожно', bg: '#422006', color: '#fcd34d' },
  FREE:    { label: 'Можно',     bg: '#052e16', color: '#6ee7b7' },
}

const style: React.CSSProperties = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: '12px',
  fontSize: '11px',
  fontWeight: 600,
  lineHeight: '18px',
  whiteSpace: 'nowrap',
}

export function TierBadge({ tier }: Props) {
  const { label, bg, color } = CONFIG[tier] ?? CONFIG.FREE
  return (
    <span style={{ ...style, backgroundColor: bg, color }}>
      {label}
    </span>
  )
}
