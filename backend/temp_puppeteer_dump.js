const puppeteer = require('puppeteer');
(async () => {
  const url = 'https://adscientificindex.com/all-institutions-rankings/?ft_country=2&ft_sort_by=toplam_alinti_sayisi&page=1';
  const browser = await puppeteer.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--no-sandbox','--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36');
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await page.waitForTimeout(5000);
    const result = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll('a')).map(a => ({ text: a.textContent.trim().slice(0, 80), href: a.href }));
      const divs = Array.from(document.querySelectorAll('div')).map((div, idx) => ({ idx, className: div.className, id: div.id, text: div.textContent.trim().slice(0, 120) })).slice(0,150);
      return {
        title: document.title,
        htmlLength: document.documentElement.innerHTML.length,
        bodyLength: document.body.innerHTML.length,
        anchorCount: anchors.length,
        firstAnchors: anchors.slice(0, 80),
        divs: divs.slice(0, 80),
        mainText: document.body.innerText.slice(0, 2000)
      };
    });
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    await browser.close();
  }
})();