import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

export function findBrowserExecutable() {
  const candidates = [];
  if (process.env.E2E_BROWSER_PATH) {
    candidates.push(process.env.E2E_BROWSER_PATH);
  }

  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const msPlaywrightDir = path.join(localAppData, 'ms-playwright');
  if (fs.existsSync(msPlaywrightDir)) {
    const entries = fs.readdirSync(msPlaywrightDir).sort().reverse();
    for (const entry of entries) {
      if (entry.startsWith('chromium-')) {
        candidates.push(path.join(msPlaywrightDir, entry, 'chrome-win64', 'chrome.exe'));
        candidates.push(path.join(msPlaywrightDir, entry, 'chrome-linux', 'chrome'));
      }
      if (entry.startsWith('chromium_headless_shell-')) {
        candidates.push(
          path.join(msPlaywrightDir, entry, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe')
        );
      }
    }
  }

  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  );

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`No Chromium/Chrome/Edge executable found. Checked: ${candidates.join(', ')}`);
}

const KEY_CODES = {
  Tab: { keyCode: 9, code: 'Tab', key: 'Tab' },
  Enter: { keyCode: 13, code: 'Enter', key: 'Enter' },
  Escape: { keyCode: 27, code: 'Escape', key: 'Escape' },
  Space: { keyCode: 32, code: 'Space', key: ' ' },
  ArrowUp: { keyCode: 38, code: 'ArrowUp', key: 'ArrowUp' },
  ArrowDown: { keyCode: 40, code: 'ArrowDown', key: 'ArrowDown' },
  Backspace: { keyCode: 8, code: 'Backspace', key: 'Backspace' },
};

const DOM_HELPERS_SOURCE = `
window.__haqTest = {
  isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  },
  getAccessibleName(el) {
    if (!el) return '';
    const ariaLabel = el.getAttribute('aria-label');
    if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy.split(/\\s+/).map(id => document.getElementById(id)?.innerText || '').join(' ').trim();
      if (text) return text;
    }
    if (el.id) {
      const lbl = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (lbl && lbl.innerText.trim()) return lbl.innerText.trim();
    }
    const parentLabel = el.closest('label');
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll('input,select,textarea').forEach(n => n.remove());
      const t = (clone.textContent || '').trim();
      if (t) return t;
    }
    if (el.getAttribute('title')) return el.getAttribute('title').trim();
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      if (el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();
    }
    const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt');
    if (imgAlt && imgAlt.trim()) return imgAlt.trim();
    return (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
  },
  queryRole(role, root = document) {
    const selectors = {
      button: 'button, [role="button"], input[type="submit"], input[type="button"]',
      tab: '[role="tab"]',
      tablist: '[role="tablist"]',
      navigation: 'nav, [role="navigation"]',
      link: 'a[href], [role="link"]',
      textbox: 'textarea, input:not([type]), input[type="text"], input[type="search"], input[type="date"], [role="textbox"]',
      combobox: 'select, [role="combobox"]',
      dialog: '[role="dialog"]',
      alert: '[role="alert"]',
      status: '[role="status"]',
      heading: 'h1, h2, h3, h4, h5, h6, [role="heading"]',
      main: 'main, [role="main"]',
    };
    const sel = selectors[role];
    if (!sel) return [];
    return Array.from(root.querySelectorAll(sel)).filter(el => this.isVisible(el));
  },
  matchName(el, patternStr, flags) {
    if (!patternStr) return true;
    const re = new RegExp(patternStr, flags || 'i');
    const name = this.getAccessibleName(el);
    if (re.test(name)) return true;
    const txt = (el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
    return re.test(txt);
  },
  find(role, patternStr, flags = 'i', rootSelector = null, index = 0) {
    const root = rootSelector ? document.querySelector(rootSelector) : document;
    if (!root) return null;
    const list = this.queryRole(role, root).filter(el => this.matchName(el, patternStr, flags));
    return list[index] || null;
  },
  setNativeValue(el, value) {
    if (!el) throw new Error('Element not found for setNativeValue');
    el.focus();
    const proto =
      el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : el.tagName === 'SELECT'
          ? HTMLSelectElement.prototype
          : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
};
`;

