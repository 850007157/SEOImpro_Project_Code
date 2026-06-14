const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI;

function getClient() {
  if (!genAI && process.env.GEMINI_API_KEY) {
    const apiKey = process.env.GEMINI_API_KEY.replace(/^["']|["']$/g, '').trim();
    if (apiKey) genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

async function generateSEOInsights(analysisData) {
  const client = getClient();
  if (!client) {
    return 'AI insights unavailable. Add your GEMINI_API_KEY to enable this feature.';
  }

  const model = client.getGenerativeModel({ model: 'gemini-flash-lite-latest' });

  const prompt = `You are an expert SEO consultant. Analyse this SEO data and provide a concise, actionable summary.

URL: ${analysisData.url}
Domain: ${analysisData.domain}
Overall SEO Score: ${analysisData.overallScore}/100

Scores breakdown:
- Meta Tags: ${analysisData.metaScore}/100
- Content: ${analysisData.contentScore}/100
- Technical SEO: ${analysisData.technicalScore}/100
- Social/OG: ${analysisData.socialScore}/100
- Images: ${analysisData.imageScore}/100
- Backlinks: ${analysisData.backlinkScore}/100

Page details:
- Title: "${analysisData.title || 'MISSING'}" (${analysisData.title?.length || 0} chars)
- Meta Description: "${analysisData.description ? analysisData.description.substring(0, 100) + '...' : 'MISSING'}"
- H1: ${analysisData.headings?.h1?.join(', ') || 'NONE'}
- Word count: ~${analysisData.totalWords}
- HTTPS: ${analysisData.isHttps ? 'Yes' : 'No'}
- Load time: ${analysisData.loadTime}ms
- Images without alt: ${analysisData.images?.noAlt}/${analysisData.images?.total}
- Has Schema: ${analysisData.schema?.exists ? 'Yes (' + analysisData.schema.types.join(', ') + ')' : 'No'}
- Has Sitemap: ${analysisData.sitemap?.exists ? 'Yes' : 'No'}
- Has robots.txt: ${analysisData.robots?.exists ? 'Yes' : 'No'}
- Top keywords: ${analysisData.keywordData?.slice(0, 5).map(k => k.keyword + ' (' + k.density + '%)').join(', ')}

Critical issues: ${analysisData.issues?.filter(i => i.severity === 'critical').map(i => i.title).join(', ') || 'None'}

Provide a structured analysis with:
1. Overall assessment (2-3 sentences)
2. Top 3 strengths
3. Top 3 most urgent fixes with specific guidance
4. Quick wins (easy changes with big impact)

Be specific, actionable, and professional. Format clearly with headers.`;

  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (err) {
    console.error('Gemini API error:', err.message);
    return `AI analysis unavailable: ${err.message}`;
  }
}

async function generateKeywordSuggestions(analysisData) {
  const client = getClient();
  if (!client) return [];

  const model = client.getGenerativeModel({ model: 'gemini-flash-lite-latest' });
  const prompt = `Based on this website's content:
URL: ${analysisData.url}
Title: ${analysisData.title}
Description: ${analysisData.description}
Top keywords found: ${analysisData.keywordData?.slice(0, 10).map(k => k.keyword).join(', ')}

Suggest 10 SEO keyword opportunities this page should target. Return ONLY a JSON array:
[{"keyword": "...", "intent": "informational|commercial|transactional", "difficulty": "low|medium|high", "suggestion": "..."}]`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().replace(/```json|```/g, '').trim();
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/**
 * Generates a concise, professional AI description of a website
 * shown in the Overview tab alongside the screenshot.
 */
async function generateSiteDescription(url, title, description, h1s, keywords) {
  const client = getClient();
  if (!client) return null;

  const model = client.getGenerativeModel({ model: 'gemini-flash-lite-latest' });

  const prompt = `You are a professional web analyst. Based on the following details about a website, write a concise and insightful description (3-4 sentences) of what this website is, what it does, who it serves, and what makes it noteworthy from a web presence perspective.

Website URL: ${url}
Page Title: ${title || 'Not set'}
Meta Description: ${description || 'Not set'}
H1 Headings: ${h1s?.join(', ') || 'None found'}
Top Keywords: ${keywords?.slice(0, 8).map(k => k.keyword).join(', ') || 'None'}

Write in a professional, neutral tone. Do not mention SEO scores or technical issues — focus purely on what the website IS and what it offers. Start directly with the description, no preamble.`;

  try {
    const result = await model.generateContent(prompt);
    return result.response.text().trim();
  } catch {
    return null;
  }
}

module.exports = { generateSEOInsights, generateKeywordSuggestions, generateSiteDescription };
