async function getClaims() {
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

  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const rows = Array.from(document.querySelectorAll('tbody tr')).map(r => r.innerText.replace(/\\n/g, ' '));
        return {
          h1: document.querySelector('h1')?.innerText,
          h2: document.querySelector('h2')?.innerText,
          rows
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Result:', JSON.stringify(result.result?.value, null, 2));
  ws.close();
  process.exit(0);
}

getClaims().catch(console.error);
