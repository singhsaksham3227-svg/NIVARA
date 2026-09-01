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

  // Go to Reports
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('.nav-item'));
        const b = btns.find(btn => btn.innerText.includes('Reports'));
        if (b) b.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 400));

  // Find all buttons on page
  const buttonsOnPage = await send('Runtime.evaluate', {
    expression: `
      Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim())
    `,
    returnByValue: true
  });
  console.log('Buttons on Reports page:', buttonsOnPage.result?.value);

  // Click Product Defect Report button
  const clickRes = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const btn = btns.find(b => b.innerText.includes('Product Defect Report'));
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      })()
    `,
    returnByValue: true
  });
  console.log('Clicked defect button:', clickRes.result?.value);

  await new Promise((r) => setTimeout(r, 400));

  const textAfter = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        return {
          hasAdvisory: text.includes('ENGINEERING PRODUCT DEFECT ADVISORY'),
          hasRecall: text.includes('TARGETED_RECALL'),
          hasGruber: text.includes('Hans Gruber'),
          snippet: text.substring(0, 600)
        };
      })()
    `,
    returnByValue: true
  });
  console.log('After Defect click:', textAfter.result?.value);

  // Now click Claim Decision Summary button
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const btn = btns.find(b => b.innerText.includes('Claim Decision Summary'));
        if (btn) btn.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 400));

  const textSummary = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        return {
          hasSummaryHeader: text.includes('WARRANTY CLAIM DECISION SUMMARY'),
          hasRecommendation: text.includes('DECISION RECOMMENDATION')
        };
      })()
    `,
    returnByValue: true
  });
  console.log('After Decision Summary click:', textSummary.result?.value);

  ws.close();
  process.exit(0);
}

run().catch(console.error);
