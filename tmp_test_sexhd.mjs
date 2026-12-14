async function testWebProxies() {
  const target = 'https://sexhd.pics/mobile/';
  const proxies = [
    { name: 'allorigins', url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent(target) },
    { name: 'codetabs', url: 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(target) },
    { name: 'corsproxy.io', url: 'https://corsproxy.io/?' + encodeURIComponent(target) },
    { name: 'cors-anywhere-herokufree', url: 'https://cors-anywhere.herokuapp.com/' + target },
    { name: 'htmlpasta', url: 'https://www.htmlpasta.com/' },
    { name: 'jina.ai', url: 'https://r.jina.ai/' + target }
  ];

  for (const p of proxies) {
    try {
      console.log('Testing proxy:', p.name);
      const res = await fetch(p.url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000)
      });
      console.log(p.name, '=> Status:', res.status);
      const text = await res.text();
      console.log(p.name, '=> Len:', text.length, 'Preview:', text.slice(0, 100).replace(/\s+/g, ' '));
      if (res.status === 200 && !text.includes('1005') && !text.includes('Cloudflare') && text.length > 500) {
        console.log('*** FOUND WORKING PROXY:', p.name, '***');
      }
    } catch (e) {
      console.log(p.name, '=> Error:', e.message);
    }
  }
}

testWebProxies();