export class CdpPage {
  constructor({ ws, proc, userDataDir }) {
    this.ws = ws;
    this.proc = proc;
    this.userDataDir = userDataDir;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.errors = [];
    this.consoleErrors = [];
    this.fetchMockHandler = null;
    this.capturedRequests = [];
    this._closed = false;

    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) {
            entry.reject(new Error(`CDP ${entry.method}: ${msg.error.message} (${msg.error.code})`));
          } else {
            entry.resolve(msg.result);
          }
        }
        return;
      }
      if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) {
          for (const fn of set) {
            try {
              fn(msg.params);
            } catch {
              // ignore listener errors
            }
          }
        }
      }
    });

    ws.addEventListener('close', () => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error(`CDP socket closed during ${entry.method}`));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}, timeoutMs = 15000) {
    if (this._closed || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP WebSocket not open when calling ${method}`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout after ${timeoutMs}ms: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) {
      this.listeners.set(method, new Set());
    }
    this.listeners.get(method).add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }

  async init() {
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
    await this.send('DOM.enable');
    await this.addInitScript(DOM_HELPERS_SOURCE);

    this.on('Runtime.exceptionThrown', (params) => {
      const desc =
        params?.exceptionDetails?.exception?.description ||
        params?.exceptionDetails?.text ||
        'Unknown runtime exception';
      this.errors.push(desc);
    });

    this.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(text);
      }
    });

    this.on('Fetch.requestPaused', async (params) => {
      const reqInfo = {
        url: params.request.url,
        method: params.request.method,
        headers: params.request.headers,
        postData: params.request.postData,
      };
      this.capturedRequests.push(reqInfo);

      try {
        if (this.fetchMockHandler) {
          const mock = await this.fetchMockHandler(reqInfo);
          if (mock) {
            const headersArr = Object.entries({
              'Content-Type': 'application/json',
              ...(mock.headers || {}),
            }).map(([name, value]) => ({ name, value: String(value) }));
            const rawBody =
              typeof mock.body === 'string' ? mock.body : JSON.stringify(mock.body ?? {});
            await this.send('Fetch.fulfillRequest', {
              requestId: params.requestId,
              responseCode: mock.status ?? 200,
              responseHeaders: headersArr,
              body: Buffer.from(rawBody, 'utf8').toString('base64'),
            });
            return;
          }
        }
        await this.send('Fetch.continueRequest', { requestId: params.requestId });
      } catch {
        // Request may already be aborted/navigated away
      }
    });
  }

  async addInitScript(source) {
    const res = await this.send('Page.addScriptToEvaluateOnNewDocument', { source });
    return res.identifier;
  }

  async removeInitScript(identifier) {
    if (identifier) {
      await this.send('Page.removeScriptToEvaluateOnNewDocument', { identifier }).catch(() => {});
    }
  }

  async enableRequestInterception(handler = null) {
    this.capturedRequests = [];
    this.fetchMockHandler = handler;
    await this.send('Fetch.enable', {
      patterns: [{ urlPattern: '*', requestStage: 'Request' }],
    });
  }

  async disableRequestInterception() {
    this.fetchMockHandler = null;
    await this.send('Fetch.disable').catch(() => {});
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 480,
    });
  }

  async setOffline(offline) {
    await this.send('Network.emulateNetworkConditions', {
      offline: Boolean(offline),
      latency: 0,
      downloadThroughput: offline ? 0 : -1,
      uploadThroughput: offline ? 0 : -1,
    });
    await this.eval(
      (isOff) => {
        window.dispatchEvent(new Event(isOff ? 'offline' : 'online'));
      },
      Boolean(offline)
    );
  }

  async goto(url) {
    this.errors = [];
    const loaded = new Promise((resolve) => {
      const off = this.on('Page.loadEventFired', () => {
        off();
        resolve();
      });
      setTimeout(() => {
        off();
        resolve();
      }, 10000);
    });
    await this.send('Page.navigate', { url });
    await loaded;
    await this.waitFor(
      () =>
        document.readyState === 'complete' &&
        Boolean(window.__haqTest) &&
        (document.getElementById('root')?.innerHTML.length || 0) > 20,
      { timeout: 12000, message: `App failed to render at ${url}` }
    );
  }

  async reload() {
    const loaded = new Promise((resolve) => {
      const off = this.on('Page.loadEventFired', () => {
        off();
        resolve();
      });
      setTimeout(() => {
        off();
        resolve();
      }, 10000);
    });
    await this.send('Page.reload', { ignoreCache: true });
    await loaded;
    await this.waitFor(
      () =>
        document.readyState === 'complete' &&
        Boolean(window.__haqTest) &&
        (document.getElementById('root')?.innerHTML.length || 0) > 20,
      { timeout: 12000, message: 'App failed to re-render after reload' }
    );
  }

  async eval(fn, ...args) {
    const serializedArgs = args.map((a) => JSON.stringify(a)).join(',');
    const expr = `(${fn.toString()})(${serializedArgs})`;
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const msg =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        'Evaluation failed';
      throw new Error(`Browser eval error: ${msg}`);
    }
    return res.result?.value;
  }

  async waitFor(fn, { timeout = 12000, interval = 100, message = 'Timed out waiting' } = {}, ...args) {
    const start = Date.now();
    let lastErr = null;
    while (Date.now() - start < timeout) {
      try {
        const val = await this.eval(fn, ...args);
        if (val) return val;
      } catch (err) {
        lastErr = err;
      }
      await new Promise((r) => setTimeout(r, interval));
    }
    throw new Error(`${message}${lastErr ? ` (${lastErr.message})` : ''}`);
  }

  async sleep(ms) {
    await new Promise((r) => setTimeout(r, ms));
  }

  async clickRole(role, pattern, { flags = 'i', rootSelector = null, index = 0 } = {}) {
    const pStr = pattern instanceof RegExp ? pattern.source : pattern;
    const pFlags = pattern instanceof RegExp ? pattern.flags : flags;
    const clicked = await this.waitFor(
      (r, p, f, rootSel, idx) => {
        const el = window.__haqTest.find(r, p, f, rootSel, idx);
        if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        el.focus?.();
        el.click();
        return window.__haqTest.getAccessibleName(el) || true;
      },
      { message: `Could not click ${role} matching ${pStr}` },
      role,
      pStr,
      pFlags,
      rootSelector,
      index
    );
    return clicked;
  }

  async fillRole(role, pattern, value, { flags = 'i', rootSelector = null, index = 0 } = {}) {
    const pStr = pattern instanceof RegExp ? pattern.source : pattern;
    const pFlags = pattern instanceof RegExp ? pattern.flags : flags;
    await this.waitFor(
      (r, p, f, rootSel, idx, val) => {
        const el = window.__haqTest.find(r, p, f, rootSel, idx);
        if (!el) return false;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        window.__haqTest.setNativeValue(el, val);
        return true;
      },
      { message: `Could not fill ${role} matching ${pStr}` },
      role,
      pStr,
      pFlags,
      rootSelector,
      index,
      value
    );
  }

  async typeIntoRole(role, pattern, text, { flags = 'i', rootSelector = null, index = 0 } = {}) {
    const pStr = pattern instanceof RegExp ? pattern.source : pattern;
    const pFlags = pattern instanceof RegExp ? pattern.flags : flags;
    await this.waitFor(
      (r, p, f, rootSel, idx) => {
        const el = window.__haqTest.find(r, p, f, rootSel, idx);
        if (!el) return false;
        el.scrollIntoView({ block: 'center', inline: 'nearest' });
        el.focus();
        return true;
      },
      { message: `Could not focus ${role} matching ${pStr}` },
      role,
      pStr,
      pFlags,
      rootSelector,
      index
    );
    await this.send('Input.insertText', { text });
  }

  async selectOption(pattern, optionValueOrText, { flags = 'i', rootSelector = null, index = 0 } = {}) {
    const pStr = pattern instanceof RegExp ? pattern.source : pattern;
    const pFlags = pattern instanceof RegExp ? pattern.flags : flags;
    await this.waitFor(
      (p, f, rootSel, idx, optTarget) => {
        const el = window.__haqTest.find('combobox', p, f, rootSel, idx);
        if (!el) return false;
        const opts = Array.from(el.options || []);
        const matched =
          opts.find((o) => o.value === optTarget) ||
          opts.find((o) => new RegExp(optTarget, 'i').test(o.textContent || ''));
        if (!matched) return false;
        window.__haqTest.setNativeValue(el, matched.value);
        return true;
      },
      { message: `Could not select "${optionValueOrText}" in combobox matching ${pStr}` },
      pStr,
      pFlags,
      rootSelector,
      index,
      optionValueOrText
    );
  }

  async pressKey(keyName, { shift = false } = {}) {
    const spec = KEY_CODES[keyName] || {
      keyCode: keyName.charCodeAt(0),
      code: keyName,
      key: keyName,
    };
    const modifiers = shift ? 8 : 0;
    await this.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: spec.key,
      code: spec.code,
      windowsVirtualKeyCode: spec.keyCode,
      nativeVirtualKeyCode: spec.keyCode,
      modifiers,
    });
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: spec.key,
      code: spec.code,
      windowsVirtualKeyCode: spec.keyCode,
      nativeVirtualKeyCode: spec.keyCode,
      modifiers,
    });
  }

  async captureScreenshot(filePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
    return filePath;
  }

  async auditPageA11yAndLayout({ expectedLang = null, screenName = 'page' } = {}) {
    return this.eval(
      (expLang, scrName) => {
        const failures = [];
        const warnings = [];

        const html = document.documentElement;
        const scrollWidth = html.scrollWidth;
        const innerWidth = window.innerWidth;
        if (scrollWidth > innerWidth) {
          failures.push(`${scrName}: horizontal overflow scrollWidth=${scrollWidth} > innerWidth=${innerWidth}`);
        }

        if (expLang && html.lang !== expLang) {
          failures.push(`${scrName}: expected html[lang="${expLang}"] but got "${html.lang}"`);
        }

        if (!document.title || !document.title.trim()) {
          failures.push(`${scrName}: empty document.title`);
        }

        const vp = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
        if (/user-scalable\s*=\s*no/i.test(vp)) {
          failures.push(`${scrName}: viewport meta disables zooming (${vp})`);
        }

        // Orphaned form inputs
        const inputs = Array.from(document.querySelectorAll('input, select, textarea')).filter((el) =>
          window.__haqTest.isVisible(el)
        );
        for (const el of inputs) {
          const hasFor = el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
          const hasAria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
          const hasWrap = el.closest('label');
          if (!hasFor && !hasAria && !hasWrap) {
            failures.push(`${scrName}: orphaned form input <${el.tagName.toLowerCase()}> placeholder="${el.placeholder || ''}"`);
          }
        }

        // Accessible names on buttons/links/tabs
        const interactives = Array.from(
          document.querySelectorAll('button, a[href], [role="button"], [role="tab"]')
        ).filter((el) => window.__haqTest.isVisible(el));
        for (const el of interactives) {
          const name = window.__haqTest.getAccessibleName(el);
          if (!name) {
            failures.push(`${scrName}: interactive <${el.tagName.toLowerCase()}> missing accessible name`);
          }
        }

        // Tap target size check on mobile viewports (<=430px)
        if (innerWidth <= 430) {
          for (const el of interactives) {
            if (el.tagName === 'A' && el.closest('p, li')) continue;
            const r = el.getBoundingClientRect();
            const st = window.getComputedStyle(el);
            const isVisuallyHiddenSkipLink =
              el.tagName === 'A' &&
              (el.getAttribute('href') || '').startsWith('#') &&
              r.width <= 1 &&
              r.height <= 1 &&
              st.position === 'absolute' &&
              st.overflow === 'hidden' &&
              (st.clipPath === 'inset(50%)' || st.clip === 'rect(0px, 0px, 0px, 0px)');
            if (isVisuallyHiddenSkipLink) continue;
            if (r.width < 44 || r.height < 44) {
              failures.push(
                `${scrName}: tap target <44px (${Math.round(r.width)}x${Math.round(r.height)}) on "${window.__haqTest.getAccessibleName(el).slice(0, 40)}"`
              );
            }
          }
        }

        // Heading hierarchy
        const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).filter((el) =>
          window.__haqTest.isVisible(el)
        );
        let prevLevel = 0;
        for (const h of headings) {
          const lvl = Number(h.tagName.slice(1));
          if (prevLevel > 0 && lvl > prevLevel + 1) {
            failures.push(`${scrName}: skipped heading level h${prevLevel} -> h${lvl} ("${h.innerText.trim().slice(0, 40)}")`);
          }
          prevLevel = lvl;
        }

        // 112 reachable check
        const tel112 = document.querySelector('a[href="tel:112"]');
        if (!tel112 || !window.__haqTest.isVisible(tel112)) {
          failures.push(`${scrName}: emergency tel:112 link missing or hidden`);
        }

        // Raw stack trace leakage check
        const bodyText = document.body.innerText || '';
        const traceMatch = bodyText.match(/(TypeError:|ReferenceError:|SyntaxError:|node_modules[\\/]|at Object\.)/);
        if (traceMatch) {
          failures.push(`${scrName}: raw error/stack trace leaked in UI: ${traceMatch[0]}`);
        }

        // AA Contrast check on representative visible text nodes
        function parseAlpha(token) {
          if (token === undefined || token === null || token === '' || token === 'none') return token === 'none' ? 0 : 1;
          const s = String(token).trim();
          return s.endsWith('%') ? Math.min(1, Math.max(0, parseFloat(s) / 100)) : Math.min(1, Math.max(0, parseFloat(s)));
        }
        function linearToSrgb255(c) {
          const clamped = Math.min(1, Math.max(0, c));
          const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
          return Math.min(255, Math.max(0, v * 255));
        }
        function oklabToSrgb(L, a, b, alpha = 1) {
          const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
          const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
          const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
          const l = l_ * l_ * l_;
          const m = m_ * m_ * m_;
          const s = s_ * s_ * s_;
          const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
          const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
          const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
          return {
            r: linearToSrgb255(lr),
            g: linearToSrgb255(lg),
            b: linearToSrgb255(lb),
            a: alpha,
          };
        }
        function parseHueDeg(token) {
          if (!token || token === 'none') return 0;
          const s = token.trim().toLowerCase();
          if (s.endsWith('grad')) return parseFloat(s) * 0.9;
          if (s.endsWith('rad')) return (parseFloat(s) * 180) / Math.PI;
          if (s.endsWith('turn')) return parseFloat(s) * 360;
          return parseFloat(s);
        }
        function parseCssColor(str) {
          if (!str) return null;
          const s = String(str).trim().toLowerCase();
          if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

          let parsed = null;
          const rgbMatch = s.match(/^rgba?\(([^)]+)\)$/);
          if (rgbMatch) {
            const inner = rgbMatch[1].trim();
            const [channelsPart, alphaPart] = inner.split('/').map((p) => p.trim());
            const parts = channelsPart.includes(',')
              ? channelsPart.split(',').map((p) => p.trim())
              : channelsPart.split(/\s+/);
            if (parts.length < 3) return null;
            const parseChan = (t) => {
              if (t === 'none') return 0;
              return t.endsWith('%') ? (parseFloat(t) / 100) * 255 : parseFloat(t);
            };
            const a = alphaPart !== undefined ? parseAlpha(alphaPart) : parts[3] !== undefined ? parseAlpha(parts[3]) : 1;
            parsed = { r: parseChan(parts[0]), g: parseChan(parts[1]), b: parseChan(parts[2]), a };
          } else {
            const srgbMatch = s.match(/^color\(\s*srgb\s+([^)]+)\)$/);
            if (srgbMatch) {
              const [channelsPart, alphaPart] = srgbMatch[1].trim().split('/').map((p) => p.trim());
              const parts = channelsPart.split(/\s+/);
              if (parts.length < 3) return null;
              const parseUnit = (t) => {
                if (t === 'none') return 0;
                const v = t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
                return Math.min(1, Math.max(0, v)) * 255;
              };
              parsed = {
                r: parseUnit(parts[0]),
                g: parseUnit(parts[1]),
                b: parseUnit(parts[2]),
                a: parseAlpha(alphaPart),
              };
            } else {
              const oklchMatch = s.match(/^oklch\(([^)]+)\)$/);
              if (oklchMatch) {
                const [channelsPart, alphaPart] = oklchMatch[1].trim().split('/').map((p) => p.trim());
                const parts = channelsPart.split(/\s+/);
                if (parts.length < 3) return null;
                const L = parts[0] === 'none' ? 0 : parts[0].endsWith('%') ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
                const C = parts[1] === 'none' ? 0 : parts[1].endsWith('%') ? (parseFloat(parts[1]) / 100) * 0.4 : parseFloat(parts[1]);
                const hRad = (parseHueDeg(parts[2]) * Math.PI) / 180;
                parsed = oklabToSrgb(L, C * Math.cos(hRad), C * Math.sin(hRad), parseAlpha(alphaPart));
              } else {
                const oklabMatch = s.match(/^oklab\(([^)]+)\)$/);
                if (oklabMatch) {
                  const [channelsPart, alphaPart] = oklabMatch[1].trim().split('/').map((p) => p.trim());
                  const parts = channelsPart.split(/\s+/);
                  if (parts.length < 3) return null;
                  const L = parts[0] === 'none' ? 0 : parts[0].endsWith('%') ? parseFloat(parts[0]) / 100 : parseFloat(parts[0]);
                  const parseAb = (t) => (t === 'none' ? 0 : t.endsWith('%') ? (parseFloat(t) / 100) * 0.4 : parseFloat(t));
                  parsed = oklabToSrgb(L, parseAb(parts[1]), parseAb(parts[2]), parseAlpha(alphaPart));
                }
              }
            }
          }

          if (
            !parsed ||
            !Number.isFinite(parsed.r) ||
            !Number.isFinite(parsed.g) ||
            !Number.isFinite(parsed.b) ||
            !Number.isFinite(parsed.a)
          ) {
            return null;
          }
          return parsed;
        }
        function compositeOver(fg, bg) {
          const a = fg.a ?? 1;
          if (a >= 0.999) return fg;
          return {
            r: fg.r * a + bg.r * (1 - a),
            g: fg.g * a + bg.g * (1 - a),
            b: fg.b * a + bg.b * (1 - a),
            a: 1,
          };
        }
        function effectiveBg(el) {
          const layers = [];
          let cur = el;
          while (cur && cur.nodeType === 1) {
            const bg = parseCssColor(window.getComputedStyle(cur).backgroundColor);
            if (bg && bg.a > 0) {
              layers.push(bg);
              if (bg.a >= 0.999) break;
            }
            cur = cur.parentElement;
          }
          let result = { r: 255, g: 255, b: 255, a: 1 };
          for (let i = layers.length - 1; i >= 0; i--) {
            result = compositeOver(layers[i], result);
          }
          return result;
        }
        function luminance({ r, g, b }) {
          const a = [r, g, b].map((v) => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
          });
          return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
        }
        function contrastRatio(fg, bg) {
          const l1 = luminance(fg);
          const l2 = luminance(bg);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        }

        const textSamples = Array.from(
          document.querySelectorAll('h1, h2, h3, p, button, a[href], label')
        )
          .filter((el) => window.__haqTest.isVisible(el) && (el.innerText || '').trim().length > 0)
          .slice(0, 60);
        for (const el of textSamples) {
          const style = window.getComputedStyle(el);
          const rawFg = parseCssColor(style.color);
          const bg = effectiveBg(el);
          if (!rawFg || !bg) continue;
          const fg = compositeOver(rawFg, bg);
          const fontSize = parseFloat(style.fontSize);
          const fontWeight = Number(style.fontWeight) || 400;
          const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
          const minRatio = isLarge ? 3.0 : 4.5;
          const ratio = contrastRatio(fg, bg);
          if (ratio < minRatio) {
            warnings.push(
              `${scrName}: low contrast ${ratio.toFixed(2)}:1 (<${minRatio}) on "${(el.innerText || '').trim().slice(0, 30)}"`
            );
          }
        }

        return {
          passed: failures.length === 0,
          failures,
          warnings,
          metrics: {
            scrollWidth,
            innerWidth,
            lang: html.lang,
            textScale: html.dataset.textScale || null,
            highContrast: html.classList.contains('high-contrast'),
            interactiveCount: interactives.length,
            headingCount: headings.length,
          },
        };
      },
      expectedLang,
      screenName
    );
  }

  async close() {
    if (this._closed) return;
    this._closed = true;
    try {
      this.ws.close();
    } catch {
      // ignore
    }
    try {
      if (this.proc && !this.proc.killed) {
        this.proc.kill('SIGKILL');
      }
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 200));
    try {
      fs.rmSync(this.userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // ignore cleanup locks on Windows
    }
  }
}

export async function launchBrowserPage({ viewport = { width: 1440, height: 900 } } = {}) {
  const exe = findBrowserExecutable();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'haq-cdp-'));
  let proc = null;
  let ws = null;

  try {
    proc = spawn(
      exe,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'] }
    );

    const wsBrowserUrl = await new Promise((resolve, reject) => {
      let stderr = '';
      let settled = false;
      const done = (fn, val) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(val);
      };
      const timer = setTimeout(() => {
        done(reject, new Error(`Timed out waiting for DevTools WebSocket from ${exe}. stderr: ${stderr}`));
      }, 15000);

      proc.stderr.on('data', (chunk) => {
        stderr += chunk.toString('utf8');
        const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (m) {
          done(resolve, m[1]);
        }
      });

      proc.once('error', (err) => {
        done(reject, new Error(`Failed to spawn browser ${exe}: ${err.message || err}`));
      });

      proc.once('exit', (code) => {
        done(reject, new Error(`Browser exited early with code ${code}. stderr: ${stderr}`));
      });
    });

    const parsed = new URL(wsBrowserUrl);
    const targetsRes = await fetch(`http://127.0.0.1:${parsed.port}/json/list`);
    const targets = await targetsRes.json();
    let pageTarget = targets.find((t) => t.type === 'page');
    if (!pageTarget) {
      const newRes = await fetch(`http://127.0.0.1:${parsed.port}/json/new?about:blank`, { method: 'PUT' });
      pageTarget = await newRes.json();
    }

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Timed out connecting CDP WebSocket')), 10000);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      });
      ws.addEventListener('error', (err) => {
        clearTimeout(timer);
        reject(new Error(`WebSocket connection failed: ${err.message || err}`));
      });
    });

    const page = new CdpPage({ ws, proc, userDataDir });
    await page.init();
    await page.setViewport(viewport.width, viewport.height);
    return page;
  } catch (err) {
    try {
      ws?.close();
    } catch {
      // ignore
    }
    try {
      if (proc && !proc.killed) {
        proc.kill('SIGKILL');
      }
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 200));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // ignore cleanup locks on Windows
    }
    throw err;
  }
}
