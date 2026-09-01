async function run() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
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

  // Click Claims
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('.nav-item'));
        const b = btns.find(btn => btn.innerText.includes('Claims'));
        if (b) b.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 400));

  // Click first row in table
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const row = document.querySelector('tbody tr');
        if (row) row.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 500));

  const detailInfo = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const titles = Array.from(document.querySelectorAll('.card-title')).map(el => el.textContent.trim());
        const claimNum = Array.from(document.querySelectorAll('.mono')).find(el => el.textContent.includes('CLM-'))?.textContent;
        const text = document.body.innerText;
        return {
          claimNum,
          titles,
          hasRec: text.includes('REPAIR') || text.includes('REPLACE') || text.includes('DENY'),
          hasConfidence: text.includes('%'),
          hasTimeline: text.includes('Processing Audit Timeline'),
          hasEvidence: text.includes('Multi-Modal Evidence')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Claim Detail Info:', JSON.stringify(detailInfo.result?.value, null, 2));
  ws.close();
  process.exit(0);
}

run().catch(console.error);
