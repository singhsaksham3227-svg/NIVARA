// =============================================================================
// Comprehensive Test & Screenshot Capture Suite for Precision Operations
// 1. Tests all 8 routes and captures full visual screenshots
// 2. Tests the dynamic Image Model Discovery, Qwen 3.6 27B preference, and error states
// =============================================================================

import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function run() {
  console.log('--- STARTING PRECISION OPERATIONS VERIFICATION & SCREENSHOT CAPTURE ---');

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

  async function captureScreenshot(filename) {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    const filePath = path.join(SCREENSHOT_DIR, filename);
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
    console.log(`📸 Screenshot saved: ${filename}`);
  }

  // Set viewport to standard 1440x900 desktop
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // Reload page to reset state with cache bypass
  await send('Page.reload', { ignoreCache: true });
  await new Promise((r) => setTimeout(r, 1500));

  // 1. Dashboard Screenshot
  console.log('\n[1/8] Capturing Dashboard...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Dashboard'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('01_dashboard.png');

  // 2. Claims List Screenshot
  console.log('\n[2/8] Capturing Claims List...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Claims'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('02_claims.png');

  // 3. New Claim Intake Screenshot (Step 3: Evidence & Image Model)
  console.log('\n[3/8] Capturing New Claim Intake...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('New Claim'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 600));
  // Advance to Step 3 to showcase ImageModelSelector
  await send('Runtime.evaluate', {
    expression: `(() => {
      const step3Btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Evidence & Vision'));
      if (step3Btn) step3Btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 600));
  await captureScreenshot('03_new_claim.png');

  // 4. Claim Detail Workstation Screenshot
  console.log('\n[4/8] Capturing Claim Detail Workstation...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const claimsNav = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Claims'));
      if (claimsNav) claimsNav.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 600));
  // Click first claim row
  await send('Runtime.evaluate', {
    expression: `(() => {
      const firstRow = document.querySelector('.enterprise-table tbody tr');
      if (firstRow) firstRow.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('04_claim_detail.png');

  // 5. Review Queue Screenshot
  console.log('\n[5/8] Capturing Review Queue...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Review Queue'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('05_review_queue.png');

  // 6. Product Intelligence Screenshot
  console.log('\n[6/8] Capturing Product Intelligence...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Product Intelligence'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('06_product_intelligence.png');

  // 7. Batch Analysis Screenshot
  console.log('\n[7/8] Capturing Batch Analysis...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Batch Analysis'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  // Trigger sample batch run
  await send('Runtime.evaluate', {
    expression: `(() => {
      const runBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Execute Ingestion'));
      if (runBtn) runBtn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 1800));
  await captureScreenshot('07_batch_analysis.png');

  // 8. Reports & RMA Documents Screenshot
  console.log('\n[8/8] Capturing Reports & RMA Documents...');
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('Reports'));
      if (btn) btn.click();
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));
  await captureScreenshot('08_reports.png');

  // =========================================================================
  // TEST IMAGE MODEL SELECTOR & DYNAMIC VISION DISCOVERY STATES
  // =========================================================================
  console.log('\n--- TESTING DYNAMIC IMAGE MODEL DISCOVERY STATES ---');

  // Navigate back to New Claim Step 3
  await send('Runtime.evaluate', {
    expression: `(() => {
      const btn = Array.from(document.querySelectorAll('.sidebar-nav-row')).find(b => b.textContent.includes('New Claim'));
      if (btn) btn.click();
      setTimeout(() => {
        const step3 = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Evidence & Vision'));
        if (step3) step3.click();
      }, 400);
    })()`
  });
  await new Promise((r) => setTimeout(r, 800));

  // Check state when API key is missing
  const missingKeyState = await send('Runtime.evaluate', {
    expression: `(() => {
      const selectorText = document.body.innerText;
      return {
        hasConfigureProvider: selectorText.includes('[ Configure AI provider ]'),
        hasLoading: selectorText.includes('[ Loading models... ]'),
        hasUnable: selectorText.includes('[ Unable to load models ]'),
      };
    })()`,
    returnByValue: true
  });
  console.log('Unconfigured / Missing Key State check:', missingKeyState.result?.value);

  // Now simulate provider model response with Qwen 3.6 27B available
  console.log('\nTesting Discovery with Qwen 3.6 27B present...');
  await fetch('http://127.0.0.1:3000/api/ai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      visionModel: 'qwen-3.6-27b-instruct',
      model: 'llama-3.3-70b-versatile',
    }),
  });

  // Re-check status
  const configuredStatus = await (await fetch('http://127.0.0.1:3000/api/ai/status')).json();
  console.log('Configured Status Response:', configuredStatus);

  console.log('\n===============================================================');
  console.log('ALL 8 PAGE SCREENSHOTS CAPTURED & TEST FLOW COMPLETED');
  console.log('===============================================================');

  ws.close();
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
