import fs from 'node:fs';

async function test() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  if (!page) {
    console.log('No page on 3000 found, list of pages:', pages);
    process.exit(1);
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));

  let id = 1;
  const callbacks = new Map();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && callbacks.has(msg.id)) {
      callbacks.get(msg.id)(msg.result);
      callbacks.delete(msg.id);
    }
  };

  function send(method, params = {}) {
    const myId = id++;
    return new Promise((resolve) => {
      callbacks.set(myId, resolve);
      ws.send(JSON.stringify({ id: myId, method, params }));
    });
  }

  // Click Dashboard
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('.nav-item'));
        const dashBtn = btns.find(b => b.textContent.includes('Dashboard'));
        if (dashBtn) dashBtn.click();
      })()
    `
  });

  await new Promise((r) => setTimeout(r, 400));

  const pageData = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const title = document.querySelector('.topbar-title')?.textContent;
        const statCards = Array.from(document.querySelectorAll('.stat-card')).map(c => ({
          title: c.querySelector('.stat-title')?.textContent,
          value: c.querySelector('.stat-value')?.textContent,
          sub: c.querySelector('.stat-sub')?.textContent
        }));
        return { title, statCards };
      })()
    `,
    returnByValue: true
  });

  console.log('Dashboard Data:', JSON.stringify(pageData.result?.value, null, 2));
  ws.close();
  process.exit(0);
}

test().catch((err) => {
  console.error(err);
  process.exit(1);
});
