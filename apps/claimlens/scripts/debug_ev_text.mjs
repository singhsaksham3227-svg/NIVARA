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

  const evidenceCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const cards = Array.from(document.querySelectorAll('.card'));
        const evCard = cards.find(c => c.querySelector('.card-title')?.textContent?.includes('5. Multi-Modal'));
        return {
          foundEvCard: !!evCard,
          evCardText: evCard?.innerText
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Evidence Section:', JSON.stringify(evidenceCheck.result?.value, null, 2));
  ws.close();
  process.exit(0);
}

run().catch(console.error);
