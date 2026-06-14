import { useRef } from 'react'
import './CompareDashboard.css'

// ── Helpers ──────────────────────────────────────────────────────────────────
function scoreColor(s) {
  return s >= 80 ? '#10b981' : s >= 50 ? '#f59e0b' : '#ef4444'
}
function scoreLabel(s) {
  return s >= 80 ? 'Excellent' : s >= 60 ? 'Good' : s >= 40 ? 'Fair' : 'Poor'
}

// Strip "www." and keep the meaningful hostname, e.g. "www.aut.ac.nz" → "aut.ac.nz"
function cleanDomain(site) {
  const raw = site.domain || site.url || ''
  return raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
}

// Short label for tight spaces – take first segment before first dot
function shortName(site) {
  return cleanDomain(site).split('.')[0]
}

// ── Winner summary card (shown right after analysis) ────────────────────────
export function WinnerSummaryCard({ sites, colors }) {
  if (!sites || sites.length < 2) return null
  const sorted = [...sites].sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0))
  const winner = sorted[0]
  const runnerUp = sorted[1]
  const gap = (winner.overallScore || 0) - (runnerUp?.overallScore || 0)
  const col = colors[0]

  return (
    <div className="dash-winner-card">
      <div className="dash-winner-left">
        <div className="dash-winner-crown">🏆</div>
        <div>
          <div className="dash-winner-label">Top Scorer</div>
          <div className="dash-winner-name" title={cleanDomain(winner)}>{cleanDomain(winner)}</div>
          {gap > 0 && runnerUp && (
            <div className="dash-winner-gap">+{gap} pts ahead of {cleanDomain(runnerUp)}</div>
          )}
        </div>
      </div>
      <div className="dash-winner-score-wrap">
        <WinnerRing score={winner.overallScore || 0} color={col} />
      </div>
      <div className="dash-winner-pills">
        {[
          { key: 'metaScore',      label: 'Meta' },
          { key: 'contentScore',   label: 'Content' },
          { key: 'technicalScore', label: 'Technical' },
          { key: 'socialScore',    label: 'Social' },
          { key: 'imageScore',     label: 'Images' },
          { key: 'backlinkScore',  label: 'Backlinks' },
        ].map(({ key, label }) => {
          const val = winner[key] || 0
          return (
            <div key={key} className="dash-winner-pill">
              <span className="dash-winner-pill-label">{label}</span>
              <span className="dash-winner-pill-val" style={{ color: scoreColor(val) }}>{val}</span>
            </div>
          )
        })}
        <div className="dash-winner-pill">
          <span className="dash-winner-pill-label">Load</span>
          <span className="dash-winner-pill-val" style={{ color: winner.loadTime < 2000 ? '#10b981' : winner.loadTime < 4000 ? '#f59e0b' : '#ef4444' }}>
            {winner.loadTime ? `${winner.loadTime}ms` : '—'}
          </span>
        </div>
        <div className="dash-winner-pill">
          <span className="dash-winner-pill-label">HTTPS</span>
          <span className="dash-winner-pill-val">{winner.isHttps ? '✅' : '❌'}</span>
        </div>
      </div>
    </div>
  )
}

function WinnerRing({ score, color }) {
  const size = 80, r = 32, circ = 2 * Math.PI * r
  const fill = (score / 100) * circ
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={40} cy={40} r={r} fill="none" stroke="#1e2130" strokeWidth="9" />
      <circle cx={40} cy={40} r={r} fill="none" stroke={color} strokeWidth="9"
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
        transform="rotate(-90 40 40)" />
      <text x={40} y={40} textAnchor="middle" dominantBaseline="middle"
        fontSize="17" fontWeight="800" fill={color} fontFamily="DM Mono,monospace">{score}</text>
    </svg>
  )
}

