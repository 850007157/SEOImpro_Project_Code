const axios = require('axios');
const https = require('https');
const cheerio = require('cheerio');
const { URL } = require('url');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 3600, checkperiod: 600 });

// ─────────────────────────────────────────────
//  FETCH PAGE
// ─────────────────────────────────────────────
const DEFAULT_AXIOS_CONFIG = {
  timeout: 15000,
  httpsAgent: new https.Agent({ rejectUnauthorized: false }),
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Cache-Control': 'no-cache',
  }
};

async function fetchPage(url) {
  const cached = cache.get(`fetch:${url}`);
  if (cached) return cached;

  const startTime = Date.now();
  try {
    const res = await axios.get(url, {
      ...DEFAULT_AXIOS_CONFIG,
      maxContentLength: 10 * 1024 * 1024, // 10MB
      validateStatus: (s) => s < 500,
    });

  const loadTime = Date.now() - startTime;
  const html = res.data;
  const contentLength = Buffer.byteLength(typeof html === 'string' ? html : JSON.stringify(html), 'utf8');

  const result = {
    html: typeof html === 'string' ? html : '',
    statusCode: res.status,
    contentType: res.headers['content-type'] || '',
    loadTime,
    pageSizeKb: Math.round(contentLength / 1024),
    finalUrl: res.request?.res?.responseUrl || url,
    headers: res.headers,
  };

  cache.set(`fetch:${url}`, result);
  return result;
  } catch (err) {
    const msg = err.code === 'ECONNABORTED' ? 'Connection timed out' : 
                err.code === 'ENOTFOUND' ? 'Domain not found' : err.message;
    throw new Error(`Failed to fetch page: ${msg}`);
  }
}

// ─────────────────────────────────────────────
//  CHECK ROBOTS.TXT
// ─────────────────────────────────────────────
async function checkRobotsTxt(baseUrl) {
  try {
    const robotsUrl = new URL('/robots.txt', baseUrl).toString();
    const res = await axios.get(robotsUrl, { 
      ...DEFAULT_AXIOS_CONFIG,
      timeout: 5000 
    });
    const hasDisallowAll = /Disallow:\s*\/\s*$/.test(res.data);
    const hasSitemap = /Sitemap:/i.test(res.data);
    const sitemapUrl = (res.data.match(/Sitemap:\s*(https?:\/\/[^\s]+)/i) || [])[1] || null;
    return { exists: true, hasDisallowAll, hasSitemap, sitemapUrl, content: res.data };
  } catch {
    return { exists: false, hasDisallowAll: false, hasSitemap: false, sitemapUrl: null };
  }
}

// ─────────────────────────────────────────────
//  CHECK SITEMAP
// ─────────────────────────────────────────────
async function checkSitemap(baseUrl, robotsSitemapUrl) {
  const candidates = [
    robotsSitemapUrl,
    new URL('/sitemap.xml', baseUrl).toString(),
    new URL('/sitemap_index.xml', baseUrl).toString(),
  ].filter(Boolean);

  for (const url of candidates) {
    try {
      const res = await axios.get(url, { 
        ...DEFAULT_AXIOS_CONFIG,
        timeout: 5000 
      });
      if (res.status === 200 && (res.data.includes('<urlset') || res.data.includes('<sitemapindex'))) {
        return { exists: true, url };
      }
    } catch {}
  }
  return { exists: false, url: null };
}

// ─────────────────────────────────────────────
//  KEYWORD DENSITY
// ─────────────────────────────────────────────
function analyzeKeywords(text, title = '', description = '') {
  const stopWords = new Set([
    'the','a','an','and','or','but','in','on','at','to','for','of','with','by',
    'from','is','was','are','were','be','been','being','have','has','had','do',
    'does','did','will','would','could','should','may','might','shall','can',
    'not','no','nor','so','yet','both','either','neither','each','few','more',
    'most','other','some','such','than','too','very','just','that','this','it',
    'its','as','up','if','he','she','they','we','you','i','me','him','her',
    'them','us','my','your','his','our','their','what','which','who','how','when',
    'where','why','all','also','into','about','then','there','these','those',
  ]);

  const allText = `${title} ${description} ${text}`.toLowerCase();
  const words = allText.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w));
  const totalWords = words.length;

  // Count single words
  const freq = {};
  words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

  // Count bigrams
  for (let i = 0; i < words.length - 1; i++) {
    const bigram = `${words[i]} ${words[i+1]}`;
    freq[bigram] = (freq[bigram] || 0) + 1;
  }

  const keywords = Object.entries(freq)
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([word, count]) => ({
      keyword: word,
      count,
      density: totalWords > 0 ? ((count / totalWords) * 100).toFixed(2) : '0.00',
      inTitle: title.toLowerCase().includes(word),
      inDescription: description.toLowerCase().includes(word),
    }));

  return { keywords, totalWords };
}

