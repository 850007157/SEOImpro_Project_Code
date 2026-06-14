import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { analyseAPI, aiFeaturesAPI } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import './AIFeaturesPage.css'

// ── Reusable helpers ──────────────────────────────────────────────────────────

function ScoreBar({ label, value, max = 100 }) {
  const pct = Math.min(100, Math.round((value / max) * 100))
  const color = pct >= 70 ? '#22c55e' : pct >= 40 ? '#eab308' : '#ef4444'
  return (
    <div className="af-score-row" style={{ display: 'flex', alignItems: 'center', gap: '.75rem', marginBottom: '.5rem' }}>
      <span className="af-score-label">{label}</span>
      <div className="af-score-bar-wrap">
        <div className="af-score-bar" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="af-score-num" style={{ color }}>{value}</span>
    </div>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  return (
    <button className="af-copy-btn" onClick={() => {
      navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }}>{copied ? '✅ Copied!' : '📋 Copy'}</button>
  )
}

function FeatureCard({ icon, title, desc, badge, children, onRun, loading }) {
  return (
    <div className="af-card">
      <div className="af-card-header">
        <span className="af-card-icon">{icon}</span>
        <div>
          <div className="af-card-title">{title}{badge && <span className="af-badge">{badge}</span>}</div>
          <div className="af-card-desc">{desc}</div>
        </div>
      </div>
      <button className="af-run-btn" onClick={onRun} disabled={loading}>
        {loading && <span className="af-spinner" />}
        {loading ? 'Analysing…' : `Run ${title}`}
      </button>
      {children}
    </div>
  )
}

// ── Result Renderers ──────────────────────────────────────────────────────────

function AIVisibilityResult({ data }) {
  if (!data) return null
  const citationColor = data.citationProbability === 'High' ? 'good' : data.citationProbability === 'Medium' ? 'warn' : 'bad'
  return (
    <div className="af-result">
      <div className="af-result-title">AI Visibility Scores</div>
      <ScoreBar label="Traditional SEO Score" value={data.seoScore} />
      <ScoreBar label="AEO Score (Answer Engines)" value={data.aeoScore} />
      <ScoreBar label="GEO Score (Generative AI)" value={data.geoScore} />
      <ScoreBar label="Overall AI Visibility" value={data.aiVisibilityScore} />
      <ScoreBar label="AI Readiness" value={data.aiReadinessScore} />
      <div style={{ marginTop: '.75rem' }}>
        <span className={`af-tag ${citationColor}`}>Citation Probability: {data.citationProbability}</span>
      </div>
      {data.aeoInsights && <div className="af-insight" style={{ marginTop: '.75rem' }}><strong>AEO:</strong> {data.aeoInsights}</div>}
      {data.geoInsights && <div className="af-insight"><strong>GEO:</strong> {data.geoInsights}</div>}
      {data.improvements?.length > 0 && (
        <div className="af-section">
          <h4>Improvements</h4>
          <ul className="af-list">{data.improvements.map((i, x) => <li key={x}>{i}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

function ContentGapResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">Content Gap Analysis</div>
      <ScoreBar label="Content Depth Score" value={data.contentDepthScore} />
      {data.topInsight && <div className="af-insight">{data.topInsight}</div>}
      {data.competitorEdge && <div className="af-insight" style={{ borderColor: 'rgba(234,179,8,.3)' }}><strong>Competitor edge:</strong> {data.competitorEdge}</div>}
      {[
        ['Missing Topics', data.missingTopics],
        ['Missing Keywords', data.missingKeywords],
        ['Missing Entities', data.missingEntities],
        ['Missing FAQs', data.missingFAQs],
        ['Missing Schema', data.missingSchema],
      ].map(([label, items]) => items?.length > 0 && (
        <div className="af-section" key={label}>
          <h4>{label}</h4>
          <ul className="af-list">{items.map((i, x) => <li key={x}>{i}</li>)}</ul>
        </div>
      ))}
    </div>
  )
}

function RewriteResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">AI Rewrite Suggestions</div>
      {data.titleRewrites?.map((t, i) => (
        <div className="af-meta-item" key={i}>
          <div className="af-meta-type">Title Option {i + 1}</div>
          <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginBottom: '.3rem', textDecoration: 'line-through' }}>{t.original}</div>
          <div className="af-meta-text" style={{ fontWeight: 700 }}>→ {t.suggestion}</div>
          <div className="af-meta-chars">{t.reason}</div>
        </div>
      ))}
      {data.descriptionRewrite && (
        <div className="af-meta-item">
          <div className="af-meta-type">Description Rewrite</div>
          <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginBottom: '.3rem', textDecoration: 'line-through' }}>{data.descriptionRewrite.original}</div>
          <div className="af-meta-text">→ {data.descriptionRewrite.suggestion}</div>
          <div className="af-meta-chars">{data.descriptionRewrite.reason}</div>
        </div>
      )}
      {data.eeatImprovements?.length > 0 && (
        <div className="af-section" style={{ marginTop: '.75rem' }}>
          <h4>EEAT Improvements</h4>
          <ul className="af-list">{data.eeatImprovements.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

function MetaGeneratorResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">Generated Meta Tags</div>
      <div className="af-section"><h4>Title Options</h4>
        {data.titles?.map((t, i) => (
          <div className="af-meta-item" key={i}>
            <div className="af-meta-type">{t.type}</div>
            <div className="af-meta-text">{t.title}</div>
            <div className="af-meta-chars">{t.charCount} chars</div>
            <CopyButton text={t.title} />
          </div>
        ))}
      </div>
      <div className="af-section"><h4>Description Options</h4>
        {data.descriptions?.map((d, i) => (
          <div className="af-meta-item" key={i}>
            <div className="af-meta-type">{d.type}</div>
            <div className="af-meta-text">{d.description}</div>
            <div className="af-meta-chars">{d.charCount} chars</div>
            <CopyButton text={d.description} />
          </div>
        ))}
      </div>
      {data.ogTitle && (
        <div className="af-section"><h4>Open Graph</h4>
          <div className="af-meta-item">
            <div className="af-meta-type">og:title</div>
            <div className="af-meta-text">{data.ogTitle}</div>
            <CopyButton text={`<meta property="og:title" content="${data.ogTitle}" />\n<meta property="og:description" content="${data.ogDescription}" />`} />
          </div>
        </div>
      )}
    </div>
  )
}

function InternalLinksResult({ data }) {
  if (!data) return null
  const orphanColor = data.orphanRisk === 'Low' ? 'good' : data.orphanRisk === 'Medium' ? 'warn' : 'bad'
  return (
    <div className="af-result">
      <div className="af-result-title">Internal Linking Strategy</div>
      <div style={{ marginBottom: '.75rem' }}>
        <span className={`af-tag ${orphanColor}`}>Orphan Risk: {data.orphanRisk}</span>
        <span className="af-tag info">Optimal Links: {data.optimalInternalLinks}</span>
      </div>
      {data.clusterStrategy && <div className="af-insight">{data.clusterStrategy}</div>}
      {data.pillarTopics?.length > 0 && (
        <div className="af-section"><h4>Pillar Topics</h4>
          <div>{data.pillarTopics.map((t, i) => <span key={i} className="af-tag info">{t}</span>)}</div>
        </div>
      )}
      {data.suggestedPages?.length > 0 && (
        <div className="af-section"><h4>Suggested Internal Links</h4>
          {data.suggestedPages.map((p, i) => (
            <div className="af-meta-item" key={i}>
              <div className="af-meta-type">{p.targetKeyword}</div>
              <div className="af-meta-text">{p.pageTitle}</div>
              <div className="af-meta-chars">Anchor: "{p.anchorText}" — {p.reason}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function AIOverviewResult({ data }) {
  if (!data) return null
  const probColor = data.probabilityScore >= 70 ? 'good' : data.probabilityScore >= 40 ? 'warn' : 'bad'
  return (
    <div className="af-result">
      <div className="af-result-title">Google AI Overview Readiness</div>
      <div style={{ marginBottom: '.75rem' }}>
        <span className={`af-tag ${data.canAppearInAIOverview ? 'good' : 'bad'}`}>
          {data.canAppearInAIOverview ? '✅ Can Appear' : '❌ Not Ready'}
        </span>
        <span className={`af-tag ${probColor}`}>Probability: {data.probabilityScore}%</span>
        <span className={`af-tag ${probColor}`}>Citation: {data.citationProbability}</span>
      </div>
      <ScoreBar label="Answer Extraction" value={data.answerExtractionReadiness} />
      <ScoreBar label="Snippet Readability" value={data.snippetReadability} />
      <ScoreBar label="Direct Answer Format" value={data.directAnswerFormatting} />
      {data.overallAssessment && <div className="af-insight" style={{ marginTop: '.75rem' }}>{data.overallAssessment}</div>}
      {data.fixes?.length > 0 && (
        <div className="af-section" style={{ marginTop: '.75rem' }}><h4>Fixes</h4>
          {data.fixes.map((f, i) => (
            <div key={i} style={{ display: 'flex', gap: '.5rem', alignItems: 'flex-start', marginBottom: '.4rem', fontSize: '.85rem' }}>
              <span className={`af-tag ${f.impact === 'High' ? 'bad' : f.impact === 'Medium' ? 'warn' : 'info'}`} style={{ flexShrink: 0 }}>{f.impact}</span>
              <span>{f.fix}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function EntitySEOResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">Entity SEO Analysis</div>
      <ScoreBar label="Entity Relevance" value={data.entityRelevanceScore} />
      <ScoreBar label="Semantic Coverage" value={data.semanticCoverageScore} />
      <div style={{ marginTop: '.5rem', marginBottom: '.75rem' }}>
        <span className={`af-tag ${data.entityAuthority === 'High' ? 'good' : data.entityAuthority === 'Medium' ? 'warn' : 'bad'}`}>Entity Authority: {data.entityAuthority}</span>
        <span className={`af-tag ${data.topicalAuthority === 'High' ? 'good' : data.topicalAuthority === 'Medium' ? 'warn' : 'bad'}`}>Topical Authority: {data.topicalAuthority}</span>
      </div>
      {data.detectedEntities && (
        <div className="af-section"><h4>Detected Entities</h4>
          {Object.entries(data.detectedEntities).map(([type, items]) => items?.length > 0 && (
            <div key={type} style={{ marginBottom: '.4rem' }}>
              <span style={{ fontSize: '.75rem', color: 'var(--muted)', textTransform: 'capitalize', marginRight: '.4rem' }}>{type}:</span>
              {items.map((item, i) => <span key={i} className="af-tag info">{item}</span>)}
            </div>
          ))}
        </div>
      )}
      {data.missingEntities?.length > 0 && (
        <div className="af-section"><h4>Missing Entities</h4>
          {data.missingEntities.map((e, i) => <span key={i} className="af-tag bad">{e}</span>)}
        </div>
      )}
      {data.recommendations?.length > 0 && (
        <div className="af-section"><h4>Recommendations</h4>
          <ul className="af-list">{data.recommendations.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      )}
    </div>
  )
}

function TechnicalExplainResult({ data }) {
  if (!data || data.length === 0) return <div className="af-result"><div style={{ color: 'var(--muted)', fontSize: '.88rem' }}>No issues found to explain.</div></div>
  const priorityClass = (p) => p === 'Critical' ? 'bad' : p === 'High' ? 'warn' : 'info'
  return (
    <div className="af-result">
      <div className="af-result-title">AI Technical SEO Explainer</div>
      {data.map((item, i) => (
        <div className="af-meta-item" key={i}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.4rem' }}>
            <span className={`af-tag ${priorityClass(item.priority)}`}>{item.priority}</span>
            <span style={{ fontSize: '.85rem', fontWeight: 700 }}>{item.originalIssue}</span>
          </div>
          <div style={{ fontSize: '.85rem', color: 'var(--text)', marginBottom: '.4rem', lineHeight: 1.5 }}>{item.aiExplanation}</div>
          {item.estimatedImpact && <div style={{ fontSize: '.78rem', color: 'var(--accent)' }}>Impact: {item.estimatedImpact}</div>}
          {item.fixCode && (
            <>
              <div className="af-code-block" style={{ marginTop: '.5rem' }}>{item.fixCode}</div>
              <CopyButton text={item.fixCode} />
            </>
          )}
        </div>
      ))}
    </div>
  )
}

function SchemaGeneratorResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">Generated {data.schemaType} Schema</div>
      <div className="af-code-block">{data.jsonLd}</div>
      <CopyButton text={`<script type="application/ld+json">\n${data.jsonLd}\n</script>`} />
      <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginTop: '.5rem' }}>Add this inside the &lt;head&gt; of your page.</div>
    </div>
  )
}

function PriorityRecsResult({ data }) {
  if (!data) return null
  const sections = [
    { key: 'quickWins', label: '⚡ Quick Wins', cls: 'quick' },
    { key: 'highImpact', label: '🔥 High Impact', cls: 'high' },
    { key: 'mediumImpact', label: '📈 Medium Impact', cls: 'medium' },
    { key: 'longTerm', label: '🚀 Long Term', cls: 'long' },
  ]
  return (
    <div className="af-result">
      <div className="af-result-title">AI Priority Recommendations</div>
      {data.topRecommendation && <div className="af-insight">{data.topRecommendation}</div>}
      {sections.map(({ key, label, cls }) => data[key]?.length > 0 && (
        <div className="af-section" key={key}>
          <h4>{label}</h4>
          {data[key].map((item, i) => (
            <div className="af-priority-row" key={i}>
              <span className={`af-priority-badge ${cls}`}>{item.effort} Effort</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.85rem', fontWeight: 600, marginBottom: '.2rem' }}>{item.action}</div>
                <div style={{ fontSize: '.75rem', color: 'var(--muted)' }}>Impact: {item.impact} · {item.timeToResult}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function BattleModeResult({ data }) {
  if (!data) return null
  const catKeys = Object.keys(data.categories || {})
  return (
    <div className="af-result">
      <div className="af-result-title">Competitor Battle Analysis</div>
      <div className="af-battle-winner">
        <div className="af-battle-winner-label">🏆 Winner</div>
        <div className="af-battle-winner-url">{data.winner}</div>
        <div style={{ fontSize: '.82rem', color: 'var(--text)' }}>{data.winnerReason}</div>
      </div>
      {catKeys.length > 0 && (
        <div className="af-section"><h4>Category Breakdown</h4>
          {catKeys.map(cat => {
            const c = data.categories[cat]
            return (
              <div key={cat} style={{ marginBottom: '.6rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '.25rem', fontSize: '.82rem' }}>
                  <span style={{ fontWeight: 600, textTransform: 'capitalize' }}>{cat.replace(/([A-Z])/g, ' $1')}</span>
                  <span className={`af-tag ${c.winner === 'tie' ? 'info' : 'good'}`} style={{ fontSize: '.7rem' }}>{c.winner === 'tie' ? 'Tie' : `Winner: Site ${c.winner === 'site1' ? '1' : '2'}`}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.5rem' }}>
                  <ScoreBar label="Site 1" value={c.site1Score} />
                  <ScoreBar label="Site 2" value={c.site2Score} />
                </div>
                {c.insight && <div style={{ fontSize: '.78rem', color: 'var(--muted)', marginTop: '.2rem' }}>{c.insight}</div>}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ReportResult({ data }) {
  if (!data) return null
  return (
    <div className="af-result">
      <div className="af-result-title">AI SEO Report</div>
      {data.executiveSummary && (
        <div className="af-section"><h4>Executive Summary</h4>
          <div className="af-insight">{data.executiveSummary}</div>
        </div>
      )}
      {data.keyFindings?.length > 0 && (
        <div className="af-section"><h4>Key Findings</h4>
          <ul className="af-list">{data.keyFindings.map((f, i) => <li key={i}>{f}</li>)}</ul>
        </div>
      )}
      {data.aiVisibilityAnalysis && (
        <div className="af-section"><h4>AI Visibility Analysis</h4>
          <div style={{ fontSize: '.85rem', color: 'var(--text)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{data.aiVisibilityAnalysis}</div>
        </div>
      )}
      {data.actionPlan?.length > 0 && (
        <div className="af-section"><h4>Action Plan</h4>
          {data.actionPlan.map((a, i) => (
            <div className="af-priority-row" key={i}>
              <span className="af-priority-badge medium">#{a.priority}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.85rem', fontWeight: 600, marginBottom: '.2rem' }}>{a.action}</div>
                <div style={{ fontSize: '.75rem', color: 'var(--muted)' }}>Effort: {a.effort} · {a.expectedImpact}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {data.conclusion && <div className="af-insight">{data.conclusion}</div>}
    </div>
  )
}

// ── Schema Generator with Type Selector ───────────────────────────────────────
function SchemaFeatureCard({ analysisId }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [schemaType, setSchemaType] = useState('FAQPage')
  const types = ['FAQPage', 'Article', 'Product', 'LocalBusiness', 'BreadcrumbList', 'WebSite', 'Organization']

  async function run() {
    setLoading(true); setError(''); setResult(null)
    try {
      const res = await aiFeaturesAPI.schemaGenerator(analysisId, schemaType)
      setResult(res.data)
    } catch (e) { setError(e.response?.data?.error || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="af-card">
      <div className="af-card-header">
        <span className="af-card-icon">📋</span>
        <div>
          <div className="af-card-title">AI Schema Generator</div>
          <div className="af-card-desc">Auto-generate JSON-LD structured data for AI search systems.</div>
        </div>
      </div>
      <div className="af-schema-tabs">
        {types.map(t => (
          <button key={t} className={`af-schema-tab${schemaType === t ? ' active' : ''}`} onClick={() => setSchemaType(t)}>{t}</button>
        ))}
      </div>
      <button className="af-run-btn" onClick={run} disabled={loading}>
        {loading && <span className="af-spinner" />}
        {loading ? 'Generating…' : `Generate ${schemaType}`}
      </button>
      {error && <div className="af-error">{error}</div>}
      {result && <SchemaGeneratorResult data={result} />}
    </div>
  )
}

// ── Battle Mode Card (needs 2 analyses) ───────────────────────────────────────
function BattleModeCard({ analyses }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [id1, setId1] = useState('')
  const [id2, setId2] = useState('')

  async function run() {
    if (!id1 || !id2) { setError('Select both analyses'); return }
    if (id1 === id2) { setError('Select two different analyses'); return }
    setLoading(true); setError(''); setResult(null)
    try {
      const res = await aiFeaturesAPI.battleMode(id1, id2)
      setResult(res.data)
    } catch (e) { setError(e.response?.data?.error || 'Failed') }
    finally { setLoading(false) }
  }

  return (
    <div className="af-card">
      <div className="af-card-header">
        <span className="af-card-icon">⚔️</span>
        <div>
          <div className="af-card-title">AI Competitor Battle Mode<span className="af-badge">New</span></div>
          <div className="af-card-desc">Compare two of your analyses head-to-head with AI-powered insights.</div>
        </div>
      </div>
      <div className="af-battle-selects">
        <div>
          <label style={{ fontSize: '.78rem', color: 'var(--muted)', display: 'block', marginBottom: '.3rem' }}>Site 1</label>
          <select value={id1} onChange={e => setId1(e.target.value)} style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.5rem', color: 'var(--text)', fontSize: '.85rem' }}>
            <option value="">Select analysis…</option>
            {analyses.map(a => <option key={a.id} value={a.id}>{a.domain || a.url} (#{a.id})</option>)}
          </select>
        </div>
        <div>
          <label style={{ fontSize: '.78rem', color: 'var(--muted)', display: 'block', marginBottom: '.3rem' }}>Site 2</label>
          <select value={id2} onChange={e => setId2(e.target.value)} style={{ width: '100%', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '8px', padding: '.5rem', color: 'var(--text)', fontSize: '.85rem' }}>
            <option value="">Select analysis…</option>
            {analyses.map(a => <option key={a.id} value={a.id}>{a.domain || a.url} (#{a.id})</option>)}
          </select>
        </div>
      </div>
      <button className="af-run-btn" onClick={run} disabled={loading || !id1 || !id2}>
        {loading && <span className="af-spinner" />}
        {loading ? 'Battling…' : '⚔️ Run Battle Analysis'}
      </button>
      {error && <div className="af-error">{error}</div>}
      {result && <BattleModeResult data={result} />}
    </div>
  )
}

// ── Simple feature card factory ────────────────────────────────────────────────
function SimpleFeatureCard({ icon, title, desc, badge, apiFn, ResultComponent, analysisId }) {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  async function run() {
    setLoading(true); setError(''); setResult(null)
    try {
      const res = await apiFn(analysisId)
      setResult(res.data)
    } catch (e) { setError(e.response?.data?.error || 'Failed to run analysis') }
    finally { setLoading(false) }
  }

  return (
    <FeatureCard icon={icon} title={title} desc={desc} badge={badge} onRun={run} loading={loading}>
      {error && <div className="af-error">{error}</div>}
      {result && <ResultComponent data={result} />}
    </FeatureCard>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AIFeaturesPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [analyses, setAnalyses] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loadingHistory, setLoadingHistory] = useState(true)

  useEffect(() => {
    analyseAPI.history(1, 50)
      .then(res => {
        setAnalyses(res.data.analyses || [])
        if (res.data.analyses?.length > 0) setSelectedId(String(res.data.analyses[0].id))
      })
      .catch(() => {})
      .finally(() => setLoadingHistory(false))
  }, [])

  const features = selectedId ? [
    { icon: '🤖', title: 'AI Visibility Scores', desc: 'Get SEO, AEO, and GEO scores — see how well ChatGPT, Gemini & Perplexity can cite this page.', badge: '2026', apiFn: aiFeaturesAPI.aiVisibility, ResultComponent: AIVisibilityResult },
    { icon: '🔍', title: 'Content Gap Finder', desc: 'Discover missing topics, keywords, entities, FAQs and schema compared to top pages.', apiFn: aiFeaturesAPI.contentGap, ResultComponent: ContentGapResult },
    { icon: '✍️', title: 'AI Rewrite Suggestions', desc: 'Get AI-powered rewrites for your title, description and headings to boost CTR and AI visibility.', apiFn: aiFeaturesAPI.rewrite, ResultComponent: RewriteResult },
    { icon: '🏷️', title: 'Meta Tag Generator', desc: 'Generate CTR-optimised titles and AI Overview-friendly descriptions with live character counts.', apiFn: aiFeaturesAPI.metaGenerator, ResultComponent: MetaGeneratorResult },
    { icon: '🔗', title: 'Internal Link Strategy', desc: 'Get contextual link suggestions, anchor text ideas and a topic cluster map.', apiFn: aiFeaturesAPI.internalLinks, ResultComponent: InternalLinksResult },
    { icon: '🌐', title: 'AI Overview Checker', desc: 'Check if your page can appear in Google AI Overview. Get citation probability and fix recommendations.', badge: 'Hot', apiFn: aiFeaturesAPI.aiOverview, ResultComponent: AIOverviewResult },
    { icon: '🧠', title: 'Entity SEO Analyzer', desc: 'Detect brands, people, places, products and concepts. See your entity authority and topical coverage.', apiFn: aiFeaturesAPI.entitySEO, ResultComponent: EntitySEOResult },
    { icon: '⚙️', title: 'Technical SEO Explainer', desc: 'Turn raw technical errors into plain-English explanations with code fixes and impact estimates.', apiFn: aiFeaturesAPI.technicalExplain, ResultComponent: TechnicalExplainResult },
    { icon: '📊', title: 'Priority Recommendations', desc: 'AI ranks your issues into Quick Wins, High Impact and Long Term — no more wading through 200 errors.', apiFn: aiFeaturesAPI.priorityRecs, ResultComponent: PriorityRecsResult },
    { icon: '📄', title: 'AI SEO Report', desc: 'Generate a full executive report with key findings, action plan and AI visibility analysis.', apiFn: aiFeaturesAPI.report, ResultComponent: ReportResult },
  ] : []

  return (
    <div className="ai-features-page">
      <div className="container">
        <div className="af-header">
          <h1>AI SEO Features <span className="af-badge">Registered Users Only</span></h1>
          <p>Advanced AI-powered tools for 2026 SEO — powered by Gemini AI. All features require a saved analysis.</p>
        </div>

        {/* Analysis Selector */}
        <div className="af-selector">
          <div className="af-selector-row">
            <div className="af-selector-field">
              <label>Select Analysis to Analyse</label>
              {loadingHistory ? (
                <div style={{ color: 'var(--muted)', fontSize: '.88rem', padding: '.5rem 0' }}>Loading your analyses…</div>
              ) : analyses.length === 0 ? (
                <div style={{ color: 'var(--muted)', fontSize: '.88rem', padding: '.5rem 0' }}>No analyses yet.</div>
              ) : (
                <select value={selectedId} onChange={e => setSelectedId(e.target.value)}>
                  {analyses.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.domain || a.url} — Score: {a.overall_score}/100 — #{a.id}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button className="af-run-btn" style={{ flexShrink: 0 }} onClick={() => navigate('/analysis')}>
              + New Analysis
            </button>
          </div>
        </div>

        {analyses.length === 0 && !loadingHistory ? (
          <div className="af-no-analysis">
            <h3>No analyses yet</h3>
            <p>Run your first SEO analysis to unlock all AI features.</p>
            <button className="af-run-btn" onClick={() => navigate('/analysis')}>Run First Analysis</button>
          </div>
        ) : selectedId ? (
          <div className="af-grid">
            {features.map(f => (
              <SimpleFeatureCard key={f.title} {...f} analysisId={selectedId} />
            ))}
            <SchemaFeatureCard analysisId={selectedId} />
            <BattleModeCard analyses={analyses} />
          </div>
        ) : null}
      </div>
    </div>
  )
}
