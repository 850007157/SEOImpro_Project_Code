import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { analyseAPI } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import ScoreRing from '../components/ScoreRing'
import ScoreForecastChart from '../components/ScoreForecastChart'
import '../components/ScoreForecastChart.css'
import './DashboardPage.css'

function scoreColor(s) {
  return s >= 80 ? 'var(--accent3)' : s >= 50 ? 'var(--warn)' : 'var(--danger)'
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats]           = useState(null)
  const [forecastData, setForecast] = useState(null)
  const [selectedDomain, setSelectedDomain] = useState(null)
  const [loading, setLoading]       = useState(true)
  const [forecastLoading, setForecastLoading] = useState(true)
  const [error, setError]           = useState('')

  const loadAll = async () => {
    setLoading(true)
    setForecastLoading(true)
    try {
      const [statsRes, forecastRes] = await Promise.all([
        analyseAPI.stats(),
        analyseAPI.forecast(),
      ])
      setStats(statsRes.data)
      setForecast(forecastRes.data)
      
      // Set first domain as selected when data loads
      const domains = Object.keys(forecastRes.data?.forecastsByDomain || {})
      if (domains.length > 0 && !selectedDomain) {
        setSelectedDomain(domains[0])
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard statistics')
    } finally {
      setLoading(false)
      setForecastLoading(false)
    }
  }

  useEffect(() => { loadAll() }, [])

  useEffect(() => {
    window.addEventListener('analyses:updated', loadAll)
    return () => window.removeEventListener('analyses:updated', loadAll)
  }, [])

  // Get available domains
  const domains = Object.keys(forecastData?.forecastsByDomain || {})
  
  // Get the selected domain's forecast data (or first domain if none selected)
  const activeDomain = selectedDomain || domains[0]
  const selectedForecast = activeDomain ? forecastData?.forecastsByDomain?.[activeDomain] : null

  // Derive anomaly count from selected domain's forecast data
  const anomalyCount   = selectedForecast?.anomalies?.length || 0
  const trendDirection = selectedForecast?.trend
  const forecastAt30   = selectedForecast?.forecastAt30

  return (
    <div className="dashboard-page">
      <div className="container z1">

        {/* ── Page header ── */}
        <div className="dash-header">
          <div>
            <h1 className="dash-title">
              Welcome back, <span>{user?.name?.split(' ')[0]}</span> 👋
            </h1>
            <p className="text-muted">Here's your SEO performance overview</p>
          </div>
          <Link to="/analysis" className="btn btn-primary">+ New Analysis</Link>
        </div>

        {error && <div className="msg-error" style={{ marginBottom: 24 }}>{error}</div>}

        {loading ? (
          <div className="dash-loading">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="skeleton" style={{ height: 120, borderRadius: 16 }} />
            ))}
          </div>
        ) : (
          <>
            {/* ── KPI Stats grid ── */}
            <div className="stats-grid">
              <div className="stat-card card">
                <div className="stat-card-icon">📊</div>
                <div className="stat-card-num">{stats?.totalAnalyses || 0}</div>
                <div className="stat-card-label">Total Analyses</div>
              </div>

              <div className="stat-card card">
                <div className="stat-card-icon">⭐</div>
                <div className="stat-card-num" style={{ color: 'var(--accent)' }}>
                  {stats?.avgScore || 0}
                </div>
                <div className="stat-card-label">Average SEO Score</div>
              </div>

              <div className="stat-card card">
                <div className="stat-card-icon">🏆</div>
                <div className="stat-card-num" style={{ color: 'var(--accent3)' }}>
                  {stats?.bestAnalysis?.overall_score || '—'}
                </div>
                <div className="stat-card-label">Best Score</div>
                {stats?.bestAnalysis && (
                  <div className="stat-card-url text-muted text-xs text-mono">
                    {stats.bestAnalysis.url?.slice(0, 40)}
                  </div>
                )}
              </div>

              {/* ── Trend / Forecast KPI ── */}
              <div className="stat-card card">
                {forecastLoading ? (
                  <>
                    <div className="stat-card-icon">🔮</div>
                    <div className="stat-card-num" style={{ fontSize: 18, color: 'var(--muted2)' }}>…</div>
                    <div className="stat-card-label">Forecast (30d)</div>
                  </>
                ) : trendDirection === 'insufficient_data' ? (
                  <>
                    <div className="stat-card-icon">🔮</div>
                    <div className="stat-card-num" style={{ fontSize: 22, color: 'var(--muted2)' }}>—</div>
                    <div className="stat-card-label">Need more data</div>
                  </>
                ) : (
                  <>
                    <div className="stat-card-icon">🔮</div>
                    <div className="stat-card-num" style={{ color: scoreColor(forecastAt30 || 0) }}>
                      {forecastAt30 ?? '—'}
                    </div>
                    <div className="stat-card-label">Forecast (30d)</div>
                    <div className="stat-card-url" style={{ color: trendDirection === 'improving' ? 'var(--accent3)' : trendDirection === 'declining' ? 'var(--danger)' : 'var(--warn)', fontSize: 11, marginTop: 4 }}>
                      {trendDirection === 'improving' ? '📈 Improving' : trendDirection === 'declining' ? '📉 Declining' : '➡️ Stable'}
                    </div>
                  </>
                )}
              </div>

              {/* ── Anomaly KPI ── */}
              <div className="stat-card card">
                <div className="stat-card-icon">🚨</div>
                <div className="stat-card-num" style={{ color: anomalyCount > 0 ? 'var(--danger)' : 'var(--accent3)' }}>
                  {forecastLoading ? '…' : anomalyCount}
                </div>
                <div className="stat-card-label">
                  {anomalyCount === 0 ? 'No Anomalies' : `Score Drop${anomalyCount > 1 ? 's' : ''} Detected`}
                </div>
                {anomalyCount > 0 && (
                  <div className="stat-card-url text-xs" style={{ color: 'var(--danger)', marginTop: 4 }}>
                    ↓ Check chart below
                  </div>
                )}
              </div>

              <div className="stat-card card">
                <div className="stat-card-icon">📅</div>
                <div className="stat-card-num">{user?.plan?.toUpperCase()}</div>
                <div className="stat-card-label">Current Plan</div>
              </div>
            </div>

            {/* ── Forecast + Anomaly Chart ── */}
            <div style={{ marginTop: 8 }}>
              {domains.length > 1 && (
                <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label htmlFor="domain-select" style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>
                    📍 Select Website:
                  </label>
                  <select
                    id="domain-select"
                    value={activeDomain || ''}
                    onChange={(e) => setSelectedDomain(e.target.value)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text)',
                      fontSize: 14,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {domains.map(domain => (
                      <option key={domain} value={domain}>
                        {domain}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {forecastLoading ? (
                <div className="skeleton" style={{ height: 380, borderRadius: 16 }} />
              ) : (
                <ScoreForecastChart forecastData={selectedForecast} />
              )}
            </div>

            {/* ── Recent analyses ── */}
            <div className="dash-section-title">Recent Analyses</div>

            {stats?.recentAnalyses?.length > 0 ? (
              <div className="recent-list">
                {stats.recentAnalyses.map(a => {
                  // Find anomaly for this domain from the selected domain's anomalies
                  const hasAnomaly = selectedForecast?.anomalies?.some(an => an.domain === a.domain)
                  return (
                    <div className="recent-item card" key={a.id}>
                      <ScoreRing score={a.overall_score} size={60} strokeWidth={5} />
                      <div className="recent-info">
                        <div className="recent-domain">
                          {a.domain}
                          {hasAnomaly && (
                            <span className="recent-anomaly-badge" title="Score drop detected">
                              🚨
                            </span>
                          )}
                        </div>
                        <div className="recent-url text-muted text-xs text-mono">
                          {a.url?.slice(0, 60)}
                        </div>
                        <div className="recent-date text-xs text-muted">
                          {new Date(a.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="recent-actions">
                        <Link
                          to={`/analysis?url=${encodeURIComponent(a.url)}`}
                          className="btn btn-ghost btn-sm"
                        >
                          Re-analyse
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="dash-empty">
                <div style={{ fontSize: 48 }}>🔍</div>
                <h3>No analyses yet</h3>
                <p className="text-muted">Run your first SEO analysis to see results here</p>
                <Link to="/analysis" className="btn btn-primary">Analyse a URL</Link>
              </div>
            )}

            {stats?.totalAnalyses > 5 && (
              <div style={{ textAlign: 'center', marginTop: 20 }}>
                <Link to="/history" className="btn btn-ghost">View All History →</Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
