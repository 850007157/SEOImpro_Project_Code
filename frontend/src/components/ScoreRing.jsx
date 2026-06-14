import { useEffect, useRef } from 'react'
import './ScoreRing.css'

export default function ScoreRing({ score, size = 120, strokeWidth = 8 }) {
  const fillRef = useRef(null)
  const r = (size / 2) - (strokeWidth / 2)
  const circumference = 2 * Math.PI * r
  const color = score >= 80 ? 'var(--accent3)' : score >= 50 ? 'var(--warn)' : 'var(--danger)'

  useEffect(() => {
    if (!fillRef.current) return
    const offset = circumference - (score / 100) * circumference
    fillRef.current.style.strokeDashoffset = circumference // start at 0
    requestAnimationFrame(() => {
      fillRef.current.style.transition = 'stroke-dashoffset 1.2s ease'
      fillRef.current.style.strokeDashoffset = offset
    })
  }, [score, circumference])

  return (
    <div className="score-ring-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--border2)" strokeWidth={strokeWidth} />
        <circle
          ref={fillRef}
          cx={size/2} cy={size/2} r={r}
          fill="none" stroke={color} strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
        />
      </svg>
      <div className="score-ring-center">
        <span className="ring-score" style={{ color }}>{score}</span>
        <span className="ring-label">/ 100</span>
      </div>
    </div>
  )
}
