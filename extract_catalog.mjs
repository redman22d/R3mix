import * as cheerio from 'cheerio';

async function extractSexHdCatalog() {
  const catalog = [];
  const urls = [
    'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/',
    'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/2/',
    'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/3/',
    'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/4/',
    'https://web.archive.org/web/20231219035416/https://www.sexhd.pics/mobile/5/',
  ];

  for (let i = 0; i < urls.length; i++) {
    try {
      const res = await fetch(urls[i], {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000)
      });
      if (!res.ok) continue;
      const html = await res.text();
      const $ = cheerio.load(html);
      $('a:has(img)').each((_, el) => {
        const href = $(el).attr('href') || '';
        const img = $(el).find('img');
        const src = img.attr('src') || img.attr('data-src') || '';
        const alt = (img.attr('alt') || $(el).text() || '').trim();
        if (src && href) {
          catalog.push({ href, src, alt });
        }
      });
      console.log(`Page ${i + 1} loaded. Total so far: ${catalog.length}`);
    } catch (e) {
      console.log(`Page ${i + 1} err: ${e.message}`);
    }
  }

  console.log('Final extracted catalog count:', catalog.length);
}
extractSexHdCatalog();