// ── Radar chart ──────────────────────────────────────────────────────────────
function RadarChart({ sites, metrics }) {
  const cx = 155, cy = 155, r = 110
  const n = metrics.length
  const angles = metrics.map((_, i) => (Math.PI * 2 * i) / n - Math.PI / 2)
  const colors = ['#00e5ff', '#a855f7', '#10b981', '#f59e0b', '#ef4444', '#f97316']
  const point = (angle, value) => {
    const ratio = value / 100
    return [cx + Math.cos(angle) * r * ratio, cy + Math.sin(angle) * r * ratio]
  }
  return (
    <svg viewBox="0 0 310 310" width="100%" style={{ maxWidth: 310, display: 'block', margin: '0 auto' }}>
      {[20,40,60,80,100].map(level => {
        const pts = angles.map(a => point(a, level)).map(p => p.join(',')).join(' ')
        return <polygon key={level} points={pts} fill="none" stroke="#1e2130" strokeWidth="1" />
      })}
      {angles.map((a, i) => (
        <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * r} y2={cy + Math.sin(a) * r}
          stroke="#1e2130" strokeWidth="1" />
      ))}
      {sites.map((site, si) => {
        const pts = metrics.map((m, i) => point(angles[i], site[m.key] || 0)).map(p => p.join(',')).join(' ')
        const col = colors[si % colors.length]
        return (
          <g key={si}>
            <polygon points={pts} fill={col} fillOpacity="0.15" stroke={col} strokeWidth="2" />
            {metrics.map((m, i) => {
              const [px, py] = point(angles[i], site[m.key] || 0)
              return <circle key={i} cx={px} cy={py} r="3.5" fill={col} />
            })}
          </g>
        )
      })}
      {metrics.map((m, i) => {
        const lx = cx + Math.cos(angles[i]) * (r + 20)
        const ly = cy + Math.sin(angles[i]) * (r + 20)
        return (
          <text key={i} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle"
            fontSize="10" fill="#9ca3af" fontFamily="DM Sans,sans-serif">{m.label}</text>
        )
      })}
    </svg>
  )
}