// ─────────────────────────────────────────────
//  SCORE CALCULATIONS
// ─────────────────────────────────────────────
function scoreTitle(title) {
  if (!title) return { score: 0, issues: ['Missing page title'] };
  const len = title.length;
  const issues = [];
  let score = 100;
  if (len < 30) { score -= 30; issues.push(`Title too short (${len} chars, recommended 30-60)`); }
  else if (len > 60) { score -= 20; issues.push(`Title too long (${len} chars, may be truncated in SERPs)`); }
  return { score: Math.max(score, 0), issues };
}

function scoreDescription(desc) {
  if (!desc) return { score: 0, issues: ['Missing meta description — critical for CTR'] };
  const len = desc.length;
  const issues = [];
  let score = 100;
  if (len < 70) { score -= 30; issues.push(`Description too short (${len} chars, recommended 120-160)`); }
  else if (len > 160) { score -= 15; issues.push(`Description too long (${len} chars, may be truncated)`); }
  return { score: Math.max(score, 0), issues };
}

function scoreHeadings(headings) {
  const issues = [];
  let score = 100;
  if (headings.h1.length === 0) { score -= 40; issues.push('No H1 tag found — major SEO issue'); }
  if (headings.h1.length > 1) { score -= 20; issues.push(`Multiple H1 tags (${headings.h1.length}) — should have exactly one`); }
  if (headings.h2.length === 0) { score -= 15; issues.push('No H2 tags found — add section headings'); }
  return { score: Math.max(score, 0), issues };
}

function scoreImages(total, noAlt) {
  if (total === 0) return { score: 70, issues: ['No images found — consider adding relevant images'] };
  const issues = [];
  let score = 100;
  const pct = noAlt / total;
  if (pct > 0.5) { score -= 40; issues.push(`${noAlt}/${total} images missing alt text — critical accessibility & SEO issue`); }
  else if (pct > 0) { score -= Math.round(pct * 30); issues.push(`${noAlt} image(s) missing alt text`); }
  return { score: Math.max(score, 0), issues };
}

