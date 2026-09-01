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

  // 1. Click Claims
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('.nav-item'));
        const target = btns.find(b => b.innerText.includes('Claims'));
        if (target) target.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 400));

  // Click first claim
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const row = document.querySelector('tbody tr');
        if (row) row.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 500));

  // Inspect Claim Detail Dossier
  const detailCheck = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const titles = Array.from(document.querySelectorAll('.card-title')).map(el => el.textContent.trim());
        const text = document.body.innerText;
        return {
          titles,
          hasAiAnalysisTag: text.includes('AI ANALYSIS:'),
          hasAiGeneratedTag: text.includes('AI-Generated'),
          hasDossier: text.includes('1. Customer & Product Technical Dossier'),
          hasOperatorActions: text.includes('Operator Actions'),
          hasOverrideAction: text.includes('Apply Mandatory Override')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Claim Detail Inspection:', JSON.stringify(detailCheck.result?.value, null, 2));

  // 2. Click New Claim
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('.nav-item'));
        const target = btns.find(b => b.innerText.includes('New Claim'));
        if (target) target.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 400));

  // Click "Evidence Conflict" scenario preset
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const presetBtn = btns.find(b => b.textContent.includes('Evidence Conflict'));
        if (presetBtn) presetBtn.click();
      })()
    `
  });
  await new Promise((r) => setTimeout(r, 300));

  // Submit Claim
  await send('Runtime.evaluate', {
    expression: `
      (() => {
        const submitBtn = document.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.click();
      })()
    `
  });

  console.log('Submitted claim with Evidence Conflict preset. Waiting for intake processing...');
  await new Promise((r) => setTimeout(r, 2400));

  // Verify created claim detail page
  const newClaimDetail = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const text = document.body.innerText;
        const claimNum = Array.from(document.querySelectorAll('.mono')).find(el => el.textContent.includes('CLM-'))?.textContent;
        return {
          claimNum,
          hasConflictFlag: text.includes('EVIDENCE CONFLICT') || text.includes('IN_REVIEW') || text.includes('PENDING OPERATOR'),
          hasCustomer: text.includes('Jordan Belfort'),
          isInReview: text.includes('IN_REVIEW') || text.includes('In Review')
        };
      })()
    `,
    returnByValue: true
  });

  console.log('Created Claim Result:', JSON.stringify(newClaimDetail.result?.value, null, 2));

  ws.close();
  process.exit(0);
}

run().catch(console.error);
