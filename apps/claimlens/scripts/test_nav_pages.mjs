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

  async function clickNav(text) {
    await send('Runtime.evaluate', {
      expression: `
        (() => {
          const btns = Array.from(document.querySelectorAll('.nav-item'));
          const b = btns.find(btn => btn.innerText.toLowerCase().includes('${text.toLowerCase()}'));
          if (b) b.click();
        })()
      `
    });
    await new Promise((r) => setTimeout(r, 500));
  }

  // Test Product Intelligence
  await clickNav('Product Intelligence');
  const intelCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        return {
          h1: document.querySelector('h1')?.innerText,
          h2: document.querySelector('h2')?.innerText,
          hasEarlyRecall: text.includes('Early Recall Hazard Warning'),
          has4x: text.includes('4.0x') || text.includes('4.1x'),
          has8Point4: text.includes('8.4%') || text.includes('8.5%') || text.includes('8.6%')
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Product Intelligence Check:', intelCheck.result?.value);

  // Test Reports
  await clickNav('Reports');
  const reportsCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        return {
          h1: document.querySelector('h1')?.innerText,
          h2: document.querySelector('h2')?.innerText,
          hasRMA: text.includes('RETURN AUTHORIZATION') || text.includes('RMA'),
          hasFedEx: text.includes('FEDEX') || text.includes('FedEx'),
          hasAddress: text.includes('Depot') || text.includes('ClaimLens')
        };
      })()
    `,
    returnByValue: true
  });
  console.log('Reports Check:', reportsCheck.result?.value);

  ws.close();
  process.exit(0);
}

run().catch(console.error);
