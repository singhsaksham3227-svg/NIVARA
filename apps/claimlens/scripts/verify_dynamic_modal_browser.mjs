// =============================================================================
// Browser CDP Verification for Dynamic AI Model Discovery & Error Banner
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
  await new Promise((r) => setTimeout(r, 600));

  // Type invalid key using React native value setter
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const input = document.querySelector('.modal-content input[type="password"]');
        if (input) {
          const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          nativeSetter.call(input, 'gsk_invalid_test_key_xyz');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const fetchBtn = Array.from(document.querySelectorAll('.modal-content button')).find(b => b.textContent.includes('Fetch Models'));
        if (fetchBtn) fetchBtn.click();
      })()
    `
  });

  console.log('Triggered Fetch Models with real native input. Waiting for Groq API response...');
  await new Promise((r) => setTimeout(r, 2200));

  // Verify Error Banner with Groq 401 response
  const errorBannerCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.modal-content');
        const text = modal?.innerText || '';
        const hasUnableError = text.includes('Unable to retrieve available models');
        const has401 = text.includes('401') || text.includes('Invalid API Key');
        const hasReadyTag = text.includes('READY');
        return {
          hasUnableError,
          has401,
          hasReadyTag,
          displayedSnippet: text.substring(text.indexOf('Unable to retrieve available models'), text.indexOf('Unable to retrieve available models') + 200)
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Error Banner Inspection:', JSON.stringify(errorBannerCheck.result?.value, null, 2));

  // Close modal
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const closeBtn = document.querySelector('.card-header button');
        if (closeBtn) closeBtn.click();
      })()
    `
  });

  ws.close();
  process.exit(0);
}

run().catch(console.error);
