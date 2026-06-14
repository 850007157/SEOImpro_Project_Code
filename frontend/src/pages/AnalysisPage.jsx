import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { analyseAPI } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import ScoreRing from '../components/ScoreRing'
import IssueItem from '../components/IssueItem'
import MetricCard from '../components/MetricCard'
import ChatBot from '../components/ChatBot'
import './AnalysisPage.css'

const TABS = [
  { id: 'overview',        label: '📊 Overview' },
  { id: 'meta',            label: '🏷️ Meta Tags' },
  { id: 'content',         label: '📝 Content' },
  { id: 'technical',       label: '⚙️ Technical' },
  { id: 'social',          label: '📡 Social' },
  { id: 'images',          label: '🖼️ Images' },
  { id: 'backlinks',       label: '🔗 Backlinks' },
  { id: 'recommendations', label: '💡 Recommendations' },
]

const LOADING_STEPS = [
  { id: 1, text: 'Fetching page HTML…' },
  { id: 2, text: 'Parsing meta tags…' },
  { id: 3, text: 'Analysing headings & content…' },
  { id: 4, text: 'Checking keyword density…' },
  { id: 5, text: 'Scanning technical SEO…' },
  { id: 6, text: 'Generating AI insights…' },
]

export default function AnalysisPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [url, setUrl] = useState(params.get('url') || '')
  const [inputUrl, setInputUrl] = useState(params.get('url') || '')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('overview')
  const inputRef = useRef(null)

  useEffect(() => {
    const u = params.get('url')
    if (u) { setUrl(u); setInputUrl(u); runAnalysis(u) }
  }, [])

  async function runAnalysis(targetUrl) {
    setLoading(true); setError(''); setData(null); setStep(0)
    // Animate steps
    const stepTimer = setInterval(() => {
      setStep(s => s < LOADING_STEPS.length ? s + 1 : s)
    }, 700)
    try {
      const res = await analyseAPI.analyse(targetUrl)
      clearInterval(stepTimer); setStep(LOADING_STEPS.length)
      setData(res.data)
    } catch (err) {
      clearInterval(stepTimer)
      if (!err.response) {
        setError('Connection Error: Cannot reach the analysis server. Please ensure the backend is running on port 5000.')
      } else if (err.response.status === 429) {
        setError('Rate Limit Exceeded: You are performing too many analyses. Please wait 15 minutes.')
      } else {
        setError(err.response?.data?.error || 'Analysis failed due to a server-side error.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!inputUrl.trim()) return
    setUrl(inputUrl.trim())
    runAnalysis(inputUrl.trim())
  }

  const scoreColor = (s) => s >= 80 ? 'var(--accent3)' : s >= 50 ? 'var(--warn)' : 'var(--danger)'
  const scoreLabel = (s) => s >= 80 ? 'Excellent' : s >= 60 ? 'Good' : s >= 40 ? 'Needs Work' : 'Poor'
  const scoreBadge = (s) => s >= 80 ? 'good' : s >= 50 ? 'warn' : 'bad'

  return (
    <>
      <div className="analysis-page">
      <div className="container z1">

        {/* ── URL BAR ── */}
        <div className="url-bar-wrap">
          <form className="url-bar" onSubmit={handleSubmit}>
            <span className="url-icon">🔍</span>
            <input
              ref={inputRef}
              type="url"
              value={inputUrl}
              onChange={e => setInputUrl(e.target.value)}
              placeholder="https://example.com"
              className="url-input"
            />
            <button type="submit" className="btn btn-primary" disabled={loading || !inputUrl.trim()}>
              {loading ? 'Analysing…' : 'Analyse'}
            </button>
          </form>
        </div>

        {/* ── LOADING ── */}
        {loading && (
          <div className="loading-panel">
            <div className="spinner" />
            <h3>Analysing <span className="text-accent">{url}</span></h3>
            <ul className="steps-list">
              {LOADING_STEPS.map((s, i) => (
                <li key={s.id} className={`step ${i < step ? 'done' : i === step ? 'active' : ''}`}>
                  <span className="step-check">{i < step ? '✓' : i === step ? '⟳' : '○'}</span>
                  {s.text}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ── ERROR ── */}
        {error && !loading && (
          <div className="error-panel">
            <div className="error-icon">⚠️</div>
            <h3>Analysis Failed</h3>
            <p>{error}</p>
            <button className="btn btn-ghost" onClick={() => { setError(''); inputRef.current?.focus() }}>Try Another URL</button>
          </div>
        )}

        {/* ── EMPTY STATE ── */}
        {!loading && !error && !data && (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h2>Enter a URL to get started</h2>
            <p>We'll analyse 50+ SEO factors and give you a full report with AI recommendations.</p>
          </div>
        )}

        {/* ── RESULTS ── */}
        {data && !loading && (
          <div className="results">

            {/* Score Header */}
            <div className="score-header">
              <div className="score-header-glow" />
              <div className="score-left">
                <ScoreRing score={data.overallScore} size={140} strokeWidth={9} />
              </div>
              <div className="score-right">
                <div className="score-domain">{data.domain}</div>
                <div className="score-url-text">{data.url}</div>
                <div className="score-grade">
                  <span className="grade-num" style={{ color: scoreColor(data.overallScore) }}>{scoreLabel(data.overallScore)}</span>
                  <span className={`badge badge-${scoreBadge(data.overallScore)}`}>{data.overallScore}/100</span>
                  <button className="btn btn-ghost btn-sm" style={{marginLeft:8}} onClick={() => navigate(`/compare?url1=${encodeURIComponent(data.url)}`)}>⚖️ Compare</button>
                </div>
                <div className="sub-scores">
                  {[
                    { label: 'Meta', score: data.metaScore },
                    { label: 'Content', score: data.contentScore },
                    { label: 'Technical', score: data.technicalScore },
                    { label: 'Social', score: data.socialScore },
                    { label: 'Images', score: data.imageScore },
                    { label: 'Backlinks', score: data.backlinkScore },
                  ].map(({ label, score }) => (
                    <div className="sub-score" key={label}>
                      <div className="sub-score-bar">
                        <div className="sub-score-fill" style={{ width: `${score}%`, background: scoreColor(score) }} />
                      </div>
                      <div className="sub-score-label">{label}</div>
                      <div className="sub-score-num" style={{ color: scoreColor(score) }}>{score}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="score-meta">
                <div className="score-meta-item">
                  <span>{data.isHttps ? '🔒' : '⚠️'}</span>
                  <span>{data.isHttps ? 'HTTPS' : 'HTTP'}</span>
                </div>
                <div className="score-meta-item">
                  <span>⏱</span><span>{data.loadTime}ms</span>
                </div>
                <div className="score-meta-item">
                  <span>📦</span><span>{data.pageSizeKb}KB</span>
                </div>
                <div className="score-meta-item">
                  <span>🔴</span>
                  <span>{data.issues?.filter(i => i.severity === 'critical').length} Critical</span>
                </div>
                <div className="score-meta-item">
                  <span>🟡</span>
                  <span>{data.issues?.filter(i => i.severity === 'warning').length} Warnings</span>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="tabs">
              {TABS.map(t => (
                <button 
                  key={t.id} 
                  className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* ── OVERVIEW TAB ── */}
            {activeTab === 'overview' && (
              <div className="tab-content">

                {/* ── SITE PREVIEW CARD (Screenshot + AI Description) ── */}
                <div className="site-preview-card">
                  <div className="site-preview-header">
                    <div className="site-preview-meta">
                      <div className="site-preview-favicon">
                        <img
                          src={`https://www.google.com/s2/favicons?domain=${data.domain}&sz=32`}
                          alt=""
                          onError={e => { e.target.style.display='none' }}
                          style={{width:20,height:20,borderRadius:4}}
                        />
                      </div>
                      <div>
                        <div className="site-preview-domain">{data.domain}</div>
                        <div className="site-preview-url">{data.url}</div>
                      </div>
                    </div>
                    <span className="ai-pill" style={{fontSize:11}}>✨ AI · GEMINI</span>
                  </div>

                  {/* Screenshot */}
                  <div className="site-screenshot-wrap">
                    {data.screenshotUrl ? (
                      <img
                        src={data.screenshotUrl}
                        alt={`Screenshot of ${data.domain}`}
                        className="site-screenshot"
                        onError={e => {
                          e.target.parentElement.innerHTML =
                            '<div class="site-screenshot-fallback">📸 Screenshot unavailable</div>'
                        }}
                      />
                    ) : (
                      <div className="site-screenshot-fallback">
                        <span style={{fontSize:32}}>🌐</span>
                        <span style={{marginTop:8,color:'var(--muted)',fontSize:13}}>
                          Screenshot unavailable — install puppeteer: <code style={{color:'var(--accent)'}}>npm install puppeteer</code>
                        </span>
                      </div>
                    )}
                    <div className="site-screenshot-overlay">
                      <a href={data.url} target="_blank" rel="noreferrer" className="site-visit-btn">
                        Visit Site ↗
                      </a>
                    </div>
                  </div>

                  {/* AI Site Description */}
                  <div className="site-description-wrap">
                    <div className="site-description-label">
                      <span style={{color:'var(--accent)',marginRight:6}}>✦</span>
                      AI Website Overview
                    </div>
                    {data.siteDescription ? (
                      <p className="site-description-text">{data.siteDescription}</p>
                    ) : (
                      <p className="site-description-text" style={{color:'var(--muted)',fontStyle:'italic'}}>
                        AI description unavailable — ensure your GEMINI_API_KEY is configured in backend/.env
                      </p>
                    )}
                  </div>
                </div>


                {/* Google SERP Preview */}
                <div className="section-title">Google SERP Preview</div>
                <p className="section-hint">How your page appears in Google search results</p>
                <div className="serp-preview">
                  <div className="serp-url">{data.url}</div>
                  <div className="serp-title">{data.title || 'Page Title Missing'}</div>
                  <div className="serp-desc">{data.description || 'No meta description. Google will auto-generate a snippet from your page content.'}</div>
                </div>

                <div className="section-title">Key Metrics</div>
                <div className="cards-grid">
                  <MetricCard icon="📄" label="Page Title" value={data.title || 'Missing'} status={data.title ? (data.title.length <= 60 ? 'good' : 'warn') : 'bad'} desc={`${data.title?.length || 0} characters`} />
                  <MetricCard icon="📝" label="Meta Description" value={data.description ? `${data.description.length} chars` : 'Missing'} status={data.description ? (data.description.length <= 160 ? 'good' : 'warn') : 'bad'} desc={data.description ? data.description.slice(0, 60) + '…' : 'Add a meta description'} />
                  <MetricCard icon="📰" label="H1 Tags" value={data.headings?.h1?.length || 0} status={data.headings?.h1?.length === 1 ? 'good' : data.headings?.h1?.length === 0 ? 'bad' : 'warn'} desc={data.headings?.h1?.[0] || 'No H1 found'} />
                  <MetricCard icon="🖼️" label="Images" value={`${data.images?.noAlt || 0} missing alt`} status={data.images?.noAlt === 0 ? 'good' : data.images?.noAlt > 3 ? 'bad' : 'warn'} desc={`${data.images?.total || 0} total images`} />
                  <MetricCard icon="🔒" label="HTTPS" value={data.isHttps ? 'Secure' : 'Not Secure'} status={data.isHttps ? 'good' : 'bad'} desc={data.isHttps ? 'SSL certificate active' : 'Install SSL certificate'} />
                  <MetricCard icon="📊" label="Word Count" value={`~${data.totalWords}`} status={data.totalWords >= 600 ? 'good' : data.totalWords >= 300 ? 'warn' : 'bad'} desc="words on page" />
                  <MetricCard icon="🗺️" label="Sitemap" value={data.sitemap?.exists ? 'Found' : 'Missing'} status={data.sitemap?.exists ? 'good' : 'warn'} desc={data.sitemap?.url || 'No sitemap.xml found'} />
                  <MetricCard icon="🤖" label="Robots.txt" value={data.robots?.exists ? 'Found' : 'Missing'} status={data.robots?.exists ? 'good' : 'warn'} desc={data.robots?.hasSitemap ? 'Sitemap referenced' : 'Add Sitemap directive'} />
                  <MetricCard icon="🔖" label="Schema Markup" value={data.schema?.exists ? 'Present' : 'Missing'} status={data.schema?.exists ? 'good' : 'warn'} desc={data.schema?.types?.join(', ') || 'Add JSON-LD structured data'} />
                  <MetricCard icon="🔗" label="Canonical URL" value={data.canonical ? 'Set' : 'Missing'} status={data.canonical ? 'good' : 'warn'} desc={data.canonical || 'Add canonical link tag'} />
                  <MetricCard icon="⏱" label="Load Time" value={`${data.loadTime}ms`} status={data.loadTime < 2000 ? 'good' : data.loadTime < 4000 ? 'warn' : 'bad'} desc={data.loadTime < 2000 ? 'Excellent speed' : 'Consider optimising'} />
                  <MetricCard icon="🌐" label="Language" value={data.lang || 'Not set'} status={data.lang ? 'good' : 'warn'} desc='HTML lang attribute' />
                </div>

                <div className="section-title">Issues Found ({data.issues?.length})</div>
                <div className="issues-list">
                  {data.issues?.sort((a,b) => {
                    const order = { critical: 0, warning: 1, info: 2 }
                    return order[a.severity] - order[b.severity]
                  }).map((issue, i) => <IssueItem key={i} issue={issue} />)}
                </div>
              </div>
            )}

            {/* ── META TAGS TAB ── */}
            {activeTab === 'meta' && (
              <div className="tab-content">
                <div className="section-title" style={{marginTop:32}}>Meta Tag Details</div>
                <div className="meta-table">
                  {[
                    { tag: 'title', value: data.title, ideal: '30-60 chars', len: data.title?.length },
                    { tag: 'meta description', value: data.description, ideal: '120-160 chars', len: data.description?.length },
                    { tag: 'meta keywords', value: data.keywords_meta, ideal: 'Optional', len: null },
                    { tag: 'canonical', value: data.canonical, ideal: 'Full URL', len: null },
                    { tag: 'viewport', value: data.viewport, ideal: 'width=device-width, initial-scale=1', len: null },
                    { tag: 'robots', value: data.robots_meta || 'index, follow (default)', ideal: 'index, follow', len: null },
                    { tag: 'lang', value: data.lang, ideal: 'e.g. en', len: null },
                    { tag: 'charset', value: data.charset, ideal: 'UTF-8', len: null },
                    { tag: 'author', value: data.author, ideal: 'Author name', len: null },
                  ].map(({ tag, value, ideal, len }) => (
                    <div className="meta-row" key={tag}>
                      <div className="meta-tag-name">{tag}</div>
                      <div className="meta-tag-value">{value || <span className="text-warn">Not set</span>}</div>
                      <div className="meta-tag-ideal text-muted">{ideal}{len ? ` · ${len} chars` : ''}</div>
                      <div className={`meta-status ${value ? 'good' : 'missing'}`}>{value ? '✓' : '✗'}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── CONTENT TAB ── */}
            {activeTab === 'content' && (
              <div className="tab-content">
                <div className="section-title">Headings Structure</div>
                <div className="headings-tree">
                  {['h1','h2','h3','h4'].map(tag => (
                    data.headings?.[tag]?.length > 0 && (
                      <div key={tag} className="heading-group">
                        <div className={`heading-tag ${tag}`}>{tag.toUpperCase()}</div>
                        <div className="heading-items">
                          {data.headings[tag].map((h, i) => (
                            <div className="heading-item" key={i}>{h}</div>
                          ))}
                        </div>
                      </div>
                    )
                  ))}
                  {!data.headings?.h1?.length && <div className="text-warn">⚠️ No H1 tag found — add one immediately!</div>}
                </div>

                <div className="section-title" style={{marginTop:32}}>Keyword Density</div>
                <div className="kw-table-wrap">
                  <table className="kw-table">
                    <thead>
                      <tr><th>Keyword</th><th>Count</th><th>Density</th><th>In Title</th><th>In Desc</th><th>Bar</th></tr>
                    </thead>
                    <tbody>
                      {data.keywordData?.slice(0, 15).map((kw, i) => (
                        <tr key={i}>
                          <td className="kw-word">{kw.keyword}</td>
                          <td>{kw.count}</td>
                          <td><span className={parseFloat(kw.density) > 4 ? 'text-warn' : 'text-good'}>{kw.density}%</span></td>
                          <td>{kw.inTitle ? '✅' : '—'}</td>
                          <td>{kw.inDescription ? '✅' : '—'}</td>
                          <td><div className="kw-bar"><div className="kw-fill" style={{ width: `${Math.min(parseFloat(kw.density) * 20, 100)}%` }} /></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="section-title" style={{marginTop:32}}>Content Metrics</div>
                <div className="cards-grid">
                  <MetricCard icon="📊" label="Word Count" value={data.totalWords} status={data.totalWords >= 600 ? 'good' : data.totalWords >= 300 ? 'warn' : 'bad'} desc="Aim for 600+ words" />
                  <MetricCard icon="🔗" label="Internal Links" value={data.links?.internal} status={data.links?.internal >= 3 ? 'good' : 'warn'} desc="Links to same domain" />
                  <MetricCard icon="↗️" label="External Links" value={data.links?.external} status="neutral" desc="Links to other domains" />
                  <MetricCard icon="🚫" label="Nofollow Links" value={data.links?.nofollow} status={data.links?.nofollow === 0 ? 'good' : 'neutral'} desc="Links with rel=nofollow" />
                  <MetricCard icon="🖼️" label="Total Images" value={data.images?.total} status="neutral" desc={`${data.images?.noAlt} missing alt text`} />
                  <MetricCard icon="❌" label="Images w/o Alt" value={data.images?.noAlt} status={data.images?.noAlt === 0 ? 'good' : 'bad'} desc="Should be 0" />
                </div>
              </div>
            )}

            {/* ── TECHNICAL TAB ── */}
            {activeTab === 'technical' && (
              <div className="tab-content">
                <div className="section-title">Technical SEO Checks</div>
                <div className="tech-checks">
                  {[
                    { label: 'HTTPS / SSL', pass: data.isHttps, detail: data.isHttps ? 'Site is served over HTTPS' : 'Install SSL certificate immediately' },
                    { label: 'robots.txt', pass: data.robots?.exists, detail: data.robots?.exists ? `Found · Sitemap: ${data.robots.hasSitemap ? 'Yes' : 'No'}` : 'Create /robots.txt' },
                    { label: 'XML Sitemap', pass: data.sitemap?.exists, detail: data.sitemap?.url || 'No sitemap.xml found' },
                    { label: 'Canonical Tag', pass: !!data.canonical, detail: data.canonical || 'Add <link rel="canonical"> tag' },
                    { label: 'Viewport Meta', pass: !!data.viewport, detail: data.viewport || 'Add viewport meta tag for mobile' },
                    { label: 'Language Attribute', pass: !!data.lang, detail: data.lang || 'Add lang attribute to <html>' },
                    { label: 'Structured Data', pass: data.schema?.exists, detail: data.schema?.exists ? `Types: ${data.schema.types.join(', ')}` : 'Add JSON-LD schema markup' },
                    { label: 'Page Returns 200', pass: data.statusCode === 200, detail: `HTTP status: ${data.statusCode}` },
                  ].map(({ label, pass, detail }) => (
                    <div className={`tech-check ${pass ? 'pass' : 'fail'}`} key={label}>
                      <span className="tech-check-icon">{pass ? '✅' : '❌'}</span>
                      <div className="tech-check-body">
                        <div className="tech-check-label">{label}</div>
                        <div className="tech-check-detail text-muted text-sm">{detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="section-title" style={{marginTop:32}}>Performance</div>
                <div className="perf-grid">
                  {[
                    { label: 'Load Time', value: data.loadTime, unit: 'ms', good: 2000, warn: 4000, fmt: v => `${v}ms` },
                    { label: 'Page Size', value: data.pageSizeKb, unit: 'KB', good: 500, warn: 1000, fmt: v => `${v} KB` },
                  ].map(({ label, value, good, warn, fmt }) => (
                    <div className="perf-card card" key={label}>
                      <div className="perf-label text-muted text-sm">{label}</div>
                      <div className="perf-value" style={{ color: value < good ? 'var(--accent3)' : value < warn ? 'var(--warn)' : 'var(--danger)' }}>
                        {fmt(value)}
                      </div>
                      <div className="perf-bar-track">
                        <div className="perf-bar-fill" style={{
                          width: `${Math.min((value / (warn * 1.5)) * 100, 100)}%`,
                          background: value < good ? 'var(--accent3)' : value < warn ? 'var(--warn)' : 'var(--danger)'
                        }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── SOCIAL TAB ── */}
            {activeTab === 'social' && (
              <div className="tab-content">
                <div className="section-title">Social Share Preview</div>
                <p className="section-hint">How your page looks when shared on social media</p>
                <div className="social-preview-card">
                  <div className="social-og-image">{data.og?.image ? <img src={data.og.image} alt="OG" onError={e => e.target.style.display='none'} /> : <span>🖼️ No OG Image</span>}</div>
                  <div className="social-og-body">
                    <div className="social-og-domain">{data.domain}</div>
                    <div className="social-og-title">{data.og?.title || data.title || 'No title set'}</div>
                    <div className="social-og-desc text-muted">{data.og?.description || data.description || 'No description set'}</div>
                  </div>
                </div>

                <div className="section-title" style={{marginTop:32}}>Open Graph Tags</div>
                <div className="meta-table">
                  {Object.entries(data.og || {}).map(([key, val]) => (
                    <div className="meta-row" key={key}>
                      <div className="meta-tag-name">og:{key}</div>
                      <div className="meta-tag-value">{val || <span className="text-warn">Not set</span>}</div>
                      <div className={`meta-status ${val ? 'good' : 'missing'}`}>{val ? '✓' : '✗'}</div>
                    </div>
                  ))}
                </div>

                <div className="section-title" style={{marginTop:32}}>Twitter Card Tags</div>
                <div className="meta-table">
                  {Object.entries(data.twitter || {}).map(([key, val]) => (
                    <div className="meta-row" key={key}>
                      <div className="meta-tag-name">twitter:{key}</div>
                      <div className="meta-tag-value">{val || <span className="text-warn">Not set</span>}</div>
                      <div className={`meta-status ${val ? 'good' : 'missing'}`}>{val ? '✓' : '✗'}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── IMAGES TAB ── */}
            {activeTab === 'images' && (() => {
              const imgs = data.images || {}
              const list = imgs.list || []
              const total = imgs.total || 0
              const fmt = imgs.formatBreakdown || {}
              const fmtEntries = Object.entries(fmt).sort((a,b) => b[1]-a[1])
              const scoreColor = s => s >= 80 ? 'var(--accent3)' : s >= 50 ? 'var(--warn)' : 'var(--danger)'
              return (
                <div className="tab-content">
                  {/* Summary Cards */}
                  <div className="section-title">Image SEO Health</div>
                  <p className="section-hint">Automated technical audit of all {total} images found on this page</p>
                  <div className="cards-grid" style={{gridTemplateColumns:'repeat(auto-fill,minmax(170px,1fr))'}}>
                    <MetricCard icon="🖼️" label="Total Images" value={total} status="neutral" desc="images on page" />
                    <MetricCard icon="⭐" label="Avg Image Score" value={`${imgs.avgScore ?? 100}/100`} status={(imgs.avgScore??100)>=80?'good':(imgs.avgScore??100)>=50?'warn':'bad'} desc="overall image SEO quality" />
                    <MetricCard icon="📝" label="Alt Text" value={`${total - (imgs.noAlt||0)}/${total}`} status={(imgs.noAlt||0)===0?'good':(imgs.noAlt||0)>3?'bad':'warn'} desc={`${imgs.noAlt||0} missing alt text`} />
                    <MetricCard icon="🚀" label="Modern Format" value={`${imgs.modernFormatCount||0}/${total}`} status={(imgs.modernFormatCount||0)===total?'good':(imgs.modernFormatCount||0)>total/2?'warn':'bad'} desc="WebP / AVIF / SVG" />
                    <MetricCard icon="⏳" label="Lazy Loaded" value={`${imgs.lazyLoadedCount||0}/${total}`} status={(imgs.lazyLoadedCount||0)>=total*0.8?'good':(imgs.lazyLoadedCount||0)>total*0.4?'warn':'bad'} desc="below-fold loading" />
                    <MetricCard icon="📐" label="Has Dimensions" value={`${imgs.withDimensionsCount||0}/${total}`} status={(imgs.withDimensionsCount||0)===total?'good':(imgs.withDimensionsCount||0)>total/2?'warn':'bad'} desc="prevents layout shift" />
                    <MetricCard icon="📱" label="Responsive" value={`${imgs.responsiveCount||0}/${total}`} status={(imgs.responsiveCount||0)>=total*0.5?'good':'warn'} desc="has srcset attribute" />
                    <MetricCard icon="🏷️" label="Good Filenames" value={`${imgs.descriptiveFilenameCount||0}/${total}`} status={(imgs.descriptiveFilenameCount||0)===total?'good':'warn'} desc="descriptive names" />
                  </div>

                  {/* Format Breakdown */}
                  {fmtEntries.length > 0 && (
                    <>
                      <div className="section-title" style={{marginTop:32}}>Format Distribution</div>
                      <div className="card" style={{padding:24}}>
                        <div style={{display:'flex',flexWrap:'wrap',gap:12,marginBottom:16}}>
                          {fmtEntries.map(([fmt, count]) => {
                            const isModern = ['webp','avif','svg'].includes(fmt)
                            const color = isModern ? 'var(--accent3)' : fmt === 'unknown' ? 'var(--muted)' : 'var(--warn)'
                            return (
                              <div key={fmt} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 16px',background:'var(--surface2)',borderRadius:10,border:`1px solid ${color}33`}}>
                                <span style={{fontSize:11,fontWeight:700,color,fontFamily:'var(--mono)',textTransform:'uppercase'}}>{fmt}</span>
                                <span style={{fontWeight:700,fontSize:16}}>{count}</span>
                                <span style={{fontSize:11,color:'var(--muted)'}}>{Math.round(count/total*100)}%</span>
                                {isModern && <span style={{fontSize:12}}>✅</span>}
                              </div>
                            )
                          })}
                        </div>
                        <div style={{height:10,background:'var(--border2)',borderRadius:5,overflow:'hidden',display:'flex'}}>
                          {fmtEntries.map(([fmt, count]) => {
                            const isModern = ['webp','avif','svg'].includes(fmt)
                            const color = isModern ? 'var(--accent3)' : fmt === 'unknown' ? 'var(--muted)' : 'var(--warn)'
                            return <div key={fmt} style={{width:`${count/total*100}%`,background:color,transition:'width 0.6s ease'}} />
                          })}
                        </div>
                        <p style={{marginTop:12,fontSize:12,color:'var(--muted)',fontFamily:'var(--mono)'}}>
                          💡 {Math.round(((imgs.modernFormatCount||0)/Math.max(total,1))*100)}% of your images use modern formats. Target: 100% WebP/AVIF for best performance.
                        </p>
                      </div>
                    </>
                  )}

                  {/* Image List */}
                  <div className="section-title" style={{marginTop:32}}>Image Audit ({list.length}{list.length >= 50 ? ' — showing first 50' : ''})</div>
                  {list.length === 0 ? (
                    <div className="card" style={{padding:40,textAlign:'center',color:'var(--muted)'}}>
                      <div style={{fontSize:40,marginBottom:12}}>🖼️</div>
                      <p>No images found on this page.</p>
                    </div>
                  ) : (
                    <div className="card" style={{overflow:'hidden',padding:0}}>
                      <div style={{overflowX:'auto'}}>
                        <table className="kw-table" style={{margin:0,minWidth:700}}>
                          <thead>
                            <tr>
                              <th style={{width:32}}>#</th>
                              <th>Preview / File</th>
                              <th>Alt Text</th>
                              <th>Format</th>
                              <th style={{textAlign:'center'}}>Lazy</th>
                              <th style={{textAlign:'center'}}>Dims</th>
                              <th style={{textAlign:'center'}}>Srcset</th>
                              <th style={{width:80}}>Score</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((img, i) => {
                              const isModern = ['webp','avif','svg'].includes(img.format)
                              const fmtColor = isModern ? 'var(--accent3)' : 'var(--warn)'
                              return (
                                <tr key={i}>
                                  <td style={{color:'var(--muted)',fontSize:11}}>{i+1}</td>
                                  <td>
                                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                                      {img.src && !img.src.startsWith('data:') ? (
                                        <img src={img.src} alt="" style={{width:36,height:36,objectFit:'cover',borderRadius:6,border:'1px solid var(--border)',background:'var(--surface2)',flexShrink:0}}
                                          onError={e => { e.target.style.display='none' }} />
                                      ) : (
                                        <div style={{width:36,height:36,borderRadius:6,background:'var(--surface2)',border:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16,flexShrink:0}}>
                                          {img.src.startsWith('data:') ? '📊' : '🖼️'}
                                        </div>
                                      )}
                                      <div style={{minWidth:0}}>
                                        <div style={{fontFamily:'var(--mono)',fontSize:11,color:'var(--accent)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',maxWidth:180}} title={img.src}>{img.filename || img.src.slice(0,40)}</div>
                                        {img.imgIssues.length > 0 && (
                                          <div style={{fontSize:10,color:'var(--warn)',marginTop:2}}>{img.imgIssues[0]}</div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td style={{maxWidth:200}}>
                                    {img.isDecorative
                                      ? <span style={{fontSize:11,color:'var(--muted)',fontStyle:'italic'}}>decorative</span>
                                      : img.hasAlt
                                        ? <span style={{fontSize:12,color:'var(--muted2)',display:'block',wordBreak:'break-word',whiteSpace:'normal',lineHeight:1.5}}>{img.alt}</span>
                                        : <span style={{color:'var(--danger)',fontSize:11,fontWeight:700}}>❌ missing</span>
                                    }
                                  </td>
                                  <td>
                                    <span style={{fontFamily:'var(--mono)',fontSize:11,fontWeight:700,color:fmtColor,textTransform:'uppercase',padding:'2px 8px',background:`${fmtColor}18`,borderRadius:6}}>
                                      {img.format}
                                    </span>
                                  </td>
                                  <td style={{textAlign:'center'}}>{img.isLazyLoaded ? '✅' : '❌'}</td>
                                  <td style={{textAlign:'center'}}>{img.hasDimensions ? '✅' : '❌'}</td>
                                  <td style={{textAlign:'center'}}>{img.hasResponsive ? '✅' : '—'}</td>
                                  <td>
                                    <div style={{display:'flex',alignItems:'center',gap:6}}>
                                      <div style={{flex:1,height:4,background:'var(--border2)',borderRadius:2,overflow:'hidden'}}>
                                        <div style={{width:`${img.imgScore}%`,height:'100%',background:scoreColor(img.imgScore),borderRadius:2}} />
                                      </div>
                                      <span style={{fontSize:11,fontWeight:700,color:scoreColor(img.imgScore),minWidth:28}}>{img.imgScore}</span>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Best Practices Panel */}
                  <div className="ai-card" style={{marginTop:24}}>
                    <div className="ai-card-header">
                      <span className="ai-pill">🖼️ IMAGE SEO</span>
                      <span className="ai-card-title">Image Optimisation Best Practices</span>
                    </div>
                    <div style={{padding:'0 20px 20px',display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:14}}>
                      {[
                        { icon:'📝', label:'Alt Text', tip:'Every non-decorative image needs descriptive alt text. Include your target keyword naturally. Decorative images should have alt="".' },
                        { icon:'🚀', label:'WebP / AVIF', tip:'Convert JPG/PNG to WebP for 25-35% smaller files. Use AVIF for even better compression. Always provide a fallback with <picture>.' },
                        { icon:'⏳', label:'Lazy Loading', tip:'Add loading="lazy" to all images below the fold. This defers loading until the user scrolls down, improving LCP scores.' },
                        { icon:'📐', label:'Explicit Dimensions', tip:'Always set width and height attributes. This reserves space in the layout and eliminates Cumulative Layout Shift (CLS).' },
                        { icon:'🏷️', label:'Descriptive Filenames', tip:'Use keyword-rich filenames like "red-leather-sofa.webp" instead of "img001.jpg". Google indexes image filenames.' },
                        { icon:'📱', label:'Responsive Images', tip:'Use srcset and sizes attributes to serve appropriately sized images for mobile, tablet, and desktop viewports.' },
                      ].map(p => (
                        <div key={p.label} style={{display:'flex',gap:12,alignItems:'flex-start'}}>
                          <div style={{width:34,height:34,borderRadius:8,background:'var(--surface2)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:18,flexShrink:0}}>{p.icon}</div>
                          <div>
                            <div style={{fontSize:13,fontWeight:700,marginBottom:4}}>{p.label}</div>
                            <div style={{fontSize:12,color:'var(--muted2)',lineHeight:1.6}}>{p.tip}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* ── BACKLINKS TAB ── */}
            {activeTab === 'backlinks' && (() => {
              const bp = data.backlinkProfile || {}
              const links = bp.links || []
              return (
                <div className="tab-content">
                  {/* Summary Cards */}
                  <div className="section-title">Outbound Link Profile</div>
                  <p className="section-hint">Analysis of all external links found on this page — their equity, anchor text distribution, and follow status.</p>
                  <div className="cards-grid" style={{gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))'}}>
                    <MetricCard icon="🔗" label="Total External Links" value={bp.totalExternal ?? 0} status={bp.totalExternal > 0 ? 'good' : 'warn'} desc="Links pointing to other domains" />
                    <MetricCard icon="✅" label="Dofollow Links" value={bp.dofollowCount ?? 0} status={(bp.dofollowCount ?? 0) > 0 ? 'good' : 'warn'} desc="Pass link equity" />
                    <MetricCard icon="🚫" label="Nofollow Links" value={bp.nofollowCount ?? 0} status={(bp.nofollowCount ?? 0) === 0 ? 'good' : 'neutral'} desc="Do not pass equity" />
                    <MetricCard icon="⚡" label="Link Equity Score" value={`${bp.equityScore ?? 100}%`} status={(bp.equityScore ?? 100) >= 70 ? 'good' : (bp.equityScore ?? 100) >= 40 ? 'warn' : 'bad'} desc="Dofollow / total ratio" />
                  </div>

                  {/* Equity Bar */}
                  <div className="card" style={{padding:'24px',marginTop:24}}>
                    <div className="section-title" style={{marginBottom:16}}>Link Equity Distribution</div>
                    <div style={{display:'flex',alignItems:'center',gap:16}}>
                      <div style={{flex:1}}>
                        <div style={{height:14,background:'var(--border2)',borderRadius:7,overflow:'hidden',display:'flex'}}>
                          <div style={{width:`${bp.equityScore ?? 100}%`,background:'var(--accent3)',transition:'width 0.6s ease'}} />
                          <div style={{flex:1,background:'var(--danger)',opacity:0.5}} />
                        </div>
                        <div style={{display:'flex',justifyContent:'space-between',marginTop:8,fontSize:12,color:'var(--muted)'}}>
                          <span>✅ Dofollow ({bp.dofollowCount ?? 0})</span>
                          <span>🚫 Nofollow ({bp.nofollowCount ?? 0})</span>
                        </div>
                      </div>
                      <div style={{fontSize:28,fontWeight:800,color:((bp.equityScore??100)>=70)?'var(--accent3)':((bp.equityScore??100)>=40)?'var(--warn)':'var(--danger)'}}>
                        {bp.equityScore ?? 100}%
                      </div>
                    </div>
                  </div>

                  {/* Top Anchor Texts */}
                  {bp.topAnchors?.length > 0 && (
                    <>
                      <div className="section-title" style={{marginTop:32}}>Top Anchor Texts</div>
                      <div className="card" style={{padding:'0',overflow:'hidden'}}>
                        <table className="kw-table" style={{margin:0}}>
                          <thead><tr><th>Anchor Text</th><th>Count</th><th style={{width:'40%'}}>Distribution</th></tr></thead>
                          <tbody>
                            {bp.topAnchors.map((a, i) => {
                              const maxCount = bp.topAnchors[0]?.count || 1
                              return (
                                <tr key={i}>
                                  <td className="kw-word">{a.text}</td>
                                  <td>{a.count}</td>
                                  <td><div className="kw-bar"><div className="kw-fill" style={{width:`${(a.count/maxCount)*100}%`}} /></div></td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {/* Link List */}
                  <div className="section-title" style={{marginTop:32}}>External Links ({links.length}{links.length >= 50 ? '+' : ''})</div>
                  {links.length === 0 ? (
                    <div className="card" style={{padding:32,textAlign:'center',color:'var(--muted)'}}>
                      <div style={{fontSize:36,marginBottom:12}}>🔗</div>
                      <p>No external links found on this page.</p>
                    </div>
                  ) : (
                    <div className="card" style={{overflow:'hidden',padding:0}}>
                      <div style={{overflowX:'auto'}}>
                        <table className="kw-table" style={{margin:0,minWidth:600}}>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Link URL</th>
                              <th>Anchor Text</th>
                              <th>Follow</th>
                            </tr>
                          </thead>
                          <tbody>
                            {links.map((link, i) => (
                              <tr key={i}>
                                <td style={{color:'var(--muted)',width:40}}>{i+1}</td>
                                <td>
                                  <a href={link.href} target="_blank" rel="noopener noreferrer"
                                    style={{color:'var(--accent)',fontFamily:'var(--mono)',fontSize:12,wordBreak:'break-all',textDecoration:'none'}}>
                                    {link.href.length > 70 ? link.href.slice(0,70)+'…' : link.href}
                                  </a>
                                </td>
                                <td style={{maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',color:'var(--muted2)',fontSize:13}}>
                                  {link.text || <em style={{opacity:0.5}}>no text</em>}
                                </td>
                                <td>
                                  <span style={{
                                    display:'inline-block',padding:'2px 10px',borderRadius:20,fontSize:11,fontWeight:700,
                                    background: link.nofollow ? 'rgba(239,68,68,0.1)' : 'rgba(16,185,129,0.1)',
                                    color: link.nofollow ? 'var(--danger)' : 'var(--accent3)',
                                  }}>
                                    {link.nofollow ? 'nofollow' : 'dofollow'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* SEO Advice */}
                  <div className="ai-card" style={{marginTop:24}}>
                    <div className="ai-card-header">
                      <span className="ai-pill">💡 LINK HEALTH</span>
                      <span className="ai-card-title">Backlink Profile Insights</span>
                    </div>
                    <div style={{padding:'0 20px 20px',color:'var(--muted2)',fontSize:14,lineHeight:1.7}}>
                      {(bp.equityScore ?? 100) < 50 && <p>⚠️ <strong>Low equity score:</strong> More than half your outbound links use nofollow. This isn't inherently bad, but review whether important editorial links should pass equity.</p>}
                      {(bp.totalExternal ?? 0) === 0 && <p>⚠️ <strong>No external links:</strong> Linking to authoritative external sources can improve trust signals and provide value to readers.</p>}
                      {(bp.totalExternal ?? 0) > 30 && <p>⚠️ <strong>High link count ({bp.totalExternal}):</strong> Too many outbound links on one page can dilute link equity. Consider auditing which links are truly necessary.</p>}
                      {(bp.equityScore ?? 100) >= 70 && (bp.totalExternal ?? 0) > 0 && (bp.totalExternal ?? 0) <= 30 && <p>✅ <strong>Healthy link profile:</strong> Good mix of dofollow links with a reasonable count. Keep linking to high-quality, relevant sources.</p>}
                      <p>💡 <strong>Best practices:</strong> Link to authoritative sources with descriptive anchor text. Use nofollow for sponsored or UGC links. Avoid link farms or low-quality directories.</p>
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* ── RECOMMENDATIONS TAB ── */}
            {activeTab === 'recommendations' && (
              <div className="tab-content">
                <div className="section-title">Prioritised Action Plan</div>
                <div className="rec-list">
                  {data.recommendations?.map((rec, i) => (
                    <div className={`rec-card card`} key={i} style={{ animationDelay: `${i * 0.05}s` }}>
                      <div className={`rec-priority pri-${rec.priority}`}>{rec.priority.toUpperCase()}</div>
                      <div className="rec-body">
                        <div className="rec-title">{rec.title}</div>
                        <div className="rec-action text-muted text-sm">{rec.action}</div>
                        <div className="rec-impact text-xs" style={{ color: 'var(--accent3)', marginTop: 6 }}>📈 {rec.impact}</div>
                      </div>
                      <div className={`badge badge-neutral`}>{rec.category}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>

    {/* Context-aware chatbot when analysis is loaded */}
    {data && (
      <ChatBot
        context={{
          url: data.url,
          domain: data.domain,
          score: data.overallScore,
          issues: data.issues?.length || 0,
        }}
      />
    )}
    </>
  )
}
