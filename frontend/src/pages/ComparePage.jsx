import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { analyseAPI } from '../services/api'
import ScoreRing from '../components/ScoreRing'
import './ComparePage.css'

const METRICS = [
  { key: 'overallScore',   label: 'Overall Score',       icon: '🏆', unit: '/100', higherBetter: true },
  { key: 'metaScore',      label: 'Meta Score',           icon: '🏷️', unit: '/100', higherBetter: true },
  { key: 'contentScore',   label: 'Content Score',        icon: '📝', unit: '/100', higherBetter: true },
  { key: 'technicalScore', label: 'Technical Score',      icon: '⚙️', unit: '/100', higherBetter: true },
  { key: 'socialScore',    label: 'Social Score',         icon: '📡', unit: '/100', higherBetter: true },
  { key: 'loadTime',       label: 'Load Time',            icon: '⏱',  unit: 'ms',   higherBetter: false },
  { key: 'pageSizeKb',     label: 'Page Size',            icon: '📦', unit: 'KB',   higherBetter: false },
  { key: 'totalWords',     label: 'Word Count',           icon: '📊', unit: '',     higherBetter: true },
]

const CHECKS = [
  { key: 'isHttps',       label: 'HTTPS / SSL',      get: d => d.isHttps },
  { key: 'title',         label: 'Title Tag',         get: d => !!d.title },
  { key: 'description',   label: 'Meta Description',  get: d => !!d.description },
  { key: 'canonical',     label: 'Canonical URL',     get: d => !!d.canonical },
  { key: 'viewport',      label: 'Viewport Meta',     get: d => !!d.viewport },
  { key: 'lang',          label: 'Language Attribute',get: d => !!d.lang },
  { key: 'robots',        label: 'Robots.txt',        get: d => d.robots?.exists },
  { key: 'sitemap',       label: 'XML Sitemap',       get: d => d.sitemap?.exists },
  { key: 'schema',        label: 'Schema Markup',     get: d => d.schema?.exists },
  { key: 'og',            label: 'Open Graph Tags',   get: d => !!d.og?.title },
  { key: 'twitter',       label: 'Twitter Card',      get: d => !!d.twitter?.card },
  { key: 'h1',            label: 'H1 Tag',            get: d => d.headings?.h1?.length === 1 },
]

const BULK_MAX = 50
const CORE_METRICS = [
  { key: 'title', label: '📄 Page Title', weight: 0.15 },
  { key: 'description', label: '📝 Meta Description', weight: 0.15 },
  { key: 'headings', label: '📋 Headings', weight: 0.12 },
  { key: 'pageSpeed', label: '⚡ Page Speed', weight: 0.18 },
  { key: 'mobileFriendly', label: '📱 Mobile Friendly', weight: 0.15 },
  { key: 'links', label: '🔗 Links', weight: 0.15 },
  { key: 'keywordPresence', label: '🔑 Keyword Presence', weight: 0.10 },
]

// ── Scoring helpers ──────────────────────────────────────────────────────────
function scoreTitle(title) {
  if (!title) return 0
  const len = title.length
  if (len >= 30 && len <= 60) return 100
  if (len < 30) return Math.max(20, len * 2.5)
  return Math.max(30, 100 - (len - 60) * 2)
}
function scoreDescription(desc) {
  if (!desc) return 0
  const len = desc.length
  if (len >= 120 && len <= 160) return 100
  if (len < 120) return Math.max(40, (len / 120) * 100)
  return Math.max(50, 100 - (len - 160) * 1.5)
}
function scoreHeadings(headings) {
  if (!headings) return 0
  const h1Count = headings.h1?.length || 0
  const h2Count = headings.h2?.length || 0
  if (h1Count !== 1) return 30
  if (h2Count === 0) return 60
  return h1Count === 1 && h2Count > 0 ? 100 : 70
}
function scorePageSpeed(loadTime, pageSizeKb) {
  if (loadTime == null) return 50
  const timeScore = loadTime < 2000 ? 100 : loadTime < 4000 ? 70 : loadTime < 6000 ? 40 : 20
  const sizeScore = pageSizeKb == null ? 50 : pageSizeKb < 500 ? 100 : pageSizeKb < 1000 ? 70 : 40
  return Math.round((timeScore * 0.6 + sizeScore * 0.4))
}
function scoreMobileFriendly(data) {
  if (!data) return 0
  const hasViewport = !!data.viewport
  const goodSpeed = data.loadTime != null && data.loadTime < 3000
  const reasonableSize = data.pageSizeKb != null && data.pageSizeKb < 1200
  return (hasViewport ? 40 : 0) + (goodSpeed ? 35 : 0) + (reasonableSize ? 25 : 0)
}
function scoreLinks(data) {
  if (!data) return 50
  const totalLinks = (data.links?.total || 0)
  const internalLinks = (data.links?.internal || 0)
  const externalLinks = (data.links?.external || 0)
  if (totalLinks === 0) return 30
  if (internalLinks === 0) return 40
  const balanceScore = internalLinks > 0 && externalLinks > 0 ? 100 : 60
  const countScore = totalLinks > 5 && totalLinks < 100 ? 100 : totalLinks > 100 ? 40 : 70
  return Math.round((balanceScore * 0.6 + countScore * 0.4))
}
function scoreKeywordPresence(keywordData) {
  if (!keywordData || keywordData.length === 0) return 30
  const density = parseFloat(keywordData[0]?.density || 0)
  if (density >= 1 && density <= 3) return 100
  if (density > 0 && density < 1) return 70
  if (density > 3 && density <= 5) return 60
  if (density > 5) return 30
  return 50
}
function calculateCompositeScore(result) {
  if (!result.success || !result.data) return 0
  const data = result.data
  const scores = {
    title: scoreTitle(data.title),
    description: scoreDescription(data.description),
    headings: scoreHeadings(data.headings),
    pageSpeed: scorePageSpeed(data.loadTime, data.pageSizeKb),
    mobileFriendly: scoreMobileFriendly(data),
    links: scoreLinks(data.links),
    keywordPresence: scoreKeywordPresence(data.keywordData),
  }
  const composite = CORE_METRICS.reduce((sum, m) => sum + (scores[m.key] || 0) * m.weight, 0)
  return { score: Math.round(composite), metrics: scores }
}

