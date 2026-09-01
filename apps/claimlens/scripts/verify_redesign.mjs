async function run() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  if (!page) {
    console.error('Target page not found in 9222 targets:', pages);
    return;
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

  // Reload page
  await send('Page.reload');
  await new Promise((r) => setTimeout(r, 1200));

  // Inspect page content
  const pageInfo = await send('Runtime.evaluate', {
    expression: `
      (() => {
        return {
          title: document.title,
          h2: document.querySelector('h2')?.innerText,
          sidebarSections: Array.from(document.querySelectorAll('.sidebar-section-label')).map(el => el.textContent),
          kpiCards: Array.from(document.querySelectorAll('.stat-title')).map(el => el.textContent),
          topbar: document.querySelector('.app-topbar')?.innerText,
          hasAiModalTrigger: !!document.querySelector('.engine-status-box')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Dashboard Inspection:', JSON.stringify(pageInfo.result?.value, null, 2));

  // Test opening AI Settings Modal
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

  const modalInfo = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.modal-content');
        if (!modal) return { open: false };
        return {
          open: true,
          title: modal.querySelector('.card-header')?.innerText,
          hasApiKeyInput: !!modal.querySelector('input[type="password"]'),
          hasModeSelectors: modal.innerText.includes('REAL AI') && modal.innerText.includes('MOCK')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Modal Inspection:', JSON.stringify(modalInfo.result?.value, null, 2));

  // Close modal
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const closeBtn = document.querySelector('.modal-content button');
        if (closeBtn) closeBtn.click();
      })()
    `
  });

  ws.close();
  process.exit(0);
}

run().catch(console.error);
