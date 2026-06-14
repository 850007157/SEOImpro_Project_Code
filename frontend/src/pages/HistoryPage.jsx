import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { analyseAPI } from '../services/api'
import './HistoryPage.css'

function scoreColor(s) {
  return s >= 80 ? 'var(--accent3)' : s >= 50 ? 'var(--warn)' : 'var(--danger)'
}

export default function HistoryPage() {
  const [history, setHistory] = useState([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')

  const load = async (p = 1) => {
    setLoading(true); setError('');
    try {
      const res = await analyseAPI.history(p, 15)
      setHistory(res.data.analyses)
      setPages(res.data.pages)
      setTotal(res.data.total)
      setPage(p)
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect to the server. Please check your connection.')
    }
    finally { setLoading(false) }
  }

  useEffect(() => { load(1) }, [])

  useEffect(() => {
    const handler = () => load(1)
    window.addEventListener('analyses:updated', handler)
    return () => window.removeEventListener('analyses:updated', handler)
  }, [])

  const handleDelete = async (id) => {
    if (!confirm('Delete this analysis?')) return
    setDeleting(id)
    try {
      await analyseAPI.deleteById(id)
      setHistory(h => h.filter(a => a.id !== id))
      setTotal(t => t - 1)
    } catch {}
    finally { setDeleting(null) }
  }

  return (
    <div className="history-page">
      <div className="container z1">
        <div className="history-header">
          <div>
            <h1 className="history-title">Analysis History</h1>
            <p className="text-muted">{total} analyses saved</p>
          </div>
          <Link to="/analysis" className="btn btn-primary">+ New Analysis</Link>
        </div>

        {error && <div className="msg-error" style={{marginBottom: 20}}>{error}</div>}

        {loading ? (
          <div className="history-loading">
            {[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{height:72, borderRadius:12}} />)}
          </div>
        ) : history.length === 0 ? (
          <div className="history-empty">
            <div style={{fontSize:48}}>📋</div>
            <h3>No history yet</h3>
            <p className="text-muted">Your saved analyses will appear here</p>
            <Link to="/analysis" className="btn btn-primary">Run First Analysis</Link>
          </div>
        ) : (
          <>
            <div className="history-table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th>URL</th>
                    <th>Score</th>
                    <th>Meta</th>
                    <th>Content</th>
                    <th>Tech</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(a => (
                    <tr key={a.id}>
                      <td>
                        <div className="hist-domain">{a.domain}</div>
                        <div className="hist-url text-xs text-muted text-mono">{a.url?.slice(0,50)}…</div>
                      </td>
                      <td>
                        <span className="hist-score" style={{ color: scoreColor(a.overall_score) }}>
                          {a.overall_score}
                        </span>
                      </td>
                      <td><span style={{ color: scoreColor(a.meta_score) }}>{a.meta_score}</span></td>
                      <td><span style={{ color: scoreColor(a.content_score) }}>{a.content_score}</span></td>
                      <td><span style={{ color: scoreColor(a.technical_score) }}>{a.technical_score}</span></td>
                      <td className="text-muted text-sm">{new Date(a.created_at).toLocaleDateString()}</td>
                      <td>
                        <div className="hist-actions">
                          <Link to={`/analysis?url=${encodeURIComponent(a.url)}`} className="btn btn-ghost btn-sm">
                            Re-run
                          </Link>
                          <button className="btn btn-danger btn-sm" disabled={deleting === a.id}
                            onClick={() => handleDelete(a.id)}>
                            {deleting === a.id ? '…' : '🗑'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pages > 1 && (
              <div className="pagination">
                <button className="btn btn-ghost btn-sm" disabled={page === 1} onClick={() => load(page - 1)}>← Prev</button>
                <span className="text-muted text-sm">Page {page} of {pages}</span>
                <button className="btn btn-ghost btn-sm" disabled={page === pages} onClick={() => load(page + 1)}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
