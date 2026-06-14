const express = require('express');
const rateLimit = require('express-rate-limit');
const { analyzeUrl } = require('../services/seoService');
const { generateSEOInsights, generateKeywordSuggestions, generateSiteDescription } = require('../services/aiService');
const { captureScreenshot } = require('../services/screenshotService');
const { query, queryOne, insert } = require('../models/db');
const { authenticate, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// Analysis-specific rate limiter
const analysisLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.ANALYSIS_RATE_LIMIT_MAX) || 10,
  message: { error: 'Too many analyses. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/analyse
router.post('/', analysisLimiter, optionalAuth, async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'URL is required' });
  }

  let normalizedUrl = url.trim();
  if (!/^https?:\/\//i.test(normalizedUrl)) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  try {
    new URL(normalizedUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  try {
    // Run SEO analysis
    console.log(`[Analysis] Starting: ${normalizedUrl}`);
    const data = await analyzeUrl(normalizedUrl);

    // Capture screenshot + AI site description in parallel (non-blocking for the rest)
    console.log(`[Analysis] Capturing screenshot and site description for: ${normalizedUrl}`);
    const [screenshotPath, siteDescription] = await Promise.all([
      captureScreenshot(normalizedUrl),
      generateSiteDescription(
        normalizedUrl,
        data.title,
        data.description,
        data.headings?.h1,
        data.keywordData
      ),
    ]);

    data.screenshotUrl = screenshotPath;   // e.g. /screenshots/abc123.jpg or null
    data.siteDescription = siteDescription; // AI-generated paragraph or null

    // Set a placeholder for immediate response
    data.aiSummary = '⏳ AI analysis is generating in the background. Refresh in a few seconds to see insights.';

    // Save to DB if user is logged in
    let analysisId = null;
    const userId = req.user?.id || req.user?.userId || req.userId;

    console.log(`[DEBUG] Analysis request. req.user=${JSON.stringify(req.user)}, req.userId=${req.userId}, Final userId=${userId}`);

    if (!userId) {
      console.log(`[DEBUG] No userId found. Skipping DB save.`);
    }

    if (userId) {
      console.log(`[DEBUG] Attempting DB insert for user: ${userId}`);
      try {
        const result = await insert(
          `INSERT INTO analyses (
            user_id, url, domain, overall_score, meta_score, content_score,
            technical_score, social_score, title, description, word_count,
            h1_count, images_total, images_no_alt, internal_links, external_links,
            has_schema, has_canonical, has_og_tags, has_twitter_card, has_viewport,
            has_robots_txt, has_sitemap, is_https, page_size_kb, load_time_ms,
            issues, keywords, recommendations, backlinks_data, ai_summary, raw_data
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            userId, data.url, data.domain,
            data.overallScore, data.metaScore, data.contentScore,
            data.technicalScore, data.socialScore,
            data.title?.slice(0, 500) || '', data.description?.slice(0, 1000) || '',
            data.totalWords || 0,
            data.headings?.h1?.length || 0,
            data.images?.total || 0,
            data.images?.noAlt || 0,
            data.links?.internal || 0,
            data.links?.external || 0,
            data.schema?.exists ? 1 : 0,
            data.canonical ? 1 : 0,
            data.og?.title ? 1 : 0,
            data.twitter?.card ? 1 : 0,
            data.viewport ? 1 : 0,
            data.robots?.exists ? 1 : 0,
            data.sitemap?.exists ? 1 : 0,
            data.isHttps ? 1 : 0,
            data.pageSizeKb || 0,
            data.loadTime || 0,
            JSON.stringify(data.issues || []),
            JSON.stringify(data.keywordData || []),
            JSON.stringify(data.recommendations || []),
            JSON.stringify(data.backlinkProfile || {}),
            data.aiSummary || '',
            JSON.stringify({ headings: data.headings || {}, og: data.og || {}, twitter: data.twitter || {} }),
          ]
        );
        console.log(`[DEBUG] Insert SQL params:`, [userId, data.url, data.domain, data.overallScore]);
        console.log(`[DEBUG] Insert result:`, result);
        analysisId = result.insertId;
        console.log(`[Analysis] Saved to DB with ID: ${analysisId}`);

        // ── BACKGROUND AI UPDATE ──
        // We don't 'await' this. It runs after the response is sent to the user.
        generateSEOInsights(data)
          .then(async (summary) => {
            await query('UPDATE analyses SET ai_summary = ? WHERE id = ?', [summary, analysisId]);
            console.log(`[AI] Background summary updated for analysis #${analysisId}`);
          })
          .catch(err => console.error('[AI] Background update failed:', err.message));

      } catch (dbErr) {
        console.error('DB save error:', dbErr.message);
      }
    }

    res.json({ ...data, id: analysisId });
  } catch (err) {
    console.error('[Analysis] Error:', err.message);
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      return res.status(400).json({ error: 'Could not connect to the URL. Please check the URL and try again.' });
    }
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return res.status(408).json({ error: 'The request timed out. The site may be slow or unavailable.' });
    }
    res.status(500).json({ error: err.message || 'Analysis failed. Please try again.' });
  }
});

