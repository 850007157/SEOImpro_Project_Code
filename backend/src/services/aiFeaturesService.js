const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI;
function getClient() {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.replace(/^[\"']|[\"']$/g, '').trim() : '';
    console.log('[AI Features] Key found:', !!apiKey);
    if (apiKey) genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

async function callGemini(prompt) {
  const client = getClient();
  if (!client) return null;
  const model = client.getGenerativeModel({ model: 'gemini-flash-lite-latest' });
  try {
    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch (err) {
    console.error('[AI Features] Gemini error:', err.message);
    return null;
  }
}

// ── 1. AI SEO Score + GEO + AEO ──────────────────────────────────────────────
async function generateAIVisibilityScores(analysisData) {
  const prompt = `You are an expert in AI Search Optimization. Based on this SEO analysis data, calculate three scores and return ONLY valid JSON.

URL: ${analysisData.url}
Title: ${analysisData.title || 'MISSING'}
Meta Description: ${analysisData.description || 'MISSING'}
H1: ${(analysisData.headings?.h1 || []).join(', ') || 'NONE'}
Has Schema: ${analysisData.has_schema || analysisData.schema?.exists ? 'Yes' : 'No'}
Word Count: ${analysisData.word_count || analysisData.totalWords || 0}
Has FAQ Schema: ${JSON.stringify(analysisData.schema?.types || []).includes('FAQPage') ? 'Yes' : 'No'}
Has Sitemap: ${analysisData.has_sitemap || analysisData.sitemap?.exists ? 'Yes' : 'No'}
Overall SEO Score: ${analysisData.overall_score || analysisData.overallScore || 0}/100
Top Keywords: ${(analysisData.keywordData || []).slice(0, 5).map(k => k.keyword).join(', ')}

Return ONLY this JSON (no markdown, no explanation):
{
  "seoScore": <number 0-100, traditional SEO score>,
  "aeoScore": <number 0-100, Answer Engine Optimization - how well AI like ChatGPT/Perplexity can extract direct answers>,
  "geoScore": <number 0-100, Generative Engine Optimization - how well Google AI Overview/Gemini can understand and cite this page>,
  "aiVisibilityScore": <number 0-100, overall AI visibility>,
  "aiReadinessScore": <number 0-100, overall AI readiness>,
  "citationProbability": <"Low"|"Medium"|"High">,
  "aeoInsights": "<2 sentence insight about answer engine readiness>",
  "geoInsights": "<2 sentence insight about generative engine readiness>",
  "improvements": ["<action 1>", "<action 2>", "<action 3>"]
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 2. AI Content Gap Finder ─────────────────────────────────────────────────
async function generateContentGapAnalysis(analysisData, competitorData) {
  const comp = competitorData ? `
Competitor URL: ${competitorData.url}
Competitor Title: ${competitorData.title || 'N/A'}
Competitor Keywords: ${(competitorData.keywordData || []).slice(0, 10).map(k => k.keyword).join(', ')}
Competitor Word Count: ${competitorData.totalWords || 0}
Competitor Has FAQ Schema: ${JSON.stringify(competitorData.schema?.types || []).includes('FAQPage') ? 'Yes' : 'No'}
` : 'No competitor data provided - analyze based on page content alone.';

  const prompt = `You are an expert SEO content strategist. Identify content gaps for this page.

TARGET PAGE:
URL: ${analysisData.url}
Title: ${analysisData.title || 'MISSING'}
Description: ${analysisData.description || 'MISSING'}
Top Keywords: ${(analysisData.keywordData || []).slice(0, 10).map(k => k.keyword).join(', ')}
Word Count: ${analysisData.word_count || analysisData.totalWords || 0}

COMPETITOR INFO:
${comp}

Return ONLY valid JSON (no markdown):
{
  "missingTopics": ["<topic 1>", "<topic 2>", "<topic 3>", "<topic 4>", "<topic 5>"],
  "missingKeywords": ["<kw 1>", "<kw 2>", "<kw 3>", "<kw 4>", "<kw 5>"],
  "missingEntities": ["<entity 1>", "<entity 2>", "<entity 3>"],
  "missingFAQs": ["<question 1>", "<question 2>", "<question 3>"],
  "missingSchema": ["<schema type 1>", "<schema type 2>"],
  "contentDepthScore": <number 0-100>,
  "topInsight": "<1 key finding about content gaps>",
  "competitorEdge": "<what competitor does better, or null if no competitor>"
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 3. AI Rewrite Suggestions ─────────────────────────────────────────────────
async function generateRewriteSuggestions(analysisData) {
  const prompt = `You are an expert SEO copywriter. Provide AI-powered rewrite suggestions.

URL: ${analysisData.url}
Current Title: ${analysisData.title || 'MISSING'}
Current Description: ${analysisData.description || 'MISSING'}
H1 Tags: ${(analysisData.headings?.h1 || []).join(' | ') || 'NONE'}
H2 Tags: ${(analysisData.headings?.h2 || []).slice(0, 5).join(' | ') || 'NONE'}
Top Keywords: ${(analysisData.keywordData || []).slice(0, 5).map(k => k.keyword).join(', ')}
Word Count: ${analysisData.totalWords || 0}
Overall Score: ${analysisData.overallScore || 0}

Return ONLY valid JSON (no markdown):
{
  "titleRewrites": [
    {"original": "${(analysisData.title || '').replace(/"/g, "'").slice(0, 80)}", "suggestion": "<AI-optimized title>", "reason": "<why this is better>"},
    {"original": "${(analysisData.title || '').replace(/"/g, "'").slice(0, 80)}", "suggestion": "<alternative title>", "reason": "<why this is better>"}
  ],
  "descriptionRewrite": {
    "original": "${(analysisData.description || '').replace(/"/g, "'").slice(0, 100)}",
    "suggestion": "<AI Overview friendly meta description>",
    "reason": "<why this is better>"
  },
  "h1Rewrites": [
    {"original": "<current h1>", "suggestion": "<improved h1>", "reason": "<reason>"}
  ],
  "readabilityTips": ["<tip 1>", "<tip 2>", "<tip 3>"],
  "eeatImprovements": ["<EEAT improvement 1>", "<EEAT improvement 2>"]
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 4. AI Meta Generator ──────────────────────────────────────────────────────
async function generateMetaTags(analysisData) {
  const prompt = `You are an expert SEO meta tag writer. Generate optimized meta tags.

URL: ${analysisData.url}
Current Title: ${analysisData.title || 'MISSING'}
Current Description: ${analysisData.description || 'MISSING'}
Top Keywords: ${(analysisData.keywordData || []).slice(0, 8).map(k => k.keyword).join(', ')}
H1: ${(analysisData.headings?.h1 || []).join(', ') || 'NONE'}
Domain: ${analysisData.domain}

Return ONLY valid JSON (no markdown):
{
  "titles": [
    {"title": "<CTR optimized title 50-60 chars>", "type": "CTR Optimized", "charCount": <number>},
    {"title": "<emotional title>", "type": "Emotional Hook", "charCount": <number>},
    {"title": "<AI Overview friendly title>", "type": "AI Overview Ready", "charCount": <number>},
    {"title": "<keyword optimized>", "type": "Keyword Rich", "charCount": <number>}
  ],
  "descriptions": [
    {"description": "<AI Overview friendly description 150-160 chars>", "type": "AI Overview Ready", "charCount": <number>},
    {"description": "<high CTR description>", "type": "High CTR", "charCount": <number>},
    {"description": "<keyword optimized description>", "type": "Keyword Optimized", "charCount": <number>}
  ],
  "ogTitle": "<Open Graph title>",
  "ogDescription": "<Open Graph description>",
  "twitterTitle": "<Twitter Card title>",
  "twitterDescription": "<Twitter Card description>"
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 5. AI Internal Linking ────────────────────────────────────────────────────
async function generateInternalLinkingSuggestions(analysisData) {
  const prompt = `You are an expert in internal link strategy and topic clusters.

URL: ${analysisData.url}
Domain: ${analysisData.domain}
Title: ${analysisData.title || 'N/A'}
Top Keywords: ${(analysisData.keywordData || []).slice(0, 8).map(k => k.keyword).join(', ')}
Current Internal Links: ${analysisData.links?.internal || analysisData.internal_links || 0}
Current External Links: ${analysisData.links?.external || analysisData.external_links || 0}
Word Count: ${analysisData.totalWords || 0}

Return ONLY valid JSON (no markdown):
{
  "pillarTopics": ["<topic 1>", "<topic 2>", "<topic 3>"],
  "suggestedPages": [
    {"pageTitle": "<page to create/link to>", "targetKeyword": "<keyword>", "anchorText": "<anchor text to use>", "reason": "<why>"},
    {"pageTitle": "<page 2>", "targetKeyword": "<keyword>", "anchorText": "<anchor text>", "reason": "<why>"},
    {"pageTitle": "<page 3>", "targetKeyword": "<keyword>", "anchorText": "<anchor text>", "reason": "<why>"}
  ],
  "orphanRisk": <"Low"|"Medium"|"High">,
  "clusterStrategy": "<2-3 sentence topic cluster recommendation>",
  "optimalInternalLinks": <recommended number of internal links>,
  "anchorTextTips": ["<tip 1>", "<tip 2>"]
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 6. AI Overview Visibility Checker ────────────────────────────────────────
async function checkAIOverviewVisibility(analysisData) {
  const prompt = `You are a Google AI Overview expert. Analyze if this page can appear in Google AI Overview.

URL: ${analysisData.url}
Title: ${analysisData.title || 'MISSING'}
Description: ${analysisData.description || 'MISSING'}
Has FAQ Schema: ${JSON.stringify(analysisData.schema?.types || []).includes('FAQPage') ? 'Yes' : 'No'}
Has Article Schema: ${JSON.stringify(analysisData.schema?.types || []).includes('Article') ? 'Yes' : 'No'}
Word Count: ${analysisData.totalWords || analysisData.word_count || 0}
Has Schema: ${analysisData.schema?.exists || analysisData.has_schema ? 'Yes' : 'No'}
HTTPS: ${analysisData.isHttps || analysisData.is_https ? 'Yes' : 'No'}
Load Time: ${analysisData.loadTime || analysisData.load_time_ms || 0}ms
Top Keywords: ${(analysisData.keywordData || []).slice(0, 5).map(k => k.keyword).join(', ')}
Content Score: ${analysisData.contentScore || analysisData.content_score || 0}/100

Return ONLY valid JSON (no markdown):
{
  "canAppearInAIOverview": <true|false>,
  "probabilityScore": <number 0-100>,
  "citationProbability": "<Low|Medium|High>",
  "answerExtractionReadiness": <number 0-100>,
  "snippetReadability": <number 0-100>,
  "directAnswerFormatting": <number 0-100>,
  "strengths": ["<strength 1>", "<strength 2>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>", "<weakness 3>"],
  "fixes": [
    {"fix": "<specific fix>", "impact": "<High|Medium|Low>"},
    {"fix": "<fix 2>", "impact": "<High|Medium|Low>"},
    {"fix": "<fix 3>", "impact": "<High|Medium|Low>"}
  ],
  "overallAssessment": "<2 sentence overall assessment>"
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 7. Entity SEO Analyzer ────────────────────────────────────────────────────
async function analyzeEntitySEO(analysisData) {
  const prompt = `You are an entity SEO expert. AI search engines understand entities, not just keywords.

URL: ${analysisData.url}
Title: ${analysisData.title || 'N/A'}
Description: ${analysisData.description || 'N/A'}
Domain: ${analysisData.domain}
Top Keywords: ${(analysisData.keywordData || []).slice(0, 10).map(k => k.keyword).join(', ')}
H1: ${(analysisData.headings?.h1 || []).join(', ') || 'NONE'}
Has Schema: ${analysisData.schema?.exists || analysisData.has_schema ? 'Yes, types: ' + JSON.stringify(analysisData.schema?.types) : 'No'}

Return ONLY valid JSON (no markdown):
{
  "detectedEntities": {
    "brands": ["<brand 1>", "<brand 2>"],
    "people": ["<person 1>"],
    "places": ["<place 1>"],
    "products": ["<product 1>"],
    "concepts": ["<concept 1>", "<concept 2>", "<concept 3>"]
  },
  "entityRelevanceScore": <number 0-100>,
  "semanticCoverageScore": <number 0-100>,
  "missingEntities": ["<missing entity 1>", "<missing entity 2>", "<missing entity 3>"],
  "entityAuthority": "<Low|Medium|High>",
  "topicalAuthority": "<Low|Medium|High>",
  "recommendations": ["<entity SEO tip 1>", "<entity SEO tip 2>", "<entity SEO tip 3>"],
  "schemaEntitiesNeeded": ["<schema type 1>", "<schema type 2>"]
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 8. AI Technical SEO Assistant ────────────────────────────────────────────
async function generateTechnicalSEOExplainer(issues) {
  if (!issues || issues.length === 0) return [];
  const issueList = issues.slice(0, 10).map(i => `- ${i.title}: ${i.description || ''}`).join('\n');

  const prompt = `You are an AI Technical SEO assistant. Convert these raw SEO issues into clear, friendly explanations with fixes.

Issues found:
${issueList}

Return ONLY valid JSON array (no markdown):
[
  {
    "originalIssue": "<original issue title>",
    "aiExplanation": "<plain English explanation of why this matters for AI search systems>",
    "fixCode": "<HTML/code snippet if applicable, or null>",
    "priority": "<Critical|High|Medium|Low>",
    "estimatedImpact": "<what fixing this will improve>"
  }
]`;

  const text = await callGemini(prompt);
  if (!text) return [];
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return [];
  }
}

// ── 9. AI Schema Generator ────────────────────────────────────────────────────
async function generateSchema(analysisData, schemaType) {
  const prompt = `You are an expert in structured data and JSON-LD schema markup.

Generate a complete, valid ${schemaType} JSON-LD schema for this page:
URL: ${analysisData.url}
Title: ${analysisData.title || 'Page Title'}
Description: ${analysisData.description || 'Page description'}
Domain: ${analysisData.domain}
Keywords: ${(analysisData.keywordData || []).slice(0, 5).map(k => k.keyword).join(', ')}

Return ONLY a valid JSON-LD object that can be placed in a <script type="application/ld+json"> tag.
No markdown, no explanation, just the JSON object.`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    const cleaned = text.replace(/```json|```/g, '').trim();
    JSON.parse(cleaned); // validate
    return cleaned;
  } catch {
    return null;
  }
}

// ── 10. AI Priority Recommendations ──────────────────────────────────────────
async function generatePriorityRecommendations(analysisData) {
  const allIssues = (analysisData.issues || []).map(i => `${i.severity}: ${i.title}`).join('\n');
  const allRecs = (analysisData.recommendations || []).slice(0, 15).map(r => typeof r === 'string' ? r : r.title || r.text).join('\n');

  const prompt = `You are an expert SEO strategist. Prioritize these SEO improvements by real-world impact.

URL: ${analysisData.url}
SEO Score: ${analysisData.overallScore || 0}/100
Issues: 
${allIssues || 'None listed'}
Recommendations:
${allRecs || 'None listed'}

Return ONLY valid JSON (no markdown):
{
  "quickWins": [
    {"action": "<specific action>", "effort": "Low", "impact": "High", "timeToResult": "<e.g. 1-2 weeks>"}
  ],
  "highImpact": [
    {"action": "<action>", "effort": "Medium", "impact": "High", "timeToResult": "<time>"}
  ],
  "mediumImpact": [
    {"action": "<action>", "effort": "Medium", "impact": "Medium", "timeToResult": "<time>"}
  ],
  "longTerm": [
    {"action": "<action>", "effort": "High", "impact": "High", "timeToResult": "<time>"}
  ],
  "topRecommendation": "<single most important thing to do first and why>"
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 11. AI Competitor Battle Mode ─────────────────────────────────────────────
async function generateCompetitorBattleAnalysis(site1, site2) {
  const prompt = `You are a competitive SEO analyst. Compare these two sites head-to-head.

SITE 1:
URL: ${site1.url}
SEO Score: ${site1.overallScore || site1.overall_score || 0}/100
Title: ${site1.title || 'N/A'}
Word Count: ${site1.totalWords || site1.word_count || 0}
Internal Links: ${site1.links?.internal || site1.internal_links || 0}
Has Schema: ${site1.schema?.exists || site1.has_schema ? 'Yes' : 'No'}
Keywords: ${(site1.keywordData || []).slice(0, 6).map(k => k.keyword).join(', ')}

SITE 2:
URL: ${site2.url}
SEO Score: ${site2.overallScore || site2.overall_score || 0}/100
Title: ${site2.title || 'N/A'}
Word Count: ${site2.totalWords || site2.word_count || 0}
Internal Links: ${site2.links?.internal || site2.internal_links || 0}
Has Schema: ${site2.schema?.exists || site2.has_schema ? 'Yes' : 'No'}
Keywords: ${(site2.keywordData || []).slice(0, 6).map(k => k.keyword).join(', ')}

Return ONLY valid JSON (no markdown):
{
  "winner": "<site1 URL or site2 URL>",
  "winnerReason": "<1 sentence summary of why winner leads>",
  "categories": {
    "contentDepth": {"winner": "<site1|site2|tie>", "site1Score": <0-100>, "site2Score": <0-100>, "insight": "<insight>"},
    "technicalSEO": {"winner": "<site1|site2|tie>", "site1Score": <0-100>, "site2Score": <0-100>, "insight": "<insight>"},
    "aiVisibility": {"winner": "<site1|site2|tie>", "site1Score": <0-100>, "site2Score": <0-100>, "insight": "<insight>"},
    "entityAuthority": {"winner": "<site1|site2|tie>", "site1Score": <0-100>, "site2Score": <0-100>, "insight": "<insight>"},
    "keywordCoverage": {"winner": "<site1|site2|tie>", "site1Score": <0-100>, "site2Score": <0-100>, "insight": "<insight>"}
  },
  "site1Advantages": ["<advantage 1>", "<advantage 2>"],
  "site2Advantages": ["<advantage 1>", "<advantage 2>"],
  "site1ActionPlan": ["<action to catch up 1>", "<action 2>", "<action 3>"],
  "site2ActionPlan": ["<action to catch up 1>", "<action 2>", "<action 3>"]
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

// ── 12. AI SEO Report Generator ───────────────────────────────────────────────
async function generateFullReport(analysisData) {
  const prompt = `You are a professional SEO consultant writing a client report.

URL: ${analysisData.url}
Domain: ${analysisData.domain}
Overall Score: ${analysisData.overall_score || analysisData.overallScore || 0}/100
Meta Score: ${analysisData.meta_score || analysisData.metaScore || 0}/100
Content Score: ${analysisData.content_score || analysisData.contentScore || 0}/100
Technical Score: ${analysisData.technical_score || analysisData.technicalScore || 0}/100
Social Score: ${analysisData.social_score || analysisData.socialScore || 0}/100
Issues: ${JSON.stringify((analysisData.issues || []).slice(0, 8))}
Recommendations: ${JSON.stringify((analysisData.recommendations || []).slice(0, 8))}

Return ONLY valid JSON (no markdown):
{
  "executiveSummary": "<3-4 sentence executive summary suitable for a client>",
  "keyFindings": ["<finding 1>", "<finding 2>", "<finding 3>", "<finding 4>"],
  "technicalAnalysis": "<2-3 paragraph technical SEO analysis>",
  "keywordOpportunities": ["<opportunity 1>", "<opportunity 2>", "<opportunity 3>"],
  "aiVisibilityAnalysis": "<2 paragraph analysis of AI search visibility>",
  "actionPlan": [
    {"priority": 1, "action": "<action>", "effort": "<Low|Medium|High>", "expectedImpact": "<impact>"},
    {"priority": 2, "action": "<action>", "effort": "<Low|Medium|High>", "expectedImpact": "<impact>"},
    {"priority": 3, "action": "<action>", "effort": "<Low|Medium|High>", "expectedImpact": "<impact>"},
    {"priority": 4, "action": "<action>", "effort": "<Low|Medium|High>", "expectedImpact": "<impact>"},
    {"priority": 5, "action": "<action>", "effort": "<Low|Medium|High>", "expectedImpact": "<impact>"}
  ],
  "conclusion": "<2 sentence conclusion and next steps>"
}`;

  const text = await callGemini(prompt);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch {
    return null;
  }
}

module.exports = {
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
};
