const express = require('express');
const rateLimit = require('express-rate-limit');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many chat requests. Please wait a moment.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const SYSTEM_PROMPT = `You are SEO Impro Assistant, an expert AI chatbot built into the SEO Impro platform.
You specialise in:
- Technical SEO (crawlability, indexing, Core Web Vitals, schema markup, robots.txt, sitemaps)
- On-page SEO (titles, meta descriptions, headings, keyword optimisation, content quality)
- Image SEO (alt text, file naming, compression, lazy loading, WebP format, structured data for images)
- Link building and backlink strategy
- Social SEO (Open Graph, Twitter Cards, social signals)
- Algorithm updates (Google Core Updates, Helpful Content, E-E-A-T, YMYL)
- Zero-click search and AI Overview optimisation
- Content strategy and competitive analysis
- Analytics and attribution

Keep responses concise, actionable, and specific. Use bullet points for lists. Always prioritise practical advice over theory.`;

function getApiKey() {
  const raw = process.env.GEMINI_API_KEY || '';
  return raw.replace(/^["']|["']$/g, '').trim();
}

// GET /api/chat/status — diagnostics
router.get('/status', (req, res) => {
  const key = getApiKey();
  res.json({
    geminiKeyConfigured: !!key,
    geminiKeyPreview: key ? key.slice(0, 8) + '...' + key.slice(-4) : null,
    nodeEnv: process.env.NODE_ENV,
  });
});

// POST /api/chat
router.post('/', chatLimiter, optionalAuth, async (req, res) => {
  const { message, history = [], context = null } = req.body;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'Message is required' });
  }
  if (message.length > 2000) {
    return res.status(400).json({ error: 'Message too long (max 2000 characters)' });
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not set in backend/.env. Add it and restart the server.',
    });
  }

  try {
    const client = new GoogleGenerativeAI(apiKey);
    const model = client.getGenerativeModel({ model: 'gemini-flash-lite-latest' });

    const chatHistory = history.slice(-10).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    let userMessage = message;
    if (context && context.url) {
      userMessage = `[CONTEXT: User is analysing ${context.url} (SEO Score: ${context.score}/100, Issues: ${context.issues} found)]\n\nUser question: ${message}`;
    }

    const chat = model.startChat({
      history: [
        { role: 'user', parts: [{ text: 'What is your role?' }] },
        { role: 'model', parts: [{ text: SYSTEM_PROMPT }] },
        ...chatHistory,
      ],
    });

    const result = await chat.sendMessage(userMessage);
    const reply = result.response.text();
    res.json({ reply });

  } catch (err) {
    console.error('[Chat API Error]:', err.message);

    let status = 500;
    let errorMsg = err.message || 'Failed to generate response.';

    if (err.message && (err.message.includes('API_KEY_INVALID') || err.message.includes('API key not valid'))) {
      errorMsg = 'GEMINI_API_KEY is invalid. Get a new key at https://aistudio.google.com/app/apikey and update backend/.env';
    } else if (err.message && err.message.includes('PERMISSION_DENIED')) {
      errorMsg = 'Gemini API permission denied. Your key may be restricted or expired.';
    } else if (err.message && (err.message.includes('QUOTA_EXCEEDED') || err.message.includes('quota'))) {
      status = 429;
      errorMsg = 'Gemini API quota exceeded. Please wait or upgrade your Google AI plan.';
    } else if (err.message && err.message.includes('SAFETY')) {
      errorMsg = 'Message blocked by Gemini safety filters. Please rephrase your question.';
    } else if (err.message && (err.message.includes('fetch') || err.message.includes('ENOTFOUND'))) {
      errorMsg = 'Cannot reach Gemini API. Check internet connection on the server.';
    }

    res.status(status).json({ error: errorMsg });
  }
});

module.exports = router;