// POST /api/analyse/compare — Compare two URLs side by side
router.post('/compare', analysisLimiter, async (req, res) => {
  const { url1, url2 } = req.body;
  if (!url1 || !url2) return res.status(400).json({ error: 'Both url1 and url2 are required' });

  const normalize = (u) => {
    let n = u.trim();
    if (!/^https?:\/\//i.test(n)) n = 'https://' + n;
    new URL(n); // throws if invalid
    return n;
  };

  let normalUrl1, normalUrl2;
  try { normalUrl1 = normalize(url1); normalUrl2 = normalize(url2); }
  catch { return res.status(400).json({ error: 'Invalid URL format' }); }

  try {
    const [data1, data2] = await Promise.all([
      analyzeUrl(normalUrl1),
      analyzeUrl(normalUrl2),
    ]);
    res.json({ site1: data1, site2: data2 });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Comparison failed' });
  }
});

// POST /api/analyse/bulk — Analyse up to 20 URLs in one request
// POST /api/analyse/search-urls — Use Gemini to find URLs for a search query
router.post('/search-urls', async (req, res) => {
  const { query: searchQuery } = req.body;
  if (!searchQuery || typeof searchQuery !== 'string' || !searchQuery.trim()) {
    return res.status(400).json({ error: 'query is required' });
  }

  const { GoogleGenerativeAI } = require('@google/generative-ai');
  const apiKey = (process.env.GEMINI_API_KEY || '').replace(/^[\"']|[\"']$/g, '').trim();
  if (!apiKey) {
    return res.status(503).json({ error: 'AI search unavailable: GEMINI_API_KEY not configured.' });
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-flash-lite-latest' });

    const prompt = `You are a web search assistant. For the search query: "${searchQuery.trim()}"

List the top 10 real, publicly accessible website URLs that would appear in search results for this query.
Return ONLY a valid JSON array of URL strings, nothing else — no explanation, no markdown, no code fences.
Example format: ["https://example.com","https://another.com"]

Rules:
- Only real, working URLs (must start with https:// or http://)
- Prefer official/authoritative sites relevant to the query
- No duplicate domains
- No social media profiles, no PDFs`;

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Parse JSON array from response
    let urls = [];
    const match = text.match(/\[[\s\S]*?\]/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]);
        urls = parsed.filter(u => typeof u === 'string' && /^https?:\/\/.+\..+/.test(u.trim()));
      } catch {}
    }

    if (!urls.length) {
      return res.status(200).json({ urls: [], notice: 'No URLs found for this query. Try rephrasing.' });
    }

    res.json({ urls });
  } catch (err) {
    console.error('[search-urls] Gemini error:', err.message);
    res.status(500).json({ error: 'Search failed: ' + err.message });
  }
});

