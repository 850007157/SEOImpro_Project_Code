const express = require('express');
const { authenticate } = require('../middleware/auth');
const { queryOne, query } = require('../models/db');
const {
  generateAIVisibilityScores,
  generateContentGapAnalysis,
  generateRewriteSuggestions,
  generateMetaTags,
  generateInternalLinkingSuggestions,
  checkAIOverviewVisibility,
  analyzeEntitySEO,
  generateTechnicalSEOExplainer,
  generateSchema,
  generatePriorityRecommendations,
  generateCompetitorBattleAnalysis,
  generateFullReport,
} = require('../services/aiFeaturesService');
 
const router = express.Router();

// All routes in this file require authentication
router.use(authenticate);

// Helper to get analysis by ID and verify ownership
async function getAnalysis(id, userId) {
  const analysis = await queryOne(
    'SELECT * FROM analyses WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  if (!analysis) return null;
  if (analysis.issues && typeof analysis.issues === 'string') analysis.issues = JSON.parse(analysis.issues);
  if (analysis.keywords && typeof analysis.keywords === 'string') analysis.keywordData = JSON.parse(analysis.keywords);
  if (analysis.recommendations && typeof analysis.recommendations === 'string') analysis.recommendations = JSON.parse(analysis.recommendations);
  if (analysis.backlinks_data && typeof analysis.backlinks_data === 'string') analysis.backlinkProfile = JSON.parse(analysis.backlinks_data);
  if (analysis.raw_data && typeof analysis.raw_data === 'string') {
    const raw = JSON.parse(analysis.raw_data);
    analysis.headings = raw.headings;
    analysis.og = raw.og;
    analysis.twitter = raw.twitter;
    analysis.schema = raw.schema;
  }
  return analysis;
}

// ── 1. AI SEO Score + GEO + AEO ──────────────────────────────────────────────
// POST /api/ai-features/ai-visibility/:id
router.post('/ai-visibility/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateAIVisibilityScores(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable. Ensure GEMINI_API_KEY is set.' });
    res.json(result);
  } catch (err) {
    console.error('[AI Visibility]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── 2. AI Content Gap Finder ─────────────────────────────────────────────────
// POST /api/ai-features/content-gap/:id
router.post('/content-gap/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    // Optionally accept competitor analysis ID
    let competitorData = null;
    if (req.body.competitorId) {
      competitorData = await getAnalysis(req.body.competitorId, userId);
    }

    const result = await generateContentGapAnalysis(analysis, competitorData);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 3. AI Rewrite Suggestions ─────────────────────────────────────────────────
// POST /api/ai-features/rewrite/:id
router.post('/rewrite/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateRewriteSuggestions(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 4. AI Meta Title + Description Generator ──────────────────────────────────
// POST /api/ai-features/meta-generator/:id
router.post('/meta-generator/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateMetaTags(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 5. AI Internal Linking Suggestions ───────────────────────────────────────
// POST /api/ai-features/internal-links/:id
router.post('/internal-links/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateInternalLinkingSuggestions(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 6. AI Overview Visibility Checker ────────────────────────────────────────
// POST /api/ai-features/ai-overview/:id
router.post('/ai-overview/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await checkAIOverviewVisibility(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 7. Entity SEO Analyzer ────────────────────────────────────────────────────
// POST /api/ai-features/entity-seo/:id
router.post('/entity-seo/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await analyzeEntitySEO(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 8. AI Technical SEO Explainer ────────────────────────────────────────────
// POST /api/ai-features/technical-explain/:id
router.post('/technical-explain/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateTechnicalSEOExplainer(analysis.issues || []);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 9. AI Schema Generator ────────────────────────────────────────────────────
// POST /api/ai-features/schema-generator/:id
router.post('/schema-generator/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const { schemaType = 'FAQPage' } = req.body;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const allowedTypes = ['FAQPage', 'Article', 'Product', 'LocalBusiness', 'BreadcrumbList', 'WebSite', 'Organization'];
    if (!allowedTypes.includes(schemaType)) {
      return res.status(400).json({ error: 'Invalid schema type' });
    }

    const result = await generateSchema(analysis, schemaType);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json({ schemaType, jsonLd: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 10. AI Priority Recommendations ──────────────────────────────────────────
// POST /api/ai-features/priority-recs/:id
router.post('/priority-recs/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generatePriorityRecommendations(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 11. AI Competitor Battle Mode ─────────────────────────────────────────────
// POST /api/ai-features/battle-mode
router.post('/battle-mode', async (req, res) => {
  try {
    const userId = req.user.id;
    const { id1, id2 } = req.body;
    if (!id1 || !id2) return res.status(400).json({ error: 'Both id1 and id2 are required' });

    const [site1, site2] = await Promise.all([
      getAnalysis(id1, userId),
      getAnalysis(id2, userId),
    ]);
    if (!site1 || !site2) return res.status(404).json({ error: 'One or both analyses not found' });

    const result = await generateCompetitorBattleAnalysis(site1, site2);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 12. AI SEO Report Generator ───────────────────────────────────────────────
// POST /api/ai-features/report/:id
router.post('/report/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const analysis = await getAnalysis(req.params.id, userId);
    if (!analysis) return res.status(404).json({ error: 'Analysis not found' });

    const result = await generateFullReport(analysis);
    if (!result) return res.status(503).json({ error: 'AI service unavailable.' });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
