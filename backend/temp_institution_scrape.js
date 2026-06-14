const axios = require('axios');
const fs = require('fs');
(async () => {
  try {
    const url = 'https://adscientificindex.com/all-institutions-rankings/?ft_country=2&ft_sort_by=toplam_alinti_sayisi&page=1';
    const res = await axios.get(url, {
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
        Accept: 'text/html',
      },
    });
    const html = res.data;
    const idx = html.indexOf('<table');
    console.log('TABLE START INDEX', idx);
    if (idx >= 0) {
      console.log(html.slice(idx, idx + 4000));
    } else {
      console.log('No table found in HTML.');
    }
  } catch (err) {
    console.error(err.response ? err.response.status : err.message);
  }
})();