// ── Utility ──────────────────────────────────────────────────────────────────
function formatShort(value, max = 60) {
  if (!value) return '—'
  const text = String(value).trim()
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}
function parseCsvUrls(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .map((line) => line.split(',')[0].trim())
    .filter((url) => url && (url.includes('.') || url.startsWith('http')))
    .slice(0, BULK_MAX)
}
function scoreColor(s) {
  return s >= 80 ? 'var(--accent3)' : s >= 50 ? 'var(--warn)' : 'var(--danger)'
}

// ── Sub-components ───────────────────────────────────────────────────────────
function Winner({ a, b, higherBetter }) {
  if (a == null || b == null) return null
  const aWins = higherBetter ? a > b : a < b
  const tie = a === b
  if (tie) return <span className="cmp-tie">TIE</span>
  return aWins
    ? <span className="cmp-winner cmp-left-win">← Better</span>
    : <span className="cmp-winner cmp-right-win">Better →</span>
}

function SiteColumn({ index, data, url, setUrl, loading, onAnalyse, error }) {
  const label = index === 0 ? 'Site A' : 'Site B'
  const color = index === 0 ? 'var(--accent)' : 'var(--purple, #a855f7)'
  return (
    <div className="cmp-column">
      <div className="cmp-col-header" style={{ borderColor: color }}>
        <span className="cmp-col-badge" style={{ background: color }}>{label}</span>
        <div className="cmp-input-row">
          <input
            type="url" value={url}
            onChange={e => setUrl(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && onAnalyse()}
            placeholder={`https://${index === 0 ? 'site-a' : 'site-b'}.com`}
            className="cmp-input"
          />
          <button className="btn btn-primary btn-sm" onClick={onAnalyse} disabled={loading || !url.trim()}>
            {loading ? '…' : 'Go'}
          </button>
        </div>
      </div>
      {loading && <div className="cmp-loading"><div className="spinner" /><p>Analysing…</p></div>}
      {error && !loading && <div className="cmp-error"><span>⚠️</span> {error}</div>}
      {data && !loading && (
        <div className="cmp-site-summary">
          <ScoreRing score={data.overallScore} size={90} strokeWidth={7} />
          <div>
            <div className="cmp-domain">{data.domain}</div>
            <div className="cmp-score-num" style={{ color: scoreColor(data.overallScore) }}>{data.overallScore}/100</div>
            <div className="cmp-issue-counts">
              <span className="badge-crit">🔴 {data.issues?.filter(i => i.severity === 'critical').length} critical</span>
              <span className="badge-warn">🟡 {data.issues?.filter(i => i.severity === 'warning').length} warnings</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Search & Compare Mode ────────────────────────────────────────────────────
// Uses the Anthropic API (via Claude Artifact API) to fetch URLs for a search query,
// then analyses each URL and presents ranked SEO results.

async function fetchUrlsForQuery(searchQuery) {
  const res = await analyseAPI.searchUrls(searchQuery)
  const urls = res.data?.urls || []
  return urls
}

function SearchCompareSection() {
  const [query, setQuery] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [foundUrls, setFoundUrls] = useState([])
  const [analyseLoading, setAnalyseLoading] = useState(false)
  const [results, setResults] = useState([])
  const [progress, setProgress] = useState({ completed: 0, total: 0 })
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [filterText, setFilterText] = useState('')

  const handleSearch = async () => {
    if (!query.trim()) return
    setSearchLoading(true)
    setError('')
    setFoundUrls([])
    setResults([])
    setNotice('')
    try {
      const urls = await fetchUrlsForQuery(query.trim())
      if (!urls.length) {
        setError('No URLs found for this search. Try a more specific query.')
      } else {
        setFoundUrls(urls)
        setNotice(`Found ${urls.length} website${urls.length !== 1 ? 's' : ''}. Click "Analyse All" to run SEO analysis.`)
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Search failed. Please try again.')
    } finally {
      setSearchLoading(false)
    }
  }

  const handleAnalyse = async () => {
    if (!foundUrls.length) return
    setAnalyseLoading(true)
    setError('')
    setResults([])
    setProgress({ completed: 0, total: foundUrls.length })
    setNotice('')

    const allResults = []
    for (let i = 0; i < foundUrls.length; i++) {
      const url = foundUrls[i]
      try {
        const res = await analyseAPI.analyse(url)
        allResults.push({ success: true, url, data: res.data })
      } catch {
        allResults.push({ success: false, url, data: null })
      }
      setProgress({ completed: i + 1, total: foundUrls.length })
    }
    setResults(allResults)
    const failed = allResults.filter(r => !r.success).length
    if (failed) setError(`${failed} site${failed !== 1 ? 's' : ''} could not be analysed.`)
    setAnalyseLoading(false)
  }

  const rankedResults = () => {
    const withScores = results
      .filter(r => r.success && r.data)
      .map(r => {
        const sc = calculateCompositeScore(r)
        return { ...r, compositeScore: sc.score, metrics: sc.metrics }
      })
      .filter(r => {
        if (!filterText) return true
        const q = filterText.toLowerCase()
        return r.url.toLowerCase().includes(q) || (r.data?.domain || '').toLowerCase().includes(q)
      })
      .sort((a, b) => b.compositeScore - a.compositeScore)
      .map((r, idx) => ({ ...r, rank: idx + 1 }))
    return withScores
  }

  const exportCSV = () => {
    const rows = rankedResults()
    if (!rows.length) { setNotice('No results to export.'); return }

    const headers = [
      'Rank', 'URL', 'Domain', 'SearchQuery', 'OverallScore', 'CompositeScore',
      'Title', 'MetaDescription', 'H1', 'PageSpeed_ms', 'PageSize_KB',
      'TopKeyword', 'TopKeywordDensity', 'HTTPS', 'HasSitemap', 'HasSchema',
      'InternalLinks', 'ExternalLinks',
      'TitleScore', 'DescriptionScore', 'HeadingsScore', 'PageSpeedScore',
      'MobileFriendlyScore', 'LinksScore', 'KeywordPresenceScore'
    ]
    const csvLines = [headers.join(',')]
    rows.forEach(r => {
      const d = r.data || {}
      const m = r.metrics || {}
      const tk = d.keywordData?.[0]?.keyword ?? ''
      const td = d.keywordData?.[0]?.density ?? ''
      csvLines.push([
        r.rank,
        `"${(r.url || '').replace(/"/g, '""')}"`,
        `"${(d.domain || '').replace(/"/g, '""')}"`,
        `"${query.replace(/"/g, '""')}"`,
        d.overallScore || '',
        r.compositeScore || '',
        `"${(d.title || '').replace(/"/g, '""')}"`,
        `"${(d.description || '').replace(/"/g, '""')}"`,
        `"${(d.headings?.h1?.[0] || '').replace(/"/g, '""')}"`,
        d.loadTime || '',
        d.pageSizeKb || '',
        `"${String(tk).replace(/"/g, '""')}"`,
        td || '',
        d.isHttps ? 'Yes' : 'No',
        d.sitemap?.exists ? 'Yes' : 'No',
        d.schema?.exists ? 'Yes' : 'No',
        d.links?.internal || '',
        d.links?.external || '',
        m.title || '',
        m.description || '',
        m.headings || '',
        m.pageSpeed || '',
        m.mobileFriendly || '',
        m.links || '',
        m.keywordPresence || '',
      ].join(','))
    })

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const blobUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    const safeQuery = query.replace(/[^a-z0-9]/gi, '_').slice(0, 40)
    a.download = `seo_search_${safeQuery}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(blobUrl)
    setNotice(`Exported ${rows.length} rows.`)
  }

  const ranked = rankedResults()

  return (
    <div className="cmp-bulk-section">
      {/* Search Bar */}
      <div className="cmp-bulk-controls">
        <div className="cmp-bulk-row">
          <label className="cmp-label">Search & Compare — Enter a topic or query:</label>
          <div className="sc-search-bar">
            <input
              type="text"
              className="cmp-input sc-search-input"
              placeholder='e.g. "best nursing colleges in New Zealand"'
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !searchLoading && handleSearch()}
            />
            <button className="btn btn-primary" onClick={handleSearch} disabled={searchLoading || !query.trim()}>
              {searchLoading ? <><span className="spinner-sm" /> Searching…</> : '🔍 Search'}
            </button>
          </div>
        </div>

        {foundUrls.length > 0 && (
          <div className="sc-found-urls">
            <div className="cmp-label">Found {foundUrls.length} website{foundUrls.length !== 1 ? 's' : ''}:</div>
            <div className="sc-url-chips">
              {foundUrls.map((u, i) => (
                <span key={i} className="sc-url-chip">
                  <span className="sc-chip-num">{i + 1}</span>
                  {u.replace(/^https?:\/\//, '').split('/')[0]}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="cmp-bulk-actions">
          {foundUrls.length > 0 && (
            <button
              className="btn btn-primary"
              onClick={handleAnalyse}
              disabled={analyseLoading}
            >
              {analyseLoading
                ? `Analysing ${progress.completed}/${progress.total}…`
                : `📊 Analyse All ${foundUrls.length} Sites`}
            </button>
          )}
          {ranked.length > 0 && (
            <button className="btn btn-outline" onClick={exportCSV}>⬇️ Download CSV</button>
          )}
        </div>

        {notice && <div className="cmp-info">{notice}</div>}
        {error && <div className="cmp-error">⚠️ {error}</div>}

        {analyseLoading && progress.total > 0 && (
          <div className="sc-progress-bar-wrap">
            <div className="sc-progress-bar" style={{ width: `${(progress.completed / progress.total) * 100}%` }} />
            <span className="sc-progress-label">{progress.completed}/{progress.total} sites analysed</span>
          </div>
        )}
      </div>

      {/* Results */}
      {ranked.length > 0 && (
        <div className="cmp-bulk-results" style={{ marginTop: 32 }}>
          <div className="cmp-bulk-filter-bar">
            <input
              type="text"
              placeholder="Filter results…"
              value={filterText}
              onChange={e => setFilterText(e.target.value)}
              className="cmp-input"
            />
            <span className="cmp-info" style={{ whiteSpace: 'nowrap' }}>{ranked.length} result{ranked.length !== 1 ? 's' : ''}</span>
          </div>

          <div className="sc-results-header">
            <h3 className="cmp-section-title" style={{ margin: 0 }}>🏆 Ranked SEO Results for "{query}"</h3>
            <button className="btn btn-outline btn-sm" onClick={exportCSV}>⬇️ Download CSV</button>
          </div>

          <div className="cmp-bulk-list">
            {ranked.map((r, i) => {
              const isWinner = r.rank === 1
              const d = r.data
              const m = r.metrics
              return (
                <div className={`cmp-bulk-card ${isWinner ? 'cmp-bulk-card-winner' : ''}`} key={r.url}>
                  <div className="cmp-bulk-card-header">
                    <div className="cmp-bulk-card-rank">
                      <span className="cmp-bulk-rank-number">#{r.rank}</span>
                      {isWinner && <span className="sc-winner-badge">👑 Top</span>}
                    </div>
                    <div className="cmp-bulk-card-title">
                      <div className="cmp-bulk-domain">{d.domain}</div>
                      <a href={r.url} target="_blank" rel="noreferrer" className="cmp-bulk-url-small">{r.url}</a>
                    </div>
                    <div className="cmp-bulk-score">
                      <span className="cmp-bulk-score-value" style={{ color: scoreColor(r.compositeScore) }}>{r.compositeScore}</span>
                      <span className="cmp-bulk-score-label">SEO Score</span>
                    </div>
                  </div>
                  <div className="cmp-bulk-card-metrics">
                    {CORE_METRICS.map(metric => (
                      <div className="cmp-bulk-metric-item" key={metric.key}>
                        <div className="cmp-bulk-metric-label">{metric.label}</div>
                        <div className={`cmp-bulk-metric-score ${getMetricClass(m[metric.key])}`}>{m[metric.key]}</div>
                      </div>
                    ))}
                  </div>
                  <div className="cmp-bulk-card-details">
                    <div className="cmp-bulk-detail">
                      <strong>Title:</strong> {formatShort(d.title, 80)}
                    </div>
                    <div className="cmp-bulk-detail">
                      <strong>Description:</strong> {formatShort(d.description, 120)}
                    </div>
                    <div className="cmp-bulk-detail">
                      <strong>Speed:</strong> {d.loadTime ? `${d.loadTime}ms` : '—'} |{' '}
                      <strong>Size:</strong> {d.pageSizeKb ? `${d.pageSizeKb}KB` : '—'} |{' '}
                      <strong>HTTPS:</strong> {d.isHttps ? '✅' : '❌'} |{' '}
                      <strong>H1:</strong> {d.headings?.h1?.[0] ? formatShort(d.headings.h1[0], 50) : 'Missing'}
                    </div>
                    {d.keywordData?.[0] && (
                      <div className="cmp-bulk-detail">
                        <strong>Top Keyword:</strong> "{d.keywordData[0].keyword}" ({d.keywordData[0].density}%)
                      </div>
                    )}
                    <div className="sc-checks-row">
                      {[
                        { label: 'Sitemap', ok: d.sitemap?.exists },
                        { label: 'Schema', ok: d.schema?.exists },
                        { label: 'Open Graph', ok: !!d.og?.title },
                        { label: 'Canonical', ok: !!d.canonical },
                        { label: 'Robots', ok: d.robots?.exists },
                      ].map(c => (
                        <span key={c.label} className={`sc-check-pill ${c.ok ? 'pass' : 'fail'}`}>
                          {c.ok ? '✅' : '❌'} {c.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function getMetricClass(score) {
  if (score >= 80) return 'cmp-metric-excellent'
  if (score >= 60) return 'cmp-metric-good'
  if (score >= 40) return 'cmp-metric-fair'
  return 'cmp-metric-poor'
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function ComparePage() {
  const [params] = useSearchParams()
  const [mode, setMode] = useState('1v1') // '1v1' | 'bulk' | 'search'

  // 1v1 States
  const [urlA, setUrlA] = useState(params.get('url1') || '')
  const [urlB, setUrlB] = useState(params.get('url2') || '')
  const [dataA, setDataA] = useState(null)
  const [dataB, setDataB] = useState(null)
  const [loadingA, setLoadingA] = useState(false)
  const [loadingB, setLoadingB] = useState(false)
  const [errorA, setErrorA] = useState('')
  const [errorB, setErrorB] = useState('')

  // Bulk States
  const [bulkUrlsText, setBulkUrlsText] = useState('')
  const [bulkUrls, setBulkUrls] = useState([])
  const [bulkResults, setBulkResults] = useState([])
  const [bulkLoading, setBulkLoading] = useState(false)
  const [bulkProgress, setBulkProgress] = useState({ completed: 0, total: 0 })
  const [bulkNotice, setBulkNotice] = useState('')
  const [bulkErrorMessage, setBulkErrorMessage] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState('desc')

  const analyse = async (url, setData, setLoading, setError) => {
    if (!url.trim()) return
    setLoading(true); setError(''); setData(null)
    try {
      const res = await analyseAPI.analyse(url.trim())
      setData(res.data)
    } catch (err) {
      setError(err.response?.data?.error || 'Analysis failed. Please check the URL.')
    } finally {
      setLoading(false)
    }
  }

  const handleBulkFileUpload = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = String(e.target.result || '')
      setBulkUrlsText(text)
      const parsed = parseCsvUrls(text)
      setBulkUrls(parsed)
      setBulkNotice(parsed.length > 0 ? `Loaded ${parsed.length} URL${parsed.length === 1 ? '' : 's'}.` : 'No valid URLs found.')
    }
    reader.readAsText(file)
  }

  const loadBulkUrls = () => {
    const parsed = parseCsvUrls(bulkUrlsText)
    setBulkUrls(parsed)
    setBulkNotice(parsed.length > 0 ? `Loaded ${parsed.length} URL${parsed.length === 1 ? '' : 's'}.` : 'No valid URLs found. Paste one URL per line or upload a CSV.')
  }

  const bulkResultsWithRank = () => {
    if (!bulkResults.length) return bulkResults
    const withScores = bulkResults.map((item) => {
      const scoreData = calculateCompositeScore(item)
      return { ...item, compositeScore: scoreData.score, metrics: scoreData.metrics }
    })
    const successfulResults = withScores.filter((item) => item.success)
    const filtered = successfulResults.filter(r =>
      r.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.data?.domain?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    const sorted = filtered.sort((a, b) => {
      return sortOrder === 'desc'
        ? (b.compositeScore || 0) - (a.compositeScore || 0)
        : (a.compositeScore || 0) - (b.compositeScore || 0)
    })
    return withScores.map((item) => {
      if (!item.success) return { ...item, rank: null }
      const rankIndex = sorted.findIndex((ranked) => ranked.url === item.url)
      return { ...item, rank: rankIndex !== -1 ? rankIndex + 1 : null }
    })
  }

  const runBulkAnalysis = async () => {
    if (!bulkUrls.length) {
      setBulkNotice('No URLs to analyse. Paste a list or upload a CSV first.')
      return
    }
    setBulkErrorMessage('')
    setBulkResults([])
    setBulkLoading(true)
    setBulkProgress({ completed: 0, total: bulkUrls.length })
    try {
      const res = await analyseAPI.bulkAnalyse(bulkUrls)
      const results = res.data?.results || []
      setBulkResults(results)
      const errors = results.filter(item => !item.success)
      if (errors.length > 0) setBulkErrorMessage(`${errors.length} site${errors.length === 1 ? '' : 's'} failed to analyse.`)
      setBulkProgress({ completed: results.length, total: bulkUrls.length })
      const savedCount = results.filter(r => r.success && r.savedId).length
      if (savedCount > 0) {
        setBulkNotice(`${savedCount} result${savedCount === 1 ? '' : 's'} saved to your Analysis History.`)
        try { window.dispatchEvent(new CustomEvent('analyses:updated', { detail: { savedCount } })) } catch (e) {}
      }
    } catch (err) {
      setBulkErrorMessage(err.response?.data?.error || 'Bulk analysis failed. Please try again.')
    } finally {
      setBulkLoading(false)
    }
  }

  const exportBulkResultsToCSV = () => {
    const rows = bulkResultsWithRank().filter(r => r.success).sort((a, b) => (a.rank || 999) - (b.rank || 999))
    if (!rows.length) { setBulkNotice('No successful results to export.'); return }
    const headers = [
      'Rank','URL','Domain','OverallScore','Title','Description','H1','PageSpeed_ms','PageSize_KB','TopKeyword','TopKeywordDensity',
      'TitleScore','DescriptionScore','HeadingsScore','PageSpeedScore','MobileFriendlyScore','LinksScore','KeywordPresenceScore'
    ]
    const csvLines = [headers.join(',')]
    rows.forEach(r => {
      const d = r.data || {}
      const metrics = r.metrics || {}
      const topKeyword = d.keywordData?.[0]?.keyword ?? ''
      const topDensity = d.keywordData?.[0]?.density ?? ''
      csvLines.push([
        r.rank || '',
        `"${(r.url || '').replace(/"/g,'""')}"`,
        `"${(d.domain || '').replace(/"/g,'""')}"`,
        r.compositeScore || '',
        `"${(d.title || '').replace(/"/g,'""')}"`,
        `"${(d.description || '').replace(/"/g,'""')}"`,
        `"${(d.headings?.h1?.[0] || '').replace(/"/g,'""')}"`,
        d.loadTime || '', d.pageSizeKb || '',
        `"${String(topKeyword).replace(/"/g,'""')}"`,
        topDensity || '',
        metrics.title || '', metrics.description || '', metrics.headings || '',
        metrics.pageSpeed || '', metrics.mobileFriendly || '', metrics.links || '', metrics.keywordPresence || ''
      ].join(','))
    })
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'bulk_results.csv'
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
    setBulkNotice(`Exported ${rows.length} rows to bulk_results.csv`)
  }

  useEffect(() => {
    if (params.get('url1')) analyse(params.get('url1'), setDataA, setLoadingA, setErrorA)
  }, [])

  const bothReady = dataA && dataB

  return (
    <div className="compare-page">
      <div className="container">
        <div className="cmp-header">
          <h1 className="cmp-title">⚖️ SEO Comparison</h1>
          <p className="cmp-subtitle">Compare websites side-by-side, bulk analyse URLs, or search a topic to find and rank competing sites.</p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', marginTop: '24px', flexWrap: 'wrap' }}>
            <button className={`btn ${mode === '1v1' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMode('1v1')}>
              ⚔️ 1-on-1 Compare
            </button>
            <button className={`btn ${mode === 'bulk' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMode('bulk')}>
              📋 Bulk Compare
            </button>
            <button className={`btn ${mode === 'search' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setMode('search')}>
              🔍 Search & Compare
            </button>
          </div>
        </div>

        {/* ── SEARCH & COMPARE MODE ── */}
        {mode === 'search' && (
          <div>
            <div className="sc-mode-info card" style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🔍</div>
              <strong>Search & Compare</strong>
              <p style={{ color: 'var(--muted2)', margin: '8px 0 0', fontSize: 14, lineHeight: 1.6 }}>
                Type any topic or search query. We'll find the top websites ranking for that term, analyse each one's SEO, and rank them so you can see who's winning and why.
              </p>
            </div>
            <SearchCompareSection />
          </div>
        )}

        {/* ── 1v1 MODE ── */}
        {mode === '1v1' && (
          <>
            <div className="cmp-inputs-grid">
              <SiteColumn index={0} data={dataA} url={urlA} setUrl={setUrlA} loading={loadingA} error={errorA} onAnalyse={() => analyse(urlA, setDataA, setLoadingA, setErrorA)} />
              <div className="cmp-vs">VS</div>
              <SiteColumn index={1} data={dataB} url={urlB} setUrl={setUrlB} loading={loadingB} error={errorB} onAnalyse={() => analyse(urlB, setDataB, setLoadingB, setErrorB)} />
            </div>

            {!dataA && !dataB && !loadingA && !loadingB && (
              <div className="cmp-empty">
                <div style={{ fontSize: 56 }}>⚖️</div>
                <h2>Enter two URLs above to compare</h2>
                <p>Enter a URL in each column and click Go to run the analysis.</p>
              </div>
            )}

            {bothReady && (
              <>
                <div className="cmp-section-title">📊 Score Breakdown</div>
                <div className="cmp-metrics-table">
                  <div className="cmp-metrics-header">
                    <div className="cmp-th domain-a">{dataA.domain}</div>
                    <div className="cmp-th center">Metric</div>
                    <div className="cmp-th domain-b">{dataB.domain}</div>
                  </div>
                  {METRICS.map(m => {
                    const va = dataA[m.key] ?? null
                    const vb = dataB[m.key] ?? null
                    const aWins = va != null && vb != null && (m.higherBetter ? va > vb : va < vb)
                    const bWins = va != null && vb != null && (m.higherBetter ? vb > va : vb < va)
                    return (
                      <div className="cmp-metric-row" key={m.key}>
                        <div className={`cmp-val ${aWins ? 'winner' : bWins ? 'loser' : ''}`} style={aWins ? { color: scoreColor(m.higherBetter ? va : 100 - va) } : {}}>
                          {va != null ? `${va}${m.unit}` : '—'}{aWins && <span className="cmp-crown">👑</span>}
                        </div>
                        <div className="cmp-metric-center">
                          <span className="cmp-metric-icon">{m.icon}</span>
                          <span className="cmp-metric-label">{m.label}</span>
                          <Winner a={va} b={vb} higherBetter={m.higherBetter} />
                        </div>
                        <div className={`cmp-val ${bWins ? 'winner' : aWins ? 'loser' : ''}`} style={bWins ? { color: scoreColor(m.higherBetter ? vb : 100 - vb) } : {}}>
                          {bWins && <span className="cmp-crown">👑</span>}{vb != null ? `${vb}${m.unit}` : '—'}
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="cmp-section-title" style={{ marginTop: 40 }}>📈 Visual Score Comparison</div>
                <div className="cmp-bars-card card">
                  {['overallScore', 'metaScore', 'contentScore', 'technicalScore', 'socialScore'].map(key => {
                    const labels = { overallScore: 'Overall', metaScore: 'Meta', contentScore: 'Content', technicalScore: 'Technical', socialScore: 'Social' }
                    const va = dataA[key] || 0
                    const vb = dataB[key] || 0
                    return (
                      <div className="cmp-bar-row" key={key}>
                        <div className="cmp-bar-label">{labels[key]}</div>
                        <div className="cmp-bar-tracks">
                          <div className="cmp-bar-track-wrap left">
                            <div className="cmp-bar-fill-a" style={{ width: `${va}%`, background: scoreColor(va) }} />
                            <span className="cmp-bar-num left-num">{va}</span>
                          </div>
                          <div className="cmp-bar-sep" />
                          <div className="cmp-bar-track-wrap right">
                            <div className="cmp-bar-fill-b" style={{ width: `${vb}%`, background: scoreColor(vb) }} />
                            <span className="cmp-bar-num right-num">{vb}</span>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  <div className="cmp-bars-legend">
                    <span className="legend-a">■ {dataA.domain}</span>
                    <span className="legend-b">■ {dataB.domain}</span>
                  </div>
                </div>

                <div className="cmp-section-title" style={{ marginTop: 40 }}>✅ Technical Checklist</div>
                <div className="cmp-check-table">
                  <div className="cmp-check-header">
                    <div className="cmp-th domain-a">{dataA.domain}</div>
                    <div className="cmp-th">Check</div>
                    <div className="cmp-th domain-b">{dataB.domain}</div>
                  </div>
                  {CHECKS.map(c => {
                    const passA = c.get(dataA)
                    const passB = c.get(dataB)
                    return (
                      <div className="cmp-check-row" key={c.key}>
                        <div className={`cmp-check-cell ${passA ? 'pass' : 'fail'}`}>{passA ? '✅' : '❌'}</div>
                        <div className="cmp-check-label">{c.label}</div>
                        <div className={`cmp-check-cell ${passB ? 'pass' : 'fail'}`}>{passB ? '✅' : '❌'}</div>
                      </div>
                    )
                  })}
                </div>

                <div className="cmp-section-title" style={{ marginTop: 40 }}>🔗 Backlink Profile Comparison</div>
                <div className="cmp-metrics-table">
                  <div className="cmp-metrics-header">
                    <div className="cmp-th domain-a">{dataA.domain}</div>
                    <div className="cmp-th center">Metric</div>
                    <div className="cmp-th domain-b">{dataB.domain}</div>
                  </div>
                  {[
                    { label: 'External Links', keyA: dataA.backlinkProfile?.totalExternal, keyB: dataB.backlinkProfile?.totalExternal, higherBetter: true },
                    { label: 'Dofollow Links', keyA: dataA.backlinkProfile?.dofollowCount, keyB: dataB.backlinkProfile?.dofollowCount, higherBetter: true },
                    { label: 'Nofollow Links', keyA: dataA.backlinkProfile?.nofollowCount, keyB: dataB.backlinkProfile?.nofollowCount, higherBetter: false },
                    { label: 'Equity Score', keyA: dataA.backlinkProfile?.equityScore, keyB: dataB.backlinkProfile?.equityScore, higherBetter: true, unit: '%' },
                  ].map(m => {
                    const va = m.keyA ?? 0; const vb = m.keyB ?? 0
                    const aWins = m.higherBetter ? va > vb : va < vb
                    const bWins = m.higherBetter ? vb > va : vb < va
                    return (
                      <div className="cmp-metric-row" key={m.label}>
                        <div className={`cmp-val ${aWins ? 'winner' : bWins ? 'loser' : ''}`}>{va}{m.unit || ''}{aWins && <span className="cmp-crown">👑</span>}</div>
                        <div className="cmp-metric-center"><span className="cmp-metric-label">{m.label}</span></div>
                        <div className={`cmp-val ${bWins ? 'winner' : aWins ? 'loser' : ''}`}>{bWins && <span className="cmp-crown">👑</span>}{vb}{m.unit || ''}</div>
                      </div>
                    )
                  })}
                </div>

                <div className="cmp-section-title" style={{ marginTop: 40 }}>🏆 Summary Verdict</div>
                {(() => {
                  const scoreKeys = ['overallScore', 'metaScore', 'contentScore', 'technicalScore', 'socialScore']
                  let aWins = 0, bWins = 0
                  scoreKeys.forEach(k => {
                    if ((dataA[k] || 0) > (dataB[k] || 0)) aWins++
                    else if ((dataB[k] || 0) > (dataA[k] || 0)) bWins++
                  })
                  const winner = aWins > bWins ? dataA : bWins > aWins ? dataB : null
                  return (
                    <div className="cmp-verdict card">
                      <div className="verdict-rings">
                        <div className="verdict-site">
                          <ScoreRing score={dataA.overallScore} size={100} strokeWidth={8} />
                          <div className="verdict-domain">{dataA.domain}</div>
                          <div className="verdict-wins">{aWins} categories won</div>
                        </div>
                        <div className="verdict-center">
                          {winner
                            ? <><div className="verdict-trophy">🏆</div><div className="verdict-winner-label">Winner</div><div className="verdict-winner-name">{winner.domain}</div></>
                            : <><div className="verdict-trophy">🤝</div><div className="verdict-winner-label">It's a tie!</div></>}
                        </div>
                        <div className="verdict-site">
                          <ScoreRing score={dataB.overallScore} size={100} strokeWidth={8} />
                          <div className="verdict-domain">{dataB.domain}</div>
                          <div className="verdict-wins">{bWins} categories won</div>
                        </div>
                      </div>
                      <div className="verdict-advice">
                        {winner === dataA && <p>🎯 <strong>{dataA.domain}</strong> leads. Focus areas for {dataB.domain}: {scoreKeys.filter(k => (dataA[k] || 0) > (dataB[k] || 0)).map(k => k.replace('Score', '')).join(', ')}.</p>}
                        {winner === dataB && <p>🎯 <strong>{dataB.domain}</strong> leads. Focus areas for {dataA.domain}: {scoreKeys.filter(k => (dataB[k] || 0) > (dataA[k] || 0)).map(k => k.replace('Score', '')).join(', ')}.</p>}
                        {!winner && <p>🤝 Both sites are evenly matched. Review individual metrics above to find specific opportunities.</p>}
                      </div>
                    </div>
                  )
                })()}
              </>
            )}

            {(dataA || dataB) && !(dataA && dataB) && !loadingA && !loadingB && (
              <div className="cmp-empty">
                <div style={{ fontSize: 42 }}>👈</div>
                <h2>Now enter the {dataA ? 'second' : 'first'} URL</h2>
                <p>Enter a URL in the {dataA ? 'right' : 'left'} column and click Go.</p>
              </div>
            )}
          </>
        )}

        {/* ── BULK MODE ── */}
        {mode === 'bulk' && (
          <div className="cmp-bulk-section">
            <div className="cmp-bulk-controls">
              <div className="cmp-bulk-row">
                <label className="cmp-label">Enter URLs (one per line) or comma-separated:</label>
                <textarea
                  className="cmp-bulk-textarea"
                  placeholder="https://example.com&#10;https://another.com"
                  value={bulkUrlsText}
                  onChange={(e) => setBulkUrlsText(e.target.value)}
                />
              </div>
              <div className="cmp-bulk-row">
                <label className="cmp-label">Or Upload CSV File:</label>
                <input type="file" accept=".csv,.txt" className="cmp-bulk-file" onChange={handleBulkFileUpload} />
              </div>
              <div className="cmp-bulk-actions">
                <button className="btn btn-secondary" onClick={loadBulkUrls}>Parse Text</button>
                <button className="btn btn-primary" onClick={runBulkAnalysis} disabled={bulkLoading || bulkUrls.length === 0}>
                  {bulkLoading ? `Analysing (${bulkProgress.completed}/${bulkProgress.total})…` : `Analyse ${bulkUrls.length} URLs`}
                </button>
                {bulkResults.length > 0 && (
                  <button className="btn btn-outline" onClick={exportBulkResultsToCSV}>⬇️ Export CSV</button>
                )}
              </div>
              {bulkNotice && <div className="cmp-info">{bulkNotice}</div>}
              {bulkErrorMessage && <div className="cmp-error">{bulkErrorMessage}</div>}
            </div>

            {bulkResults.length > 0 && (
              <div className="cmp-bulk-results">
                <div className="cmp-bulk-filter-bar">
                  <input type="text" placeholder="Search websites..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="cmp-input" />
                  <button className="btn btn-outline" onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}>
                    Sort: {sortOrder === 'desc' ? 'Highest Score' : 'Lowest Score'}
                  </button>
                </div>
                <h3 className="cmp-section-title">🏆 Ranked Results</h3>
                <div className="cmp-bulk-list">
                  {bulkResultsWithRank().filter(r => r.success).map((r, i) => {
                    const isWinner = r.rank === 1
                    const d = r.data
                    const metrics = r.metrics
                    return (
                      <div className={`cmp-bulk-card ${isWinner ? 'cmp-bulk-card-winner' : ''}`} key={d.domain || i}>
                        <div className="cmp-bulk-card-header">
                          <div className="cmp-bulk-card-rank"><span className="cmp-bulk-rank-number">#{r.rank}</span></div>
                          <div className="cmp-bulk-card-title">
                            <div className="cmp-bulk-domain">{d.domain}</div>
                            <a href={d.url} target="_blank" rel="noreferrer" className="cmp-bulk-url-small">{d.url}</a>
                          </div>
                          <div className="cmp-bulk-score">
                            <span className="cmp-bulk-score-value">{r.compositeScore}</span>
                            <span className="cmp-bulk-score-label">Score</span>
                          </div>
                        </div>
                        <div className="cmp-bulk-card-metrics">
                          {CORE_METRICS.map(m => (
                            <div className="cmp-bulk-metric-item" key={m.key}>
                              <div className="cmp-bulk-metric-label">{m.label}</div>
                              <div className={`cmp-bulk-metric-score ${getMetricClass(metrics[m.key])}`}>{metrics[m.key]}</div>
                            </div>
                          ))}
                        </div>
                        <div className="cmp-bulk-card-details">
                          <div className="cmp-bulk-detail"><strong>Title:</strong> {formatShort(d.title, 80)}</div>
                          <div className="cmp-bulk-detail"><strong>Description:</strong> {formatShort(d.description, 120)}</div>
                          <div className="cmp-bulk-detail">
                            <strong>Speed:</strong> {d.loadTime ? `${d.loadTime}ms` : '—'} |
                            <strong> Size:</strong> {d.pageSizeKb ? `${d.pageSizeKb}KB` : '—'} |
                            <strong> H1:</strong> {d.headings?.h1?.[0] ? formatShort(d.headings.h1[0], 50) : 'Missing'}
                          </div>
                          {d.keywordData?.[0] && (
                            <div className="cmp-bulk-detail"><strong>Top Keyword:</strong> "{d.keywordData[0].keyword}" ({d.keywordData[0].density}%)</div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
