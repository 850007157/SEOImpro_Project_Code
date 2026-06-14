const path = require('path');
const fs = require('fs');

// Ensure screenshots directory exists
const SCREENSHOT_DIR = path.join(__dirname, '../../public/screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

/**
 * Takes a full-page screenshot of the given URL.
 * Returns the public-accessible path like /screenshots/abc123.jpg
 * Falls back gracefully if puppeteer or Chrome is unavailable.
 */
async function captureScreenshot(url) {
  try {
    // Try loading puppeteer (full version with bundled Chromium)
    let puppeteer;
    try {
      puppeteer = require('puppeteer');
    } catch {
      // Fall back to puppeteer-core with system Chrome
      const puppeteerCore = require('puppeteer-core');
      const chromePaths = [
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      ];
      const executablePath = chromePaths.find(p => fs.existsSync(p));
      if (!executablePath) {
        console.warn('[Screenshot] No Chrome/Chromium found. Install puppeteer: npm install puppeteer');
        return null;
      }
      puppeteer = { launch: (opts) => puppeteerCore.launch({ ...opts, executablePath }) };
    }

    const browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--disable-extensions',
      ],
    });

    const page = await browser.newPage();

    // Desktop viewport — standard 1280×800 preview
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

    // Browser-like headers to avoid bot detection
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
    });
    await page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 20000,
    });

    // Wait a moment for animations/lazy images
    await new Promise(r => setTimeout(r, 1500));

    // Generate a stable filename from the URL
    const urlHash = Buffer.from(url).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);
    const filename = `${urlHash}.jpg`;
    const filepath = path.join(SCREENSHOT_DIR, filename);

    await page.screenshot({
      path: filepath,
      type: 'jpeg',
      quality: 85,
      clip: { x: 0, y: 0, width: 1280, height: 800 }, // Above-the-fold viewport shot
    });

    await browser.close();

    console.log(`[Screenshot] Captured: ${filename}`);
    return `/screenshots/${filename}`;

  } catch (err) {
    console.warn(`[Screenshot] Failed for ${url}: ${err.message}`);
    return null;
  }
}

module.exports = { captureScreenshot };