// ─────────────────────────────────────────────
//  MAIN ANALYSER
// ─────────────────────────────────────────────
async function analyzeUrl(url) {
  // Normalise URL
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const parsedUrl = new URL(url);
  const baseUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}`;
  const domain = parsedUrl.hostname;
  const isHttps = parsedUrl.protocol === 'https:';

  // Fetch page and auxiliary checks in parallel
  const [pageData, robotsData] = await Promise.all([
    fetchPage(url),
    checkRobotsTxt(baseUrl),
  ]);

  const sitemapData = await checkSitemap(baseUrl, robotsData.sitemapUrl);

  const { html, loadTime, pageSizeKb, statusCode } = pageData;
  
  // Safety check: Don't parse if not HTML
  const isHtml = pageData.contentType && (
    pageData.contentType.includes('text/html') || 
    pageData.contentType.includes('application/xhtml+xml')
  );
  if (!isHtml && pageData.html.length < 100) {
    throw new Error(`Target URL returned ${pageData.contentType} instead of HTML. SEO analysis is only possible for web pages.`);
  }

  const $ = cheerio.load(html);

  // ── META ──
  const title = $('title').first().text().trim();
  const description = $('meta[name="description"]').attr('content')?.trim() || '';
  const keywords_meta = $('meta[name="keywords"]').attr('content')?.trim() || '';
  const robots_meta = $('meta[name="robots"]').attr('content')?.trim() || '';
  const canonical = $('link[rel="canonical"]').attr('href')?.trim() || '';
  const viewport = $('meta[name="viewport"]').attr('content')?.trim() || '';
  const charset = $('meta[charset]').attr('charset') || $('meta[http-equiv="Content-Type"]').attr('content') || '';
  const lang = $('html').attr('lang') || '';
  const author = $('meta[name="author"]').attr('content')?.trim() || '';

  // ── OPEN GRAPH ──
  const og = {
    title: $('meta[property="og:title"]').attr('content')?.trim() || '',
    description: $('meta[property="og:description"]').attr('content')?.trim() || '',
    image: $('meta[property="og:image"]').attr('content')?.trim() || '',
    type: $('meta[property="og:type"]').attr('content')?.trim() || '',
    url: $('meta[property="og:url"]').attr('content')?.trim() || '',
    siteName: $('meta[property="og:site_name"]').attr('content')?.trim() || '',
    locale: $('meta[property="og:locale"]').attr('content')?.trim() || '',
  };

  // ── TWITTER CARD ──
  const twitter = {
    card: $('meta[name="twitter:card"]').attr('content')?.trim() || '',
    title: $('meta[name="twitter:title"]').attr('content')?.trim() || '',
    description: $('meta[name="twitter:description"]').attr('content')?.trim() || '',
    image: $('meta[name="twitter:image"]').attr('content')?.trim() || '',
    site: $('meta[name="twitter:site"]').attr('content')?.trim() || '',
  };

  // ── HEADINGS ──
  const headings = { h1: [], h2: [], h3: [], h4: [], h5: [], h6: [] };
  ['h1','h2','h3','h4','h5','h6'].forEach(tag => {
    $(tag).each((_, el) => headings[tag].push($(el).text().trim()));
  });

  // ── IMAGES ──
  const images = [];
  $('img').each((_, el) => {
    const src = $(el).attr('src') || '';
    const alt = $(el).attr('alt') || '';
    const title = $(el).attr('title') || '';
    const loading = $(el).attr('loading') || '';
    const width = $(el).attr('width') || '';
    const height = $(el).attr('height') || '';
    const srcset = $(el).attr('srcset') || '';
    const cls = $(el).attr('class') || '';
    const role = $(el).attr('role') || '';
    const dataSrc = $(el).attr('data-src') || $(el).attr('data-lazy-src') || '';

    // Detect format from URL
    const srcLower = src.toLowerCase();
    let format = 'unknown';
    if (srcLower.includes('.webp')) format = 'webp';
    else if (srcLower.includes('.avif')) format = 'avif';
    else if (srcLower.includes('.svg')) format = 'svg';
    else if (srcLower.includes('.png')) format = 'png';
    else if (srcLower.includes('.jpg') || srcLower.includes('.jpeg')) format = 'jpg';
    else if (srcLower.includes('.gif')) format = 'gif';
    else if (srcLower.includes('.ico')) format = 'ico';
    else if (src.startsWith('data:image/')) {
      const m = src.match(/^data:image\/([a-z+]+);/);
      format = m ? m[1] : 'base64';
    }

    // Extract filename for SEO check
    let filename = '';
    try {
      const urlObj = new URL(src, baseUrl);
      filename = urlObj.pathname.split('/').pop().replace(/\?.*$/, '');
    } catch { filename = src.split('/').pop().split('?')[0] || ''; }

    // SEO filename score: generic names like "img001.jpg" or "screenshot" are bad
    const genericPatterns = /^(img|image|photo|pic|screenshot|untitled|default|banner|thumb|dsc|img_|_\d+|[0-9]+)\b/i;
    const hasDescriptiveFilename = filename.length > 4 && !genericPatterns.test(filename) && /[a-zA-Z]{3,}/.test(filename.replace(/\.(jpg|jpeg|png|webp|gif|avif|svg)$/i, ''));

    // Lazy loading detection
    const isLazyLoaded = loading === 'lazy' || !!dataSrc || cls.includes('lazy') || cls.includes('lazyload');
    // Decorative image detection
    const isDecorative = role === 'presentation' || (alt === '' && $(el).attr('alt') !== undefined && (cls.includes('icon') || cls.includes('decoration') || cls.includes('bg')));
    // Has dimensions (prevents layout shift)
    const hasDimensions = !!(width && height);
    // Modern format
    const isModernFormat = format === 'webp' || format === 'avif' || format === 'svg';
    // Has srcset (responsive)
    const hasResponsive = !!srcset;

    // Compute per-image SEO score
    let imgScore = 100;
    const imgIssues = [];
    if (!alt && !isDecorative) { imgScore -= 35; imgIssues.push('Missing alt text'); }
    if (!hasDescriptiveFilename && format !== 'unknown' && format !== 'base64' && format !== 'svg') { imgScore -= 15; imgIssues.push('Generic filename'); }
    if (!isModernFormat && format !== 'unknown' && format !== 'base64') { imgScore -= 20; imgIssues.push('Not using modern format (WebP/AVIF)'); }
    if (!hasDimensions) { imgScore -= 10; imgIssues.push('No width/height (layout shift risk)'); }
    if (!isLazyLoaded && !isDecorative) { imgScore -= 10; imgIssues.push('Not lazy loaded'); }
    if (!hasResponsive) { imgScore -= 10; imgIssues.push('No srcset for responsive images'); }

    images.push({
      src: src.length > 200 ? src.slice(0, 200) + '…' : src,
      alt,
      title,
      loading,
      width,
      height,
      srcset: !!srcset,
      filename,
      format,
      hasAlt: !!alt || isDecorative,
      isDecorative,
      isLazyLoaded,
      hasDimensions,
      isModernFormat,
      hasResponsive,
      hasDescriptiveFilename,
      imgScore: Math.max(imgScore, 0),
      imgIssues,
    });
  });

  // ── LINKS ──
  const links = [];
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') || '';
    let isInternal = false;
    try {
      const absUrl = new URL(href, baseUrl);
      isInternal = absUrl.hostname === domain;
    } catch {}
    links.push({
      href,
      text: $(el).text().trim(),
      isInternal,
      nofollow: ($(el).attr('rel') || '').includes('nofollow'),
    });
  });

  // ── BODY TEXT ──
  $('script, style, nav, footer, header, noscript, aside').remove();
  const bodyText = $.text();
  const { keywords: keywordData, totalWords } = analyzeKeywords(bodyText, title, description);

  // ── SCHEMA ──
  const schemaScripts = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const data = JSON.parse($(el).html());
      schemaScripts.push(data);
    } catch {}
  });

  // ── SCORING ──
  const titleAnalysis = scoreTitle(title);
  const descAnalysis = scoreDescription(description);
  const headingAnalysis = scoreHeadings(headings);
  const imageAnalysis = scoreImages(images.length, images.filter(i => !i.hasAlt).length);

  // Meta score
  let metaScore = 0;
  metaScore += titleAnalysis.score * 0.35;
  metaScore += descAnalysis.score * 0.30;
  metaScore += (keywords_meta ? 70 : 30) * 0.10;
  metaScore += (canonical ? 100 : 40) * 0.15;
  metaScore += (viewport ? 100 : 0) * 0.10;
  metaScore = Math.round(metaScore);

  // Content score
  let contentScore = 0;
  contentScore += headingAnalysis.score * 0.30;
  contentScore += imageAnalysis.score * 0.20;
  const wordCountScore = totalWords < 300 ? 30 : totalWords < 600 ? 60 : totalWords < 1000 ? 80 : 100;
  contentScore += wordCountScore * 0.30;
  const keywordDensity = keywordData.length > 0 ? parseFloat(keywordData[0]?.density || 0) : 0;
  const kdScore = keywordDensity < 0.5 ? 40 : keywordDensity > 4 ? 50 : 100;
  contentScore += kdScore * 0.20;
  contentScore = Math.round(contentScore);

  // Technical score
  let techScore = 0;
  techScore += (isHttps ? 100 : 0) * 0.20;
  techScore += (statusCode === 200 ? 100 : statusCode < 400 ? 60 : 0) * 0.15;
  techScore += (loadTime < 2000 ? 100 : loadTime < 4000 ? 70 : loadTime < 6000 ? 40 : 20) * 0.20;
  techScore += (pageSizeKb < 500 ? 100 : pageSizeKb < 1000 ? 70 : 40) * 0.10;
  techScore += (robotsData.exists ? 100 : 0) * 0.10;
  techScore += (sitemapData.exists ? 100 : 0) * 0.10;
  techScore += (schemaScripts.length > 0 ? 100 : 0) * 0.15;
  techScore = Math.round(techScore);

  // Social score
  let socialScore = 0;
  const ogComplete = !!(og.title && og.description && og.image);
  const twitterComplete = !!(twitter.card && twitter.title);
  socialScore += (ogComplete ? 100 : og.title ? 50 : 0) * 0.60;
  socialScore += (twitterComplete ? 100 : twitter.card ? 50 : 0) * 0.40;
  socialScore = Math.round(socialScore);

  // Image score — based on avg per-image score + alt text coverage + modern format usage
  const totalImgs = images.length;
  let imageScore = 100;
  if (totalImgs === 0) {
    imageScore = 60; // no images is neutral, slightly penalised
  } else {
    const avgImgScore = images.reduce((s, i) => s + i.imgScore, 0) / totalImgs;
    const altCoverage = (totalImgs - images.filter(i => !i.hasAlt).length) / totalImgs; // 0–1
    const modernRatio = images.filter(i => i.isModernFormat).length / totalImgs; // 0–1
    const lazyRatio = images.filter(i => i.isLazyLoaded).length / totalImgs; // 0–1
    imageScore = Math.round(
      avgImgScore * 0.40 +
      altCoverage * 100 * 0.30 +
      modernRatio * 100 * 0.20 +
      lazyRatio * 100 * 0.10
    );
  }
  imageScore = Math.max(0, Math.min(100, imageScore));

  // Backlink / outbound link quality score
  const allExternal = links.filter(l => !l.isInternal);
  let backlinkScore = 100;
  if (allExternal.length === 0) {
    backlinkScore = 50; // no external links — not ideal
  } else {
    const dofollowRatio = allExternal.filter(l => !l.nofollow).length / allExternal.length;
    const hasAnchorText = allExternal.filter(l => l.text && l.text.length > 2).length / allExternal.length;
    // Penalise extreme counts (too many external links is a spam signal)
    const volumePenalty = allExternal.length > 100 ? 20 : allExternal.length > 50 ? 10 : 0;
    backlinkScore = Math.round(
      dofollowRatio * 100 * 0.50 +
      hasAnchorText * 100 * 0.50
    ) - volumePenalty;
  }
  backlinkScore = Math.max(0, Math.min(100, backlinkScore));

  // Overall — now includes imageScore and backlinkScore
  const overallScore = Math.round(
    metaScore      * 0.25 +
    contentScore   * 0.20 +
    techScore      * 0.25 +
    socialScore    * 0.10 +
    imageScore     * 0.12 +
    backlinkScore  * 0.08
  );

  // ── ISSUES ──
  const issues = [];
  const addIssue = (severity, category, title, description, fix) =>
    issues.push({ severity, category, title, description, fix });

  // Critical issues
  if (!title) addIssue('critical', 'meta', 'Missing Title Tag', 'No title tag found. This is one of the most important on-page SEO factors.', 'Add a unique, descriptive title tag between 30-60 characters.');
  if (!description) addIssue('critical', 'meta', 'Missing Meta Description', 'No meta description found. This impacts CTR from search results.', 'Write a compelling meta description between 120-160 characters.');
  if (!isHttps) addIssue('critical', 'technical', 'Not Using HTTPS', 'Your site is not using HTTPS. This is a Google ranking factor.', 'Install an SSL certificate and redirect all HTTP traffic to HTTPS.');
  if (headings.h1.length === 0) addIssue('critical', 'content', 'No H1 Tag', 'No H1 heading found on the page.', 'Add a single, descriptive H1 tag that includes your primary keyword.');

  // Warnings
  if (title && title.length > 60) addIssue('warning', 'meta', 'Title Tag Too Long', `Title is ${title.length} characters. Google typically shows 50-60 characters.`, 'Shorten your title to under 60 characters while keeping it descriptive.');
  if (title && title.length < 30) addIssue('warning', 'meta', 'Title Tag Too Short', `Title is only ${title.length} characters.`, 'Expand your title to at least 30 characters to be more descriptive.');
  if (description && description.length > 160) addIssue('warning', 'meta', 'Meta Description Too Long', `Description is ${description.length} characters, may be truncated.`, 'Shorten meta description to under 160 characters.');
  if (!canonical) addIssue('warning', 'technical', 'Missing Canonical Tag', 'No canonical URL specified. This can cause duplicate content issues.', 'Add a canonical link tag pointing to the preferred URL of this page.');
  if (!viewport) addIssue('warning', 'technical', 'Missing Viewport Meta Tag', 'No viewport meta tag found. Page may not render correctly on mobile.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">');
  if (!lang) addIssue('warning', 'technical', 'Missing Language Attribute', 'The HTML lang attribute is missing.', 'Add lang attribute to your <html> tag, e.g. <html lang="en">');
  if (images.filter(i => !i.hasAlt).length > 0) addIssue('warning', 'content', 'Images Missing Alt Text', `${images.filter(i => !i.hasAlt).length} image(s) are missing alt attributes.`, 'Add descriptive alt text to all images for accessibility and SEO.');

  // New image-specific issues
  const nonModernImages = images.filter(i => !i.isModernFormat && i.format !== 'unknown' && i.format !== 'base64' && i.format !== 'svg' && !i.isDecorative);
  if (nonModernImages.length > 0) addIssue('warning', 'content', 'Images Not Using Modern Formats', `${nonModernImages.length} image(s) using legacy formats (JPG/PNG/GIF). WebP/AVIF loads 25-35% faster.`, 'Convert images to WebP or AVIF format. Use <picture> element with fallback.');

  const nonLazyImages = images.filter(i => !i.isLazyLoaded && !i.isDecorative && i.src && !i.src.startsWith('data:'));
  if (nonLazyImages.length > 3) addIssue('warning', 'technical', 'Images Not Lazy Loaded', `${nonLazyImages.length} images missing loading="lazy". This slows initial page load.`, 'Add loading="lazy" attribute to all below-the-fold images.');

  const noDimensionImages = images.filter(i => !i.hasDimensions && !i.isDecorative);
  if (noDimensionImages.length > 0) addIssue('info', 'technical', 'Images Missing Dimensions', `${noDimensionImages.length} image(s) have no explicit width/height attributes causing layout shift (CLS).`, 'Add explicit width and height attributes to all img elements.');

  const genericFilenames = images.filter(i => !i.hasDescriptiveFilename && i.format !== 'unknown' && i.format !== 'base64' && i.format !== 'svg');
  if (genericFilenames.length > 0) addIssue('info', 'content', 'Non-Descriptive Image Filenames', `${genericFilenames.length} image(s) have generic filenames (e.g. img001.jpg). Descriptive filenames improve image search ranking.`, 'Rename image files to describe their content, e.g. "blue-running-shoes.webp".');
  if (!robotsData.exists) addIssue('warning', 'technical', 'No robots.txt Found', 'Could not find a robots.txt file.', 'Create a robots.txt file in your site root to guide search engine crawlers.');
  if (!sitemapData.exists) addIssue('warning', 'technical', 'No Sitemap Found', 'No XML sitemap was detected.', 'Create an XML sitemap and submit it to Google Search Console.');
  if (!og.title) addIssue('warning', 'social', 'Missing Open Graph Tags', 'Open Graph tags are missing. Social shares will use default appearance.', 'Add og:title, og:description, and og:image meta tags.');
  if (!twitter.card) addIssue('warning', 'social', 'Missing Twitter Card Tags', 'No Twitter Card meta tags detected.', 'Add twitter:card, twitter:title, and twitter:description meta tags.');
  if (headings.h1.length > 1) addIssue('warning', 'content', 'Multiple H1 Tags', `Found ${headings.h1.length} H1 tags. There should be only one.`, 'Reduce to a single H1 tag. Use H2-H6 for subsections.');
  if (totalWords < 300) addIssue('warning', 'content', 'Thin Content', `Page has only ~${totalWords} words. Google may consider this thin content.`, 'Aim for at least 300-500 words of high-quality, relevant content.');
  if (schemaScripts.length === 0) addIssue('warning', 'technical', 'No Structured Data', 'No JSON-LD schema markup detected.', 'Add structured data (JSON-LD) relevant to your content type for rich snippets.');
  if (loadTime > 3000) addIssue('warning', 'technical', 'Slow Page Load Time', `Page loaded in ${(loadTime/1000).toFixed(1)}s. Google recommends under 3s.`, 'Optimise images, enable caching, and consider a CDN to improve load speed.');
  if (keywordDensity > 4 && keywordData.length > 0) addIssue('warning', 'content', 'Possible Keyword Stuffing', `Primary keyword "${keywordData[0]?.keyword}" appears at ${keywordDensity}% density.`, 'Reduce keyword repetition. Aim for 1-3% density and use natural language.');

  // Info
  if (links.filter(l => l.nofollow).length > 0) addIssue('info', 'technical', 'Nofollow Links Present', `${links.filter(l => l.nofollow).length} nofollow links found.`, 'Review nofollow links to ensure you are not blocking valuable link equity.');
  if (!og.image) addIssue('info', 'social', 'Missing OG Image', 'No og:image tag found for social sharing.', 'Add an og:image tag (recommended size: 1200x630px) for better social previews.');
  if (!author) addIssue('info', 'meta', 'No Author Meta Tag', 'No author meta tag detected.', 'Consider adding an author meta tag and authorship markup.');

  // ── RECOMMENDATIONS ──
  const recommendations = issues
    .filter(i => i.severity !== 'info')
    .map(i => ({
      priority: i.severity === 'critical' ? 'high' : i.severity === 'warning' ? 'medium' : 'low',
      category: i.category,
      title: i.title,
      action: i.fix,
      impact: i.severity === 'critical' ? 'High impact on rankings' : 'Medium impact on SEO performance',
    }))
    .sort((a, b) => (a.priority === 'high' ? -1 : b.priority === 'high' ? 1 : 0));

  // ── BACKLINK / LINK EQUITY ANALYSIS ──
  const externalLinks = links.filter(l => !l.isInternal);
  const backlinkProfile = {
    totalExternal: externalLinks.length,
    dofollowCount: externalLinks.filter(l => !l.nofollow).length,
    nofollowCount: externalLinks.filter(l => l.nofollow).length,
    equityScore: externalLinks.length > 0 
      ? Math.round((externalLinks.filter(l => !l.nofollow).length / externalLinks.length) * 100) 
      : 100,
    topAnchors: Object.entries(
      externalLinks.reduce((acc, l) => {
        const txt = l.text.toLowerCase().trim() || 'no text';
        acc[txt] = (acc[txt] || 0) + 1;
        return acc;
      }, {})
    ).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([text, count]) => ({ text, count })),
    links: externalLinks.slice(0, 50)
  };

  return {
    url,
    domain,
    isHttps,
    statusCode,
    loadTime,
    pageSizeKb,
    // Scores
    overallScore,
    metaScore,
    contentScore,
    technicalScore: techScore,
    socialScore,
    imageScore,
    backlinkScore,
    // Meta
    title,
    description,
    keywords: keywords_meta,
    robots: robots_meta,
    canonical,
    viewport,
    charset,
    lang,
    author,
    // OG & Twitter
    og,
    twitter,
    // Content
    headings,
    totalWords,
    keywordData,
    // Images
    images: {
      total: images.length,
      noAlt: images.filter(i => !i.hasAlt).length,
      noAltCount: images.filter(i => !i.hasAlt).length,
      modernFormatCount: images.filter(i => i.isModernFormat).length,
      lazyLoadedCount: images.filter(i => i.isLazyLoaded).length,
      withDimensionsCount: images.filter(i => i.hasDimensions).length,
      descriptiveFilenameCount: images.filter(i => i.hasDescriptiveFilename).length,
      responsiveCount: images.filter(i => i.hasResponsive).length,
      formatBreakdown: images.reduce((acc, img) => {
        acc[img.format] = (acc[img.format] || 0) + 1;
        return acc;
      }, {}),
      avgScore: images.length > 0
        ? Math.round(images.reduce((s, i) => s + i.imgScore, 0) / images.length)
        : 100,
      list: images.slice(0, 50),
    },
    // Links
    links: {
      total: links.length,
      internal: links.filter(l => l.isInternal).length,
      external: links.filter(l => !l.isInternal).length,
      nofollow: links.filter(l => l.nofollow).length,
      list: links.slice(0, 30),
    },
    backlinkProfile,
    // Technical
    robots: robotsData,
    sitemap: sitemapData,
    schema: {
      exists: schemaScripts.length > 0,
      count: schemaScripts.length,
      types: schemaScripts.map(s => s['@type']).filter(Boolean),
      data: schemaScripts,
    },
    // Analysis
    issues,
    recommendations,
  };
}

module.exports = { analyzeUrl };
