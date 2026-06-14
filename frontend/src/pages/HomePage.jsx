import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import './HomePage.css'

const FEATURES = [
  { icon: '🏷️', title: 'Meta Tag Analysis', desc: 'Title, description, keywords, canonical & more' },
  { icon: '📝', title: 'Content Intelligence', desc: 'Headings, word count, keyword density analysis' },
  { icon: '⚙️', title: 'Technical SEO', desc: 'HTTPS, sitemap, robots.txt, schema markup' },
  { icon: '📡', title: 'Social Optimization', desc: 'Open Graph & Twitter Card completeness' },
  { icon: '🤖', title: 'AI-Powered Insights', desc: 'Gemini AI generates actionable recommendations' },
  { icon: '⚖️', title: 'Competitor Compare', desc: 'Side-by-side SEO analysis of any two sites' },
]

const CHALLENGES = [
  {
    id: 'ai-zero-click',
    icon: '🤖',
    tag: 'Challenge 01',
    title: 'AI & Zero-Click Searches',
    color: '#00e5ff',
    gradient: 'linear-gradient(135deg, rgba(0,229,255,0.07), rgba(0,229,255,0.01))',
    border: 'rgba(0,229,255,0.20)',
    problem: "Google's AI Overviews and featured snippets now answer questions directly in the SERP — users never click through. Traditional SEO optimises for rankings, but rankings without clicks deliver zero traffic.",
    stats: [
      { val: '58.5%', label: 'of searches end without a click' },
      { val: '65%', label: 'of AI Overview queries show no organic results' },
      { val: '~35%', label: 'CTR drop for top-ranked pages with AI answers' },
    ],
    howWeHelp: [
      { icon: '🎯', text: 'Schema markup detection — structured data that wins featured snippets and helps AI attribute your content' },
      { icon: '📊', text: 'Content depth scoring — flags thin content that gets swallowed by AI summaries vs. deep content that earns citations' },
      { icon: '🔍', text: 'Entity & keyword analysis to identify query intent and optimise for conversational, voice-friendly phrasing' },
      { icon: '💡', text: 'AI-generated recommendations pinpoint exactly which structured data types to add for your content category' },
    ],
  },
  {
    id: 'algorithm-volatility',
    icon: '🌊',
    tag: 'Challenge 02',
    title: 'High Algorithm Volatility & Complexity',
    color: '#f59e0b',
    gradient: 'linear-gradient(135deg, rgba(245,158,11,0.07), rgba(245,158,11,0.01))',
    border: 'rgba(245,158,11,0.2)',
    problem: "Google runs thousands of algorithm experiments per year. Core Updates, Helpful Content Updates, and spam policy changes can wipe out months of ranking gains overnight — without any direct notification.",
    stats: [
      { val: '4,500+', label: 'algorithm changes per year (Google)' },
      { val: '12', label: 'major Core Updates between 2022–2024' },
      { val: '72hrs', label: 'average time to detect a ranking drop' },
    ],
    howWeHelp: [
      { icon: '📈', text: 'Score history dashboard tracks your SEO health over time — spikes and drops become visible patterns, not surprises' },
      { icon: '⚙️', text: 'Technical SEO scoring covers 8+ core signals Google consistently rewards: speed, HTTPS, structured data, crawlability, and more' },
      { icon: '🏷️', text: 'E-E-A-T signal checklist — author meta, schema Person/Organization markup, canonical consistency — the signals that matter post-HCU' },
      { icon: '🔗', text: "Link equity analysis highlights over-reliance on nofollow links that won't survive spam policy tightening" },
    ],
  },
  {
    id: 'saturated-content',
    icon: '📚',
    tag: 'Challenge 03',
    title: 'Saturated Content & Competition',
    color: '#10b981',
    gradient: 'linear-gradient(135deg, rgba(16,185,129,0.07), rgba(16,185,129,0.01))',
    border: 'rgba(16,185,129,0.2)',
    problem: "AI content generation has flooded every niche with millions of near-identical articles. It is harder than ever to differentiate — and Google's Helpful Content system actively penalises generic, written-for-search-engines content.",
    stats: [
      { val: '4.4M', label: 'blog posts published every day globally' },
      { val: '96%', label: 'of content gets zero organic search traffic' },
      { val: '3.5×', label: 'more content needed vs 2020 to rank top 10' },
    ],
    howWeHelp: [
      { icon: '🔑', text: 'Keyword density & bigram analysis surfaces your actual topical coverage and gaps, not just exact-match counts' },
      { icon: '📝', text: "Word count scoring benchmarks your content depth against Google's quality thresholds (300 / 600 / 1000+ words)" },
      { icon: '⚖️', text: 'Side-by-side competitor comparison reveals exactly where rivals outperform you on content quality signals' },
      { icon: '🤖', text: "Gemini AI analysis generates a unique, specific action plan — not generic tips — based on your page's actual content" },
    ],
  },
  {
    id: 'technical-constraints',
    icon: '🔧',
    tag: 'Challenge 04',
    title: 'Technical & Resource Constraints',
    color: '#a855f7',
    gradient: 'linear-gradient(135deg, rgba(168,85,247,0.07), rgba(168,85,247,0.01))',
    border: 'rgba(168,85,247,0.2)',
    problem: "Enterprise technical SEO tools cost $500–$5,000/month. Small teams lack budget for Semrush, Ahrefs, and Screaming Frog simultaneously. Meanwhile, technical issues like slow load times, missing canonical tags, and broken schema quietly destroy rankings.",
    stats: [
      { val: '$12k+', label: 'average annual cost of enterprise SEO tooling' },
      { val: '88%', label: 'of sites have crawlable technical SEO issues' },
      { val: '1s', label: 'load time delay = 7% conversion drop' },
    ],
    howWeHelp: [
      { icon: '⚡', text: 'Full technical audit in one click — HTTPS, robots.txt, sitemap, canonical, viewport, schema, load time, page size — all checked simultaneously' },
      { icon: '📦', text: 'Performance metrics (load time in ms, page size in KB) with colour-coded thresholds so you know exactly when to act' },
      { icon: '🗺️', text: 'Sitemap and robots.txt detection with content analysis — flags if your sitemap is missing from robots.txt' },
      { icon: '🆓', text: 'Professional-grade analysis free — no $500/month subscription needed to get actionable technical insights' },
    ],
  },
  {
    id: 'data-attribution',
    icon: '📊',
    tag: 'Challenge 05',
    title: 'Data & Attribution Limitations',
    color: '#ec4899',
    gradient: 'linear-gradient(135deg, rgba(236,72,153,0.07), rgba(236,72,153,0.01))',
    border: 'rgba(236,72,153,0.2)',
    problem: '"Not provided" keyword data, dark social traffic, GA4 sampling issues, and the inability to track AI-driven discovery make it nearly impossible to accurately attribute what SEO work is actually driving results.',
    stats: [
      { val: '~75%', label: 'of organic keyword data hidden as "(not provided)"' },
      { val: '43%', label: 'of marketers say attribution is their top analytics challenge' },
      { val: '0', label: 'direct data on whether AI cited your site' },
    ],
    howWeHelp: [
      { icon: '📉', text: 'Score trending over time — even without keyword data, your aggregate SEO score tells you if technical health is improving or degrading' },
      { icon: '🏷️', text: 'On-page signals audit gives full visibility into what Googlebot actually reads — independent of broken analytics' },
      { icon: '🔗', text: 'Link and anchor text analysis surfaces what your site signals to crawlers without relying on GA data' },
      { icon: '📋', text: 'Analysis history lets you correlate score changes with traffic shifts — build your own attribution picture over time' },
    ],
  },
  {
    id: 'user-behavior',
    icon: '👤',
    tag: 'Challenge 06',
    title: 'Shifting User Behavior',
    color: '#f97316',
    gradient: 'linear-gradient(135deg, rgba(249,115,22,0.07), rgba(249,115,22,0.01))',
    border: 'rgba(249,115,22,0.2)',
    problem: "Search is fragmenting across TikTok, Reddit, YouTube, ChatGPT, and Perplexity. Gen Z discovers products on social before Google. Voice search and conversational AI are reshaping query syntax. SEO built only for Google misses half the discovery ecosystem.",
    stats: [
      { val: '40%', label: 'of Gen Z use TikTok or Instagram for search' },
      { val: '27%', label: 'of global internet users use voice search weekly' },
      { val: '3×', label: 'growth in "Reddit + [topic]" Google searches since 2023' },
    ],
    howWeHelp: [
      { icon: '📡', text: 'Social metadata completeness scoring — Open Graph and Twitter Card checks ensure your content renders correctly when shared on any platform' },
      { icon: '🗣️', text: 'Content structure analysis favours natural-language phrasing that works for voice search and conversational AI query matching' },
      { icon: '🌐', text: 'Language attribute and hreflang detection for global content discoverability across different user segments' },
      { icon: '🔖', text: 'Schema markup recommendations include FAQ, HowTo, and Speakable types — structured formats that voice assistants and AI systems surface preferentially' },
    ],
  },
]

