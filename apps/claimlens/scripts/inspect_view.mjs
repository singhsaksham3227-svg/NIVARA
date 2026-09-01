async function getPageWsUrl() {
  const res = await fetch('http://127.0.0.1:9222/json');
  const pages = await res.json();
  const page = pages.find((p) => p.type === 'page' && p.url.includes('3000'));
  return page.webSocketDebuggerUrl;
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((r) => (this.ws.onopen = r));
    this.ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.callbacks.has(msg.id)) {
        const { resolve, reject } = this.callbacks.get(msg.id);
        this.callbacks.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    };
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

  close() {
    this.ws.close();
  }
}

async function main() {
  const wsUrl = await getPageWsUrl();
  const cdp = new CDPClient(wsUrl);
  await cdp.connect();

  const currentView = await cdp.eval(`
    (() => {
      return {
        h1: document.querySelector('h1')?.innerText,
        navItems: Array.from(document.querySelectorAll('.nav-item')).map(n => ({
          text: n.innerText.replace(/\\n/g, ' '),
          active: n.classList.contains('active')
        })),
        statCards: Array.from(document.querySelectorAll('.stat-card')).map(c => ({
          title: c.querySelector('.stat-title')?.innerText,
          val: c.querySelector('.stat-value')?.innerText,
          sub: c.querySelector('.stat-sub')?.innerText
        })),
        headings: Array.from(document.querySelectorAll('h2, h3')).map(h => h.innerText)
      };
    })()
  `);

  console.log('Current View in Browser:', JSON.stringify(currentView, null, 2));
  cdp.close();
  process.exit(0);
}

main().catch(console.error);
