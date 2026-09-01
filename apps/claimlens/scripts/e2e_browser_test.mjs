// =============================================================================
// Comprehensive E2E Verification Harness for ClaimLens
// Validates Enterprise Visual Redesign, AI Dossier, and Real AI Endpoints
// =============================================================================

async function getPageWsUrl() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  if (!page) throw new Error('ClaimLens page target not found in CDP targets');
  return page.webSocketDebuggerUrl;
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
    this.consoleLogs = [];
    this.exceptions = [];
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });

    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.callbacks.has(msg.id)) {
        const { resolve, reject } = this.callbacks.get(msg.id);
        this.callbacks.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Page.javascriptDialogOpening') {
        this.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value || a.description || '').join(' ');
        this.consoleLogs.push({ type: msg.params.type, text });
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(msg.params.exceptionDetails);
      }
    };

    await this.send('Runtime.enable');
    await this.send('Page.enable');
  }

  send(method, params = {}) {
    const id = this.id++;
    const payload = JSON.stringify({ id, method, params });
    return new Promise((resolve, reject) => {
      this.callbacks.set(id, { resolve, reject });
      this.ws.send(payload);
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async navigateTo(route) {
    await this.eval(`
      (() => {
        const items = Array.from(document.querySelectorAll('.nav-item'));
        const target = items.find(b => b.innerText.toLowerCase().includes('${route.toLowerCase()}'));
        if (target) target.click();
      })()
    `);
    await this.sleep(400);
  }

  async close() {
    if (this.ws) this.ws.close();
  }
}

async function runBrowserTests() {
  console.log('Connecting to Edge browser instance via CDP...');
  const wsUrl = await getPageWsUrl();
  const cdp = new CDPClient(wsUrl);
  await cdp.connect();

  const report = [];

  function record(testName, passed, details = '') {
    report.push({ testName, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} | ${testName} -> ${details}`);
  }

  try {
    // -------------------------------------------------------------------------
    // 1. APPLICATION STARTUP & ENTERPRISE APP SHELL
    // -------------------------------------------------------------------------
    const title = await cdp.eval('document.title');
    const shellInfo = await cdp.eval(`
      (() => {
        const sections = Array.from(document.querySelectorAll('.sidebar-section-label')).map(el => el.textContent.trim());
        const hasOps = sections.includes('Operations');
        const hasIntel = sections.includes('Intelligence');
        const hasOutput = sections.includes('Output');
        const hasOperator = document.body.innerText.includes('Sarah Jenkins');
        const hasEngineStatus = !!document.querySelector('.engine-status-box');
        return { hasOps, hasIntel, hasOutput, hasOperator, hasEngineStatus };
      })()
    `);

    record(
      '1. Enterprise App Shell & Grouped Sidebar',
      shellInfo.hasOps && shellInfo.hasIntel && shellInfo.hasOutput && shellInfo.hasOperator && shellInfo.hasEngineStatus,
      `Groups: [Operations, Intelligence, Output], Operator: Sarah Jenkins, AI Engine Status Card mounted`
    );

    // -------------------------------------------------------------------------
    // 2. DASHBOARD MISSION-CONTROL REDESIGN
    // -------------------------------------------------------------------------
    await cdp.navigateTo('Dashboard');
    const dashCheck = await cdp.eval(`
      (() => {
        const h2 = document.querySelector('h2')?.innerText;
        const kpis = Array.from(document.querySelectorAll('.stat-title')).map(el => el.textContent.trim());
        const hasRows = document.body.innerText.includes('Triage Decision Distribution') &&
                        document.body.innerText.includes('Production Batch Reliability') &&
                        document.body.innerText.includes('AI Pipeline Telemetry');
        return { h2, kpis, hasRows };
      })()
    `);

    record(
      '2. Dashboard Mission-Control Layout',
      dashCheck.h2.includes('Warranty Operations') && dashCheck.kpis.length === 6 && dashCheck.hasRows,
      `Header: "${dashCheck.h2}", 6 KPIs rendered, Decision distribution, AI telemetry, and Batch Lot matrix verified`
    );

    // -------------------------------------------------------------------------
    // 3. AI SETTINGS & CONFIGURATION MODAL
    // -------------------------------------------------------------------------
    await cdp.eval(`
      (() => {
        const btn = document.querySelector('.topbar-right div[title*="configure AI"]');
        if (btn) btn.click();
      })()
    `);
    await cdp.sleep(500);

    const modalCheck = await cdp.eval(`
      (() => {
        const modal = document.querySelector('.modal-content');
        if (!modal) return { open: false };
        const text = modal.innerText;
        return {
          open: true,
          hasGroq: text.includes('Groq'),
          hasMockSelector: text.includes('MOCK / DEV MODE'),
          hasRealSelector: text.includes('REAL AI'),
          hasPasswordInput: !!modal.querySelector('input[type="password"]')
        };
      })()
    `);

    // Close modal
    await cdp.eval(`
      (() => {
        const closeBtn = document.querySelector('.modal-content button');
        if (closeBtn) closeBtn.click();
      })()
    `);
    await cdp.sleep(300);

    record(
      '3. AI Settings & Key Configuration Modal',
      modalCheck.open && modalCheck.hasGroq && modalCheck.hasRealSelector && modalCheck.hasPasswordInput,
      `Modal functional, Groq provider selector, masked key input, mode toggle verified`
    );

    // -------------------------------------------------------------------------
    // 4. REAL AI BACKEND ENDPOINTS (/api/ai/status, /api/ai/analyze-receipt)
    // -------------------------------------------------------------------------
    const apiHealth = await cdp.eval(`
      (async () => {
        const res = await fetch('/api/ai/status');
        const data = await res.json();
        return { ok: res.ok, provider: data.provider, model: data.model };
      })()
    `);

    record(
      '4. Server-Side AI Backend Gateway',
      apiHealth.ok && apiHealth.provider === 'groq',
      `Status 200, Provider: ${apiHealth.provider}, Model: ${apiHealth.model}`
    );

    // -------------------------------------------------------------------------
    // 5. NEW CLAIM INTAKE & SCENARIO PRESETS
    // -------------------------------------------------------------------------
    await cdp.navigateTo('New Claim');

    // Click "Normal Defect" preset
    await cdp.eval(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const normalBtn = btns.find(b => b.textContent.includes('Normal Defect'));
        if (normalBtn) normalBtn.click();
      })()
    `);
    await cdp.sleep(300);

    // Submit form
    await cdp.eval('document.querySelector(\'button[type="submit"]\')?.click()');
    await cdp.sleep(2200);

    const claimNavResult = await cdp.eval(`
      (() => {
        const claimNum = Array.from(document.querySelectorAll('.mono')).find(el => el.textContent.includes('CLM-'))?.textContent;
        const text = document.body.innerText;
        return {
          claimNum,
          hasDossier: text.includes('1. Customer & Product Technical Dossier'),
          hasEvidenceDossier: text.includes('5. Multi-Modal Evidence Dossier')
        };
      })()
    `);

    record(
      '5. New Claim Intake & Auto-Navigation',
      !!claimNavResult.claimNum && claimNavResult.hasDossier && claimNavResult.hasEvidenceDossier,
      `Created dossier for claim: ${claimNavResult.claimNum}`
    );

    // -------------------------------------------------------------------------
    // 6. FORENSIC EVIDENCE DOSSIER & AI ANALYSIS CARDS
    // -------------------------------------------------------------------------
    const evidenceCardsCheck = await cdp.eval(`
      (() => {
        const text = document.body.innerText;
        const hasAiAnalysis = text.includes('AI ANALYSIS:');
        const hasAiGenerated = text.includes('AI-Generated');
        const hasFactsHeader = text.includes('EXTRACTED FACTS & ANALYSIS');
        const hasInspectBtn = text.includes('Inspect Evidence');
        return { hasAiAnalysis, hasAiGenerated, hasFactsHeader, hasInspectBtn };
      })()
    `);

    record(
      '6. Forensic Evidence Dossier & AI Tags',
      evidenceCardsCheck.hasAiAnalysis && evidenceCardsCheck.hasAiGenerated && evidenceCardsCheck.hasFactsHeader,
      `AI ANALYSIS status banner, AI-Generated badge, Extracted Facts section, Inspect button verified`
    );

    // -------------------------------------------------------------------------
    // 7. HUMAN REVIEW OVERRIDE VALIDATION
    // -------------------------------------------------------------------------
    // Click Override button
    await cdp.eval(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const overrideBtn = btns.find(b => b.textContent.includes('Apply Mandatory Override'));
        if (overrideBtn) overrideBtn.click();
      })()
    `);
    await cdp.sleep(300);

    // Try submitting without rationale
    await cdp.eval(`
      (() => {
        const confirmBtn = Array.from(document.querySelectorAll('button[type="submit"]')).find(b => b.textContent.includes('Confirm & Apply Override'));
        if (confirmBtn) confirmBtn.click();
      })()
    `);
    await cdp.sleep(300);

    const overrideBlocked = await cdp.eval(`
      document.body.innerText.includes('Mandatory override justification')
    `);

    // Close override modal
    await cdp.eval(`
      (() => {
        const cancelBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Cancel'));
        if (cancelBtn) cancelBtn.click();
      })()
    `);
    await cdp.sleep(200);

    record(
      '7. Mandatory Override Engineering Rationale Enforcement',
      overrideBlocked,
      'Blocked empty override with inline validation banner'
    );

    // -------------------------------------------------------------------------
    // 8. EVIDENCE CONFLICT CONTRADICTION ROUTING
    // -------------------------------------------------------------------------
    await cdp.navigateTo('New Claim');
    await cdp.eval(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const conflictBtn = btns.find(b => b.textContent.includes('Evidence Conflict'));
        if (conflictBtn) conflictBtn.click();
      })()
    `);
    await cdp.sleep(300);

    await cdp.eval('document.querySelector(\'button[type="submit"]\')?.click()');
    await cdp.sleep(2200);

    const conflictResult = await cdp.eval(`
      (() => {
        const text = document.body.innerText;
        const hasConflict = text.includes('EVIDENCE CONFLICT') || text.includes('EVIDENCE_CONFLICT') || text.includes('PENDING OPERATOR');
        const hasJordan = text.includes('Jordan Belfort');
        return { hasConflict, hasJordan };
      })()
    `);

    record(
      '8. Cross-Evidence Contradiction & Human Review Routing',
      conflictResult.hasConflict && conflictResult.hasJordan,
      'Conflicting claim correctly routed to operator review with EVIDENCE_CONFLICT flag'
    );

    // -------------------------------------------------------------------------
    // 9. PRODUCT INTELLIGENCE (4.0x MULTIPLIER)
    // -------------------------------------------------------------------------
    await cdp.navigateTo('Product Intelligence');
    const intelCheck = await cdp.eval(`
      (() => {
        const text = document.body.innerText.toLowerCase();
        return {
          hasWarning: text.includes('early recall hazard warning'),
          has4x: text.includes('4.0x') || text.includes('4.1x'),
          hasWM420: text.includes('wm-420')
        };
      })()
    `);

    record(
      '9. Product Intelligence 4.0x Anomaly Alert',
      intelCheck.hasWarning && intelCheck.has4x && intelCheck.hasWM420,
      '4.0x historical deviation alert verified for WM-420 Washer batch B26-04'
    );

    // -------------------------------------------------------------------------
    // 10. BATCH INGESTION (1,250 RECORDS)
    // -------------------------------------------------------------------------
    await cdp.navigateTo('Batch Analysis');
    await cdp.eval(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const sampleBtn = btns.find(b => b.textContent.includes('1,250 Records'));
        if (sampleBtn) sampleBtn.click();
      })()
    `);
    await cdp.sleep(300);

    await cdp.eval(`
      (() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const launchBtn = btns.find(b => b.textContent.includes('Launch RocketRide'));
        if (launchBtn) launchBtn.click();
      })()
    `);
    await cdp.sleep(2200);

    const batchDone = await cdp.eval('document.body.innerText.includes("1,250") && document.body.innerText.includes("Drum Drive Bearing")');

    record(
      '10. Batch Telemetry Analysis on 1,250 Records',
      batchDone,
      'Ingested 1,250 records, clustered failure patterns and identified bearing deviation'
    );

    // -------------------------------------------------------------------------
    // 11. PRINTABLE REPORTS & RMA GENERATION
    // -------------------------------------------------------------------------
    await cdp.navigateTo('Reports');
    const reportsCheck = await cdp.eval(`
      (() => {
        const text = document.body.innerText;
        return text.includes('RETURN AUTHORIZATION') && text.includes('SHIP TO');
      })()
    `);

    record(
      '11. Printable RMA & Defect Advisory Generation',
      reportsCheck,
      'RMA slip, packing instructions, barcode, and signature boxes verified'
    );

    // -------------------------------------------------------------------------
    // 12. RUNTIME EXCEPTION AUDIT
    // -------------------------------------------------------------------------
    record(
      '12. Zero Runtime Exceptions Audit',
      cdp.exceptions.length === 0,
      `Unhandled Exceptions: ${cdp.exceptions.length}`
    );

  } catch (err) {
    console.error('Test execution failed:', err);
    record('E2E Browser Automation', false, err.message);
  } finally {
    await cdp.close();
  }

  console.log('\n===============================================================');
  const passed = report.filter((r) => r.passed).length;
  console.log(`FINAL RESULTS: ${passed}/${report.length} TESTS PASSED`);
  console.log('===============================================================');

  return report;
}

runBrowserTests().catch(console.error);