// ── Compact horizontal bar chart (one row per metric, sites side by side) ───
// Replaces the tall grouped chart with a compact grid layout
function CompactBarChart({ sites, metrics }) {
  const colors = ['#00e5ff', '#a855f7', '#10b981', '#f59e0b', '#ef4444', '#f97316']
  return (
    <div className="dash-compact-bars">
      {metrics.map(m => (
        <div key={m.key} className="dash-cbar-row">
          <div className="dash-cbar-metric">{m.label}</div>
          <div className="dash-cbar-tracks">
            {sites.map((site, si) => {
              const val = site[m.key] || 0
              const col = colors[si % colors.length]
              return (
                <div key={si} className="dash-cbar-track-wrap" title={`${cleanDomain(site)}: ${val}`}>
                  <div className="dash-cbar-bg">
                    <div className="dash-cbar-fill" style={{ width: `${val}%`, background: col }} />
                  </div>
                  <span className="dash-cbar-val" style={{ color: col }}>{val}</span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Mini ring ────────────────────────────────────────────────────────────────
function MiniRing({ score, size = 72, color }) {
  const r = (size - 12) / 2
  const circ = 2 * Math.PI * r
  const fill = (score / 100) * circ
  const cx = size / 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="#1e2130" strokeWidth="8" />
      <circle cx={cx} cy={cx} r={r} fill="none" stroke={color} strokeWidth="8"
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cx})`} />
      <text x={cx} y={cx + 1} textAnchor="middle" dominantBaseline="middle"
        fontSize="13" fontWeight="700" fill={color} fontFamily="DM Mono,monospace">{score}</text>
    </svg>
  )
}

// ── Donut chart ──────────────────────────────────────────────────────────────
function DonutChart({ data, size = 110 }) {
  const cx = size / 2, cy = size / 2, r = (size - 16) / 2, innerR = r * 0.58
  let cumulAngle = -Math.PI / 2
  const segments = data.filter(d => d.value > 0)
  const total = segments.reduce((s, d) => s + d.value, 0)
  const describeArc = (startA, endA) => {
    const s = [cx + r * Math.cos(startA), cy + r * Math.sin(startA)]
    const e = [cx + r * Math.cos(endA), cy + r * Math.sin(endA)]
    const largeArc = endA - startA > Math.PI ? 1 : 0
    const si = [cx + innerR * Math.cos(startA), cy + innerR * Math.sin(startA)]
    const ei = [cx + innerR * Math.cos(endA), cy + innerR * Math.sin(endA)]
    return `M${s[0]},${s[1]} A${r},${r} 0 ${largeArc},1 ${e[0]},${e[1]} L${ei[0]},${ei[1]} A${innerR},${innerR} 0 ${largeArc},0 ${si[0]},${si[1]} Z`
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {segments.map((seg, i) => {
        const angle = (seg.value / total) * Math.PI * 2
        const path = describeArc(cumulAngle, cumulAngle + angle)
        cumulAngle += angle
        return <path key={i} d={path} fill={seg.color} opacity="0.9" />
      })}
      <text x={cx} y={cy - 3} textAnchor="middle" fontSize="14" fontWeight="700"
        fill="#e8eaf0" fontFamily="DM Mono,monospace">{total > 0 ? Math.round(total / segments.length) : 0}</text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize="8" fill="#6b7280" fontFamily="DM Sans,sans-serif">AVG</text>
    </svg>
  )
}

// ── Heat row ─────────────────────────────────────────────────────────────────
function HeatRow({ label, sites, metricKey }) {
  return (
    <div className="dash-heat-row">
      <span className="dash-heat-label">{label}</span>
      <div className="dash-heat-cells">
        {sites.map((site, i) => {
          const val = site[metricKey] || 0
          const col = scoreColor(val)
          return (
            <div key={i} className="dash-heat-cell" title={`${cleanDomain(site)}: ${val}`}
              style={{ background: col + '26', borderColor: col }}>
              <span style={{ color: col }}>{val}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── Main Dashboard ───────────────────────────────────────────────────────────
export default function CompareDashboard({ sites, mode, query }) {
  const dashRef = useRef(null)
  if (!sites || sites.length === 0) return null

  const colors = ['#00e5ff', '#a855f7', '#10b981', '#f59e0b', '#ef4444', '#f97316']
  const radarMetrics = [
    { key: 'overallScore',   label: 'Overall' },
    { key: 'metaScore',      label: 'Meta' },
    { key: 'contentScore',   label: 'Content' },
    { key: 'technicalScore', label: 'Technical' },
    { key: 'socialScore',    label: 'Social' },
    { key: 'imageScore',     label: 'Images' },
    { key: 'backlinkScore',  label: 'Backlinks' },
  ]

  const winner = [...sites].sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0))[0]
  const avgScore = Math.round(sites.reduce((s, r) => s + (r.overallScore || 0), 0) / sites.length)

  const downloadReport = () => {
    const svgElements = dashRef.current?.querySelectorAll('svg')
    let svgSnapshots = ''
    svgElements?.forEach(svg => { svgSnapshots += `<div style="margin:12px 0">${svg.outerHTML}</div>` })

    const tableRows = [...sites]
      .sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0))
      .map((site, i) => `
        <tr style="background:${i % 2 === 0 ? '#0f1117' : '#161820'}">
          <td style="padding:10px 14px;color:${colors[i % colors.length]};font-weight:700">#${i+1}</td>
          <td style="padding:10px 14px;font-weight:600">${cleanDomain(site)}</td>
          <td style="padding:10px 14px;text-align:center;color:${scoreColor(site.overallScore||0)};font-weight:700">${site.overallScore||'—'}</td>
          <td style="padding:10px 14px;text-align:center;color:${scoreColor(site.metaScore||0)}">${site.metaScore||'—'}</td>
          <td style="padding:10px 14px;text-align:center;color:${scoreColor(site.contentScore||0)}">${site.contentScore||'—'}</td>
          <td style="padding:10px 14px;text-align:center;color:${scoreColor(site.technicalScore||0)}">${site.technicalScore||'—'}</td>
          <td style="padding:10px 14px;text-align:center;color:${scoreColor(site.socialScore||0)}">${site.socialScore||'—'}</td>
          <td style="padding:10px 14px;text-align:center">${site.loadTime ? site.loadTime+'ms' : '—'}</td>
          <td style="padding:10px 14px;text-align:center">${site.pageSizeKb ? site.pageSizeKb+'KB' : '—'}</td>
          <td style="padding:10px 14px;text-align:center">${site.isHttps ? '✅' : '❌'}</td>
        </tr>`).join('')

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/>
<title>SEO Dashboard</title>
<style>
* { box-sizing:border-box;margin:0;padding:0 }
body { background:#08090c;color:#e8eaf0;font-family:'Segoe UI',sans-serif;padding:40px }
h1 { font-size:26px;font-weight:800;margin-bottom:8px }
h2 { font-size:16px;font-weight:700;margin:28px 0 10px;color:#00e5ff }
.sub { color:#9ca3af;font-size:13px;margin-bottom:28px }
.badge { background:#10b981;color:#fff;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:700;margin-left:8px }
table { width:100%;border-collapse:collapse }
th { background:#1c1e2a;color:#9ca3af;font-size:11px;text-transform:uppercase;letter-spacing:0.5px;padding:10px 14px;text-align:left }
.charts { display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:20px 0 }
.chart-card { background:#0f1117;border:1px solid #1e2130;border-radius:12px;padding:16px }
.chart-title { font-size:12px;color:#9ca3af;margin-bottom:10px;font-weight:600;text-transform:uppercase }
.legend { display:flex;flex-wrap:wrap;gap:12px;margin-top:10px }
.ld { display:flex;align-items:center;gap:6px;font-size:12px;color:#b4bcd0 }
.dot { width:9px;height:9px;border-radius:50% }
footer { margin-top:40px;text-align:center;color:#6b7280;font-size:12px }
</style></head><body>
<h1>⚖️ SEO Comparison Dashboard <span class="badge">🏆 ${cleanDomain(winner)}</span></h1>
<p class="sub">Generated ${new Date().toLocaleString()} · ${mode === 'search' ? `Query: "${query}"` : `${sites.length} sites`} · SEO Analyser Pro</p>
<h2>📊 Score Table</h2>
<table><thead><tr><th>#</th><th>Website</th><th>Overall</th><th>Meta</th><th>Content</th><th>Technical</th><th>Social</th><th>Load</th><th>Size</th><th>HTTPS</th></tr></thead>
<tbody>${tableRows}</tbody></table>
<h2>📈 Charts</h2>
<div class="charts">${svgSnapshots}</div>
<div class="legend">${sites.map((s,i)=>`<div class="ld"><div class="dot" style="background:${colors[i%colors.length]}"></div>${cleanDomain(s)}</div>`).join('')}</div>
<footer>Generated by SEO Analyser Pro · ${new Date().getFullYear()}</footer>
</body></html>`

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `seo-dashboard-${Date.now()}.html`
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="dash-wrapper" ref={dashRef}>

      {/* ── Header ── */}
      <div className="dash-header">
        <div className="dash-header-left">
          <div className="dash-title">📊 Comparison Dashboard</div>
          <div className="dash-subtitle">
            {sites.length} websites analysed
            {mode === 'search' && query && <> · <em>"{query}"</em></>}
            {mode === '1v1' && <> · Head-to-head</>}
            {mode === 'bulk' && <> · Bulk compare</>}
          </div>
        </div>
        <button className="dash-download-btn" onClick={downloadReport}>⬇️ Download Report</button>
      </div>

      {/* ── KPI strip ── */}
      <div className="dash-kpi-row">
        <div className="dash-kpi">
          <div className="dash-kpi-value" style={{ color: scoreColor(winner?.overallScore || 0) }}
            title={cleanDomain(winner)}>
            {cleanDomain(winner)}
          </div>
          <div className="dash-kpi-label">🏆 Top Site</div>
        </div>
        <div className="dash-kpi">
          <div className="dash-kpi-value" style={{ color: scoreColor(avgScore) }}>{avgScore}</div>
          <div className="dash-kpi-label">📈 Avg Score</div>
        </div>
        <div className="dash-kpi">
          <div className="dash-kpi-value" style={{ color: '#00e5ff' }}>{sites.length}</div>
          <div className="dash-kpi-label">🌐 Sites</div>
        </div>
        <div className="dash-kpi">
          <div className="dash-kpi-value" style={{ color: '#10b981' }}>
            {sites.filter(s => s.isHttps).length}/{sites.length}
          </div>
          <div className="dash-kpi-label">🔒 HTTPS</div>
        </div>
      </div>

      {/* ── Charts grid ── */}
      <div className="dash-charts-grid">

        {/* Radar */}
        <div className="dash-card">
          <div className="dash-card-title">🕸️ Radar — All Score Categories</div>
          <RadarChart sites={sites} metrics={radarMetrics} />
          <div className="dash-legend">
            {sites.map((s, i) => (
              <div key={i} className="dash-legend-item">
                <div className="dash-legend-dot" style={{ background: colors[i % colors.length] }} />
                <span title={cleanDomain(s)}>{cleanDomain(s)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Score rings — full domain shown below ring */}
        <div className="dash-card">
          <div className="dash-card-title">🏆 Overall Score Rankings</div>
          <div className="dash-rings-grid">
            {[...sites]
              .sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0))
              .map((site, i) => (
                <div key={i} className="dash-ring-item">
                  <div className="dash-ring-rank" style={{ color: colors[i % colors.length] }}>#{i + 1}</div>
                  <MiniRing score={site.overallScore || 0} size={68} color={colors[i % colors.length]} />
                  <div className="dash-ring-domain" title={cleanDomain(site)}>{cleanDomain(site)}</div>
                  <div className="dash-ring-badge" style={{ color: scoreColor(site.overallScore || 0) }}>
                    {scoreLabel(site.overallScore || 0)}
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Compact score breakdown — stays in 2-col grid, no more full-width tall chart */}
        <div className="dash-card dash-card-wide">
          <div className="dash-card-title">📊 Score Breakdown — All Metrics</div>
          <div className="dash-legend" style={{ marginBottom: 14 }}>
            {sites.map((s, i) => (
              <div key={i} className="dash-legend-item">
                <div className="dash-legend-dot" style={{ background: colors[i % colors.length] }} />
                <span title={cleanDomain(s)}>{cleanDomain(s)}</span>
              </div>
            ))}
          </div>
          <CompactBarChart sites={sites} metrics={radarMetrics} />
        </div>

        {/* Heat map */}
        <div className="dash-card">
          <div className="dash-card-title">🌡️ Score Heat Map</div>
          <div className="dash-heat-site-labels">
            {sites.map((s, i) => (
              <span key={i} style={{ color: colors[i % colors.length] }} title={cleanDomain(s)}>
                {shortName(s)}
              </span>
            ))}
          </div>
          {radarMetrics.map(m => (
            <HeatRow key={m.key} label={m.label} sites={sites} metricKey={m.key} />
          ))}
        </div>

        {/* Category donuts */}
        <div className="dash-card">
          <div className="dash-card-title">🍩 Category Donuts</div>
          <div className="dash-donuts-grid">
            {['metaScore','contentScore','technicalScore','socialScore','imageScore','backlinkScore'].map((key, ki) => {
              const label = { metaScore:'Meta', contentScore:'Content', technicalScore:'Technical', socialScore:'Social', imageScore:'Images', backlinkScore:'Backlinks' }[key]
              const donutData = sites.map((s, i) => ({ value: s[key] || 0, color: colors[i % colors.length] }))
              return (
                <div key={ki} className="dash-donut-item">
                  <DonutChart data={donutData} size={108} />
                  <div className="dash-donut-label">{label}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Performance */}
        <div className="dash-card">
          <div className="dash-card-title">⚡ Performance Comparison</div>
          <div className="dash-perf-list">
            {[...sites]
              .sort((a, b) => (a.loadTime || 9999) - (b.loadTime || 9999))
              .map((site, i) => {
                const maxTime = Math.max(...sites.map(s => s.loadTime || 0)) || 1
                const pct = ((site.loadTime || 0) / maxTime) * 100
                const col = (site.loadTime || 0) < 2000 ? '#10b981' : (site.loadTime || 0) < 4000 ? '#f59e0b' : '#ef4444'
                return (
                  <div key={i} className="dash-perf-row">
                    <div className="dash-perf-domain" title={cleanDomain(site)}>{cleanDomain(site)}</div>
                    <div className="dash-perf-bar-wrap">
                      <div className="dash-perf-bar" style={{ width: `${pct}%`, background: col }} />
                    </div>
                    <div className="dash-perf-val" style={{ color: col }}>
                      {site.loadTime ? `${site.loadTime}ms` : '—'}
                    </div>
                    <div className="dash-perf-size">{site.pageSizeKb ? `${site.pageSizeKb}KB` : ''}</div>
                  </div>
                )
              })}
          </div>
        </div>

      </div>

      {/* ── Full data table ── */}
      <div className="dash-table-card">
        <div className="dash-card-title">📋 Full Data Table</div>
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>#</th><th>Website</th><th>Overall</th><th>Meta</th><th>Content</th>
                <th>Technical</th><th>Social</th><th>Load</th><th>Size</th><th>HTTPS</th><th>Sitemap</th><th>Schema</th>
              </tr>
            </thead>
            <tbody>
              {[...sites]
                .sort((a, b) => (b.overallScore || 0) - (a.overallScore || 0))
                .map((site, i) => (
                  <tr key={i} className={i === 0 ? 'dash-table-winner' : ''}>
                    <td><span className="dash-table-rank" style={{ color: colors[i % colors.length] }}>#{i+1}</span></td>
                    <td>
                      <div className="dash-table-domain" title={cleanDomain(site)}>{cleanDomain(site)}</div>
                      <a href={site.url || `https://${site.domain}`} target="_blank" rel="noreferrer" className="dash-table-url">
                        {(site.url || '').replace(/^https?:\/\//, '')}
                      </a>
                    </td>
                    {['overallScore','metaScore','contentScore','technicalScore','socialScore'].map(k => (
                      <td key={k}><span className="dash-table-score" style={{ color: scoreColor(site[k]||0) }}>{site[k]||'—'}</span></td>
                    ))}
                    <td className="dash-table-mono">{site.loadTime ? `${site.loadTime}ms` : '—'}</td>
                    <td className="dash-table-mono">{site.pageSizeKb ? `${site.pageSizeKb}KB` : '—'}</td>
                    <td>{site.isHttps ? '✅' : '❌'}</td>
                    <td>{site.sitemap?.exists ? '✅' : '❌'}</td>
                    <td>{site.schema?.exists ? '✅' : '❌'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Download CTA ── */}
      <div className="dash-download-cta">
        <button className="dash-download-btn-lg" onClick={downloadReport}>⬇️ Download Full Dashboard Report (HTML)</button>
        <p className="dash-download-note">Opens in any browser · Print to PDF for sharing</p>
      </div>
    </div>
  )
}
