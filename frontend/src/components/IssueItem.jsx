import { useState } from 'react'
import './IssueItem.css'

const SEV = {
  critical: { label: 'CRITICAL', icon: '🔴', cls: 'critical' },
  warning:  { label: 'WARNING',  icon: '🟡', cls: 'warning' },
  info:     { label: 'INFO',     icon: '🔵', cls: 'info' },
}

export default function IssueItem({ issue }) {
  const [open, setOpen] = useState(false)
  const sev = SEV[issue.severity] || SEV.info

  return (
    <div className={`issue-item ${sev.cls}`} onClick={() => setOpen(!open)}>
      <span className="issue-icon">{sev.icon}</span>
      <div className="issue-body">
        <div className="issue-top">
          <span className="issue-title">{issue.title}</span>
          <span className={`badge badge-neutral`}>{issue.category}</span>
          <span className={`badge badge-${sev.cls === 'critical' ? 'bad' : sev.cls === 'warning' ? 'warn' : 'info'}`}>{sev.label}</span>
          <span className="issue-chevron">{open ? '▲' : '▼'}</span>
        </div>
        {open && (
          <div className="issue-details">
            <p className="issue-desc">{issue.description}</p>
            {issue.fix && (
              <div className="issue-fix">
                <strong>💡 How to fix</strong>
                <span>{issue.fix}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