export default function HomePage() {
  const [url, setUrl] = useState('')
  const [openChallenge, setOpenChallenge] = useState(null)
  const navigate = useNavigate()

  const handleAnalyse = (e) => {
    e.preventDefault()
    if (!url.trim()) return
    navigate(`/analysis?url=${encodeURIComponent(url.trim())}`)
  }

  return (
    <div className="home-page">

      {/* ── HERO ── */}
      <section className="hero">
        <div className="container">
          <div className="hero-eyebrow">⚡ Next-Generation SEO Intelligence</div>
          <h1 className="hero-title">
            Analyse. Optimise.<br />
            <em>Rank higher.</em>
          </h1>
          <p className="hero-subtitle">
            Full-stack SEO audits powered by AI. Get instant insights on meta tags,
            content, technical SEO, and more — with actionable recommendations.
          </p>

          <form className="search-form" onSubmit={handleAnalyse}>
            <div className="search-box">
              <span className="search-prefix">🔗</span>
              <input
                type="url"
                value={url}
                onChange={e => setUrl(e.target.value)}
                placeholder="https://yourwebsite.com"
                className="search-input"
                autoFocus
              />
              <button type="submit" className="search-btn" disabled={!url.trim()}>
                Analyse →
              </button>
            </div>
            <p className="search-hint">Free · No login required · Instant results</p>
          </form>

          <div className="stat-row">
            <div className="stat-item"><span className="stat-num">50+</span><span className="stat-label">SEO Checks</span></div>
            <div className="stat-div" />
            <div className="stat-item"><span className="stat-num">AI</span><span className="stat-label">Powered</span></div>
            <div className="stat-div" />
            <div className="stat-item"><span className="stat-num">6</span><span className="stat-label">Challenges Solved</span></div>
            <div className="stat-div" />
            <div className="stat-item"><span className="stat-num">100%</span><span className="stat-label">Free to Try</span></div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ── */}
      <section className="features-section">
        <div className="container">
          <div className="section-header">
            <h2>Everything you need to rank</h2>
            <p>Comprehensive SEO analysis across every dimension that matters</p>
          </div>
          <div className="features-grid">
            {FEATURES.map((f, i) => (
              <div className="feature-card" key={i} style={{ animationDelay: `${i * 0.08}s` }}>
                <div className="feature-icon">{f.icon}</div>
                <h3 className="feature-title">{f.title}</h3>
                <p className="feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SEO CHALLENGES ── */}
      <section className="challenges-section">
        <div className="container">
          <div className="section-header">
            <div className="challenges-eyebrow">Why Traditional SEO Falls Short</div>
            <h2>The 6 Big Problems We Solve</h2>
            <p>
              Modern SEO is broken in six critical ways. Every tool, audit, and feature in SEO Impro
              is built to directly address these industry-wide limitations.
            </p>
          </div>

          <div className="challenges-grid">
            {CHALLENGES.map((c) => {
              const isOpen = openChallenge === c.id
              return (
                <div
                  key={c.id}
                  className={`challenge-card ${isOpen ? 'open' : ''}`}
                  style={{
                    background: isOpen ? c.gradient : 'var(--surface)',
                    borderColor: isOpen ? c.color : 'var(--border2)',
                    boxShadow: isOpen ? `0 0 32px ${c.border}` : 'none',
                  }}
                >
                  <button
                    className="challenge-header"
                    onClick={() => setOpenChallenge(isOpen ? null : c.id)}
                  >
                    <div className="challenge-left">
                      <div className="challenge-icon-wrap" style={{ background: `${c.color}18`, border: `1px solid ${c.color}33` }}>
                        <span className="challenge-icon">{c.icon}</span>
                      </div>
                      <div>
                        <div className="challenge-tag" style={{ color: c.color }}>{c.tag}</div>
                        <div className="challenge-title">{c.title}</div>
                      </div>
                    </div>
                    <div className="challenge-right">
                      <span className={`challenge-chevron ${isOpen ? 'up' : ''}`} style={{ color: c.color }}>›</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="challenge-body">
                      <div className="challenge-divider" style={{ background: `linear-gradient(to right, ${c.color}40, transparent)` }} />

                      <div className="challenge-problem">
                        <div className="challenge-section-label">⚠️ The Problem</div>
                        <p>{c.problem}</p>
                      </div>

                      <div className="challenge-stats">
                        {c.stats.map((s, i) => (
                          <div className="challenge-stat" key={i}>
                            <div className="challenge-stat-val" style={{ color: c.color }}>{s.val}</div>
                            <div className="challenge-stat-label">{s.label}</div>
                          </div>
                        ))}
                      </div>

                      <div className="challenge-solution">
                        <div className="challenge-section-label" style={{ color: c.color }}>✦ How SEO Impro Addresses This</div>
                        <div className="challenge-helps">
                          {c.howWeHelp.map((h, i) => (
                            <div className="challenge-help-item" key={i}>
                              <span className="help-icon-bubble" style={{ background: `${c.color}18` }}>{h.icon}</span>
                              <span className="help-text">{h.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="challenge-actions">
                        <Link to="/analysis" className="btn btn-primary btn-sm">Audit your site →</Link>
                        <Link to="/register" className="btn btn-ghost btn-sm">Track over time</Link>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-card">
            <div className="cta-glow" />
            <h2>Track your SEO progress over time</h2>
            <p>Create a free account to save your analyses, view history, compare competitors, and track improvements.</p>
            <div className="cta-buttons">
              <a href="/register" className="btn btn-primary">Create Free Account</a>
              <a href="/analysis" className="btn btn-ghost">Try Without Account</a>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
