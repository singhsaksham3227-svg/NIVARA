// =============================================================================
// Browser CDP Verification for Dynamic Model Population & Selection
// =============================================================================

async function run() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  if (!page) throw new Error('Target page not found in 9222 targets');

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

  // Configure simulated discovery models in backend session
  await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'discovered-reasoning-model-v1',
      visionModel: 'discovered-vision-model-v1',
    }),
  });

  // Reload page
  await send('Page.reload');
  await new Promise((r) => setTimeout(r, 1200));

  // Open AI Settings Modal
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const topbarPill = document.querySelector('.topbar-right div[title*="configure AI"]');
        if (topbarPill) topbarPill.click();
        else {
          const configBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Configure'));
          if (configBtn) configBtn.click();
        }
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 500));

  // Check Dashboard Telemetry
  const telemetryCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.modal-content');
        return {
          isOpen: !!modal,
          hasDiscoveredVision: modal?.innerText.includes('discovered-vision-model-v1'),
          hasDiscoveredReasoning: modal?.innerText.includes('discovered-reasoning-model-v1')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Dynamic Model Inspection:', JSON.stringify(telemetryCheck.result?.value, null, 2));

  // Close modal
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const closeBtn = document.querySelector('.card-header button');
        if (closeBtn) closeBtn.click();
      })()
    `
  });

  // Reset to unconfigured
  await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey: '' }),
  });

  ws.close();
  process.exit(0);
}

run().catch(console.error);