router.post('/bulk', analysisLimiter, async (req, res) => {
  const { urls } = req.body;
  if (!Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: 'urls array is required' });
  }

  const MAX_BULK = 50;
  if (urls.length > MAX_BULK) {
    return res.status(400).json({ error: `A maximum of ${MAX_BULK} URLs can be analysed at once` });
  }

  const normalize = (u) => {
    let n = String(u || '').trim();
    if (!n) throw new Error('Empty URL');
    if (!/^https?:\/\//i.test(n)) n = 'https://' + n;
    new URL(n);
    return n;
  };

  const results = [];
  for (const rawUrl of urls) {
    try {
      const normalizedUrl = normalize(rawUrl);
      const data = await analyzeUrl(normalizedUrl);
      // Attempt to save to DB if user authenticated, but avoid duplicates by domain
      const userId = req.user?.id || req.user?.userId || req.userId;
      let savedId = null;
      if (userId) {
        try {
          const existing = await queryOne('SELECT id FROM analyses WHERE user_id = ? AND domain = ? LIMIT 1', [userId, data.domain]);
          if (!existing) {
            const insertRes = await insert(
              `INSERT INTO analyses (
                user_id, url, domain, overall_score, meta_score, content_score,
                technical_score, social_score, title, description, word_count,
                h1_count, images_total, images_no_alt, internal_links, external_links,
                has_schema, has_canonical, has_og_tags, has_twitter_card, has_viewport,
                has_robots_txt, has_sitemap, is_https, page_size_kb, load_time_ms,
                issues, keywords, recommendations, backlinks_data, ai_summary, raw_data
              ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
              [
                userId, data.url, data.domain,
                data.overallScore, data.metaScore, data.contentScore,
                data.technicalScore, data.socialScore,
                data.title?.slice(0, 500) || '', data.description?.slice(0, 1000) || '',
                data.totalWords || 0,
                data.headings?.h1?.length || 0,
                data.images?.total || 0,
                data.images?.noAlt || 0,
                data.links?.internal || 0,
                data.links?.external || 0,
                data.schema?.exists ? 1 : 0,
                data.canonical ? 1 : 0,
                data.og?.title ? 1 : 0,
                data.twitter?.card ? 1 : 0,
                data.viewport ? 1 : 0,
                data.robots?.exists ? 1 : 0,
                data.sitemap?.exists ? 1 : 0,
                data.isHttps ? 1 : 0,
                data.pageSizeKb || 0,
                data.loadTime || 0,
                JSON.stringify(data.issues || []),
                JSON.stringify(data.keywordData || []),
                JSON.stringify(data.recommendations || []),
                JSON.stringify(data.backlinkProfile || {}),
                '⏳ AI analysis is generating in the background.',
                JSON.stringify({ headings: data.headings || {}, og: data.og || {}, twitter: data.twitter || {} }),
              ]
            );
            savedId = insertRes.insertId;

            // Background AI insights (non-blocking)
            generateSEOInsights(data)
              .then(async (summary) => {
                try {
                  await query('UPDATE analyses SET ai_summary = ? WHERE id = ?', [summary, savedId]);
                } catch (e) { console.error('[AI] Background update failed for bulk insert:', e.message); }
              })
              .catch(err => console.error('[AI] Background insights failed:', err.message));
          }
        } catch (dbErr) {
          console.error('[Bulk DB Save] Error:', dbErr.message);
        }
      }

      results.push({ success: true, url: normalizedUrl, data, savedId });
    } catch (err) {
      results.push({ success: false, url: rawUrl, error: err.message || 'Analysis failed' });
    }
  }

  res.json({ results });
});

// GET /api/analyse/history — User's analysis history
router.get('/history', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    if (!userId) return res.status(401).json({ error: 'User ID not found in session' });

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    const offset = (page - 1) * limit;

    // Return one (latest) analysis per domain for the user's history to avoid duplicates
    const latestPerDomainSubquery = `(
      SELECT domain, MAX(created_at) as last_created FROM analyses WHERE user_id = ? GROUP BY domain
    ) as latest`;

    const analyses = await query(
      `SELECT a.id, a.url, a.domain, a.overall_score, a.meta_score, a.content_score,
              a.technical_score, a.social_score, a.title, a.is_https, a.load_time_ms,
              a.page_size_kb, a.created_at
       FROM analyses a
       JOIN ${latestPerDomainSubquery} ON a.domain = latest.domain AND a.created_at = latest.last_created
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC LIMIT ? OFFSET ?`,
      [userId, userId, limit, offset]
    );

    const [{ total }] = await query(
      'SELECT COUNT(DISTINCT domain) as total FROM analyses WHERE user_id = ?',
      [userId]
    );

    res.json({ analyses, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('[History API Error]:', err.message);
    res.status(500).json({ error: `Could not fetch history: ${err.message}` });
  }
});

// GET /api/analyse/stats/overview — Dashboard stats
router.get('/stats/overview', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    if (!userId) return res.status(401).json({ error: 'User ID not found' });

    // Compute stats based on latest analysis per domain to avoid duplicates
    const totalRow = await queryOne('SELECT COUNT(DISTINCT domain) as total FROM analyses WHERE user_id = ?', [userId]);

    // Average overall score across latest per-domain analyses
    const avgRow = await query(
      `SELECT AVG(a.overall_score) as avg_score FROM analyses a
       JOIN (
         SELECT domain, MAX(created_at) as last_created FROM analyses WHERE user_id = ? GROUP BY domain
       ) l ON a.domain = l.domain AND a.created_at = l.last_created
       WHERE a.user_id = ?`,
      [userId, userId]
    );

    const recent = await query(
      `SELECT a.id, a.url, a.domain, a.overall_score, a.created_at FROM analyses a
       JOIN (
         SELECT domain, MAX(created_at) as last_created FROM analyses WHERE user_id = ? GROUP BY domain
       ) l ON a.domain = l.domain AND a.created_at = l.last_created
       WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 5`,
      [userId, userId]
    );

    const bestRow = await queryOne(
      `SELECT a.url, a.overall_score FROM analyses a
       JOIN (
         SELECT domain, MAX(created_at) as last_created FROM analyses WHERE user_id = ? GROUP BY domain
       ) l ON a.domain = l.domain AND a.created_at = l.last_created
       WHERE a.user_id = ? ORDER BY a.overall_score DESC LIMIT 1`,
      [userId, userId]
    );

    res.json({
      totalAnalyses: totalRow.total,
      avgScore: Math.round((avgRow[0]?.avg_score) || 0),
      recentAnalyses: recent,
      bestAnalysis: bestRow,
    });
  } catch (err) {
    console.error('[Stats API Error]:', err.message);
    res.status(500).json({ error: 'Could not fetch stats' });
  }
});

// GET /api/analyse/stats/trend — Dashboard trend data
router.get('/stats/trend', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    const analyses = await query(
      'SELECT overall_score, created_at FROM analyses WHERE user_id = ? ORDER BY created_at ASC',
      [userId]
    );
    res.json(analyses);
  } catch (err) {
    console.error('[Trend API Error]:', err.message);
    res.status(500).json({ error: 'Could not fetch trend data' });
  }
});

// GET /api/analyse/:id — Get single analysis
router.get('/:id', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    const analysis = await queryOne(
      'SELECT * FROM analyses WHERE id = ? AND user_id = ?',
      [req.params.id, userId]
    );
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    // Parse JSON fields
    if (analysis.issues) analysis.issues = JSON.parse(analysis.issues);
    if (analysis.keywords) analysis.keywordData = JSON.parse(analysis.keywords);
    if (analysis.recommendations) analysis.recommendations = JSON.parse(analysis.recommendations);
    if (analysis.backlinks_data) analysis.backlinkProfile = JSON.parse(analysis.backlinks_data);
    if (analysis.raw_data) {
      const raw = JSON.parse(analysis.raw_data);
      analysis.headings = raw.headings;
      analysis.og = raw.og;
      analysis.twitter = raw.twitter;
    }

    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch analysis' });
  }
});

// DELETE /api/analyse/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    await query('DELETE FROM analyses WHERE id = ? AND user_id = ?', [req.params.id, userId]);
    res.json({ message: 'Analysis deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete analysis' });
  }
});

// POST /api/analyse/:id/ai-keywords — Generate keyword suggestions
router.post('/:id/ai-keywords', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    const analysis = await queryOne(
      'SELECT * FROM analyses WHERE id = ? AND user_id = ?',
      [req.params.id, userId]
    );
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });
    if (analysis.keywords) analysis.keywordData = JSON.parse(analysis.keywords);

    const suggestions = await generateKeywordSuggestions(analysis);
    res.json({ suggestions });
  } catch (err) {
    res.status(500).json({ error: 'Could not generate suggestions' });
  }
});

// ── GET /api/analyse/stats/forecast ─────────────────────────────────────────
// Returns: historical scores per domain, linear regression forecast (30/60/90 days),
//          anomaly flags, trend direction, and per-category sub-scores trend.
//          Forecasts are calculated PER DOMAIN to avoid mixing different websites.
router.get('/stats/forecast', authenticate, async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId || req.userId;
    if (!userId) return res.status(401).json({ error: 'User ID not found' });

    // Fetch ALL analyses for this user ordered by date asc
    const rows = await query(
      `SELECT overall_score, meta_score, content_score, technical_score,
              social_score, domain, created_at
       FROM analyses
       WHERE user_id = ?
       ORDER BY created_at ASC`,
      [userId]
    );

    if (rows.length < 2) {
      return res.json({
        history: [],
        forecastsByDomain: {},
        anomalies: [],
        trend: 'insufficient_data',
        trendSlope: 0,
      });
    }

    // ── Group analyses by domain ──
    const rowsByDomain = {};
    rows.forEach(r => {
      if (!rowsByDomain[r.domain]) {
        rowsByDomain[r.domain] = [];
      }
      rowsByDomain[r.domain].push(r);
    });

    // ── Calculate forecast per domain ──
    const forecastsByDomain = {};
    const allAnomalies = [];

    Object.entries(rowsByDomain).forEach(([domain, domainRows]) => {
      if (domainRows.length < 2) {
        // Not enough data for this domain
        forecastsByDomain[domain] = {
          history: [],
          forecast: [],
          trend: 'insufficient_data',
          trendSlope: 0,
          forecastAt30: null,
          forecastAt60: null,
          forecastAt90: null,
          anomalies: [],
          totalDataPoints: domainRows.length,
        };
        return;
      }

      // ── Convert dates to numeric x-axis (days since first analysis for this domain) ──
      const t0 = new Date(domainRows[0].created_at).getTime();
      const points = domainRows.map(r => ({
        x: (new Date(r.created_at).getTime() - t0) / (1000 * 60 * 60 * 24), // days
        y: r.overall_score,
        domain: r.domain,
        created_at: r.created_at,
        meta_score: r.meta_score,
        content_score: r.content_score,
        technical_score: r.technical_score,
        social_score: r.social_score,
      }));

      // ── Simple Linear Regression: y = slope * x + intercept ──
      const n = points.length;
      const sumX  = points.reduce((s, p) => s + p.x, 0);
      const sumY  = points.reduce((s, p) => s + p.y, 0);
      const sumXY = points.reduce((s, p) => s + p.x * p.y, 0);
      const sumX2 = points.reduce((s, p) => s + p.x * p.x, 0);

      const slope     = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      const intercept = (sumY - slope * sumX) / n;

      const predict = (dayOffset) =>
        Math.min(100, Math.max(0, Math.round(slope * dayOffset + intercept)));

      // Last known day index
      const lastDay = points[points.length - 1].x;

      // Generate forecast points: next 90 days, one point every 10 days
      const forecast = [];
      for (let d = 10; d <= 90; d += 10) {
        const futureDay = lastDay + d;
        const forecastDate = new Date(t0 + futureDay * 24 * 60 * 60 * 1000);
        forecast.push({
          x: futureDay,
          forecastScore: predict(futureDay),
          created_at: forecastDate.toISOString(),
          isForecast: true,
        });
      }

      // ── Anomaly Detection (per domain) ──
      // Flag any score that deviates more than 1.5 * standard deviation from rolling mean
      const scores = points.map(p => p.y);
      const mean = sumY / n;
      const variance = scores.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / n;
      const stdDev = Math.sqrt(variance);
      const threshold = Math.max(8, stdDev * 1.5); // min 8 point drop to flag

      const domainAnomalies = points
        .map((p, i) => {
          if (i === 0) return null;
          const prev = points[i - 1].y;
          const drop = prev - p.y;
          if (drop >= threshold) {
            return {
              created_at: p.created_at,
              domain: p.domain,
              score: p.y,
              prevScore: prev,
              drop: Math.round(drop),
              severity: drop >= threshold * 2 ? 'critical' : 'warning',
            };
          }
          return null;
        })
        .filter(Boolean);

      allAnomalies.push(...domainAnomalies);

      // ── Trend direction ──
      const trend = slope > 0.1 ? 'improving'
                  : slope < -0.1 ? 'declining'
                  : 'stable';

      // ── Per-category rolling averages (last 5 analyses for this domain) ──
      const last5 = domainRows.slice(-5);
      const categoryTrends = {
        meta:      { recent: Math.round(last5.reduce((s,r) => s + r.meta_score, 0) / last5.length),      all: Math.round(domainRows.reduce((s,r) => s + r.meta_score, 0) / n) },
        content:   { recent: Math.round(last5.reduce((s,r) => s + r.content_score, 0) / last5.length),   all: Math.round(domainRows.reduce((s,r) => s + r.content_score, 0) / n) },
        technical: { recent: Math.round(last5.reduce((s,r) => s + r.technical_score, 0) / last5.length), all: Math.round(domainRows.reduce((s,r) => s + r.technical_score, 0) / n) },
        social:    { recent: Math.round(last5.reduce((s,r) => s + r.social_score, 0) / last5.length),    all: Math.round(domainRows.reduce((s,r) => s + r.social_score, 0) / n) },
      };

      forecastsByDomain[domain] = {
        history: points,
        forecast,
        trend,
        trendSlope: Math.round(slope * 100) / 100,
        forecastAt30: predict(lastDay + 30),
        forecastAt60: predict(lastDay + 60),
        forecastAt90: predict(lastDay + 90),
        categoryTrends,
        totalDataPoints: n,
        anomalies: domainAnomalies,
      };
    });

    res.json({
      forecastsByDomain,
      anomalies: allAnomalies,
      totalDomains: Object.keys(forecastsByDomain).length,
    });

  } catch (err) {
    console.error('[Forecast API Error]:', err.message);
    res.status(500).json({ error: 'Could not generate forecast: ' + err.message });
  }
});

module.exports = router;
