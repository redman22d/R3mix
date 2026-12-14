import * as cheerio from 'cheerio';

async function testDDG() {
  const query = 'site:sexhd.pics bikini';
  const url = 'https://html.duckduckgo.com/html/?q=' + encodeURIComponent(query);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept': 'text/html',
      'Accept-Language': 'en-US,en;q=0.9'
    }
  });
  console.log('Status:', res.status);
  const text = await res.text();
  const $ = cheerio.load(text);
  const results = [];
  $('.result__body').each((i, el) => {
    const a = $(el).find('.result__title a');
    const title = a.text().trim();
    let href = a.attr('href') || '';
    if (href.includes('uddg=')) {
      const match = href.match(/uddg=([^&]+)/);
      if (match) href = decodeURIComponent(match[1]);
    }
    const snippet = $(el).find('.result__snippet').text().trim();
    results.push({ title, href, snippet });
  });
  console.log('DDG results count:', results.length);
  console.log('Sample results:', JSON.stringify(results.slice(0, 5), null, 2));
}

testDDG();
