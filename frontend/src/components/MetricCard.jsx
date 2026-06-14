import './MetricCard.css'

export default function MetricCard({ icon, label, value, status = 'neutral', desc }) {
  const cls = { good: 'good', warn: 'warn', bad: 'bad', neutral: 'neutral' }[status] || 'neutral'
  const statusMap = { good: 'PASS', warn: 'WARN', bad: 'FAIL', neutral: 'INFO' }

  return (
    <div className={`metric-card ${cls}`}>
      <div className="mc-top">
        <span className="mc-icon">{icon}</span>
        <span className={`badge badge-${cls === 'bad' ? 'bad' : cls === 'warn' ? 'warn' : cls === 'good' ? 'good' : 'neutral'}`}>
          {statusMap[status]}
        </span>
      </div>
      <div className="mc-label">{label}</div>
      <div className="mc-value">{value}</div>
      {desc && <div className="mc-desc">{desc}</div>}
    </div>
  )
}
