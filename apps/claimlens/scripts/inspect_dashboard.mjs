import assert from 'node:assert';

async function check() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));

  let id = 1;
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      ws.onmessage = (e) => resolve(JSON.parse(e.data));
      ws.send(JSON.stringify({ id: id++, method, params }));
    });
  }

  // Go to dashboard
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btn = Array.from(document.querySelectorAll('.nav-item')).find(b => b.innerText.includes('Dashboard'));
        if (btn) btn.click();
      })()
    `
  });

  await new Promise((r) => setTimeout(r, 400));

  const cards = await send('Runtime.evaluate', {
    expression: `
      (() => {
        return Array.from(document.querySelectorAll('.stat-card')).map(c => ({
          html: c.innerHTML,
          title: c.querySelector('.stat-title')?.textContent,
          value: c.querySelector('.stat-value')?.textContent
        }));
      })()
    `,
    returnByValue: true
  });

  console.log('Cards parsed:', JSON.stringify(cards.result?.value, null, 2));
  ws.close();
}

check().catch(console.error);
