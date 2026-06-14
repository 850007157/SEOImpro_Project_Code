import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { analyseAPI } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import ScoreRing from '../components/ScoreRing'
import ScoreTrendChart from '../components/ScoreTrendChart'
import './DashboardPage.css'

export default function DashboardPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [trendData, setTrendData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      analyseAPI.stats(),
      analyseAPI.trend()
    ])
      .then(([statsRes, trendRes]) => {
        setStats(statsRes.data)
        setTrendData(trendRes.data)
      })
      .catch(err => setError(err.response?.data?.error || 'Failed to load dashboard statistics'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const handler = async () => {
      setLoading(true)
      try {
        const [statsRes, trendRes] = await Promise.all([analyseAPI.stats(), analyseAPI.trend()])
        setStats(statsRes.data)
        setTrendData(trendRes.data)
      } catch (e) {
        // ignore
      } finally {
        setLoading(false)
      }
    }
    window.addEventListener('analyses:updated', handler)
    return () => window.removeEventListener('analyses:updated', handler)
  }, [])

  return (
    <div className="dashboard-page">
      <div className="container z1">
        <div className="dash-header">
          <div>
            <h1 className="dash-title">Welcome back, <span>{user?.name?.split(' ')[0]}</span> 👋</h1>
            <p className="text-muted">Here's your SEO performance overview</p>
          </div>
          <Link to="/analysis" className="btn btn-primary">+ New Analysis</Link>
        </div>

        {error && <div className="msg-error" style={{marginBottom: 24}}>{error}</div>}

        {loading ? (
          <div className="dash-loading">
            {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{height:120, borderRadius:16}} />)}
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <div className="stat-card card">
                <div className="stat-card-icon">📊</div>
                <div className="stat-card-num">{stats?.totalAnalyses || 0}</div>
                <div className="stat-card-label">Total Analyses</div>
              </div>
              <div className="stat-card card">
                <div className="stat-card-icon">⭐</div>
                <div className="stat-card-num" style={{ color: 'var(--accent)' }}>{stats?.avgScore || 0}</div>
                <div className="stat-card-label">Average SEO Score</div>
              </div>
              <div className="stat-card card">
                <div className="stat-card-icon">🏆</div>
                <div className="stat-card-num" style={{ color: 'var(--accent3)' }}>{stats?.bestAnalysis?.overall_score || '—'}</div>
                <div className="stat-card-label">Best Score</div>
                {stats?.bestAnalysis && <div className="stat-card-url text-muted text-xs text-mono">{stats.bestAnalysis.url?.slice(0, 40)}</div>}
              </div>
              <div className="stat-card card">
                <div className="stat-card-icon">📅</div>
                <div className="stat-card-num">{user?.plan?.toUpperCase()}</div>
                <div className="stat-card-label">Current Plan</div>
              </div>
            </div>

            <div style={{marginTop: 20}}>
                <ScoreTrendChart data={trendData} />
            </div>

            <div className="dash-section-title">Recent Analyses</div>
            {stats?.recentAnalyses?.length > 0 ? (
              <div className="recent-list">
                {stats.recentAnalyses.map(a => (
                  <div className="recent-item card" key={a.id}>
                    <ScoreRing score={a.overall_score} size={60} strokeWidth={5} />
                    <div className="recent-info">
                      <div className="recent-domain">{a.domain}</div>
                      <div className="recent-url text-muted text-xs text-mono">{a.url?.slice(0, 60)}</div>
                      <div className="recent-date text-xs text-muted">{new Date(a.created_at).toLocaleDateString()}</div>
                    </div>
                    <div className="recent-actions">
                      <Link to={`/analysis?url=${encodeURIComponent(a.url)}`} className="btn btn-ghost btn-sm">Re-analyse</Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dash-empty">
                <div style={{fontSize:48}}>🔍</div>
                <h3>No analyses yet</h3>
                <p className="text-muted">Run your first SEO analysis to see results here</p>
                <Link to="/analysis" className="btn btn-primary">Analyse a URL</Link>
              </div>
            )}

            {stats?.totalAnalyses > 5 && (
              <div style={{textAlign:'center',marginTop:20}}>
                <Link to="/history" className="btn btn-ghost">View All History →</Link>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
