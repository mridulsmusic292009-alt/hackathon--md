// Dev tool: capture real-browser screenshots of every screen for visual review.
// Usage: node tests/e2e/capture.mjs [outDir] [widths=360,390,430,768,1024,1440] [langs=hi,en]
import path from 'node:path';
import { startE2EServer } from './helpers/server.mjs';
import { launchBrowserPage } from './helpers/cdp.mjs';
import { navigateTab, switchLanguage, submitHomeProblem } from './helpers/ui.mjs';

const outDir = path.resolve(process.argv[2] || 'docs/screenshots/redesign');
const widths = (process.argv[3] || '360,390,430,768,1024,1440').split(',').map(Number);
const langs = (process.argv[4] || 'hi,en').split(',');
const TABS = ['cases', 'documents', 'directory', 'sources', 'settings'];

const page = await launchBrowserPage({ viewport: { width: 390, height: 844 } });

async function full(file) {
  const res = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  const fs = await import('node:fs');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(res.data, 'base64'));
}

try {
  for (const lang of langs) {
    const srv = await startE2EServer();
    try {
      for (const w of widths) {
        await page.setViewport(w, w >= 768 ? 900 : 844);
        await page.goto(srv.baseUrl);
        await page.eval(() => localStorage.clear());
        await page.reload();
        if (lang === 'en') await switchLanguage(page, 'en');
        await page.sleep(300);
        await page.captureScreenshot(path.join(outDir, `${lang}-${w}-home.png`));
        await full(path.join(outDir, `${lang}-${w}-home-full.png`));
        const audit = await page.auditPageA11yAndLayout({ expectedLang: lang, screenName: `home-${lang}-${w}` });
        if (!audit.passed || audit.warnings.length) console.log('AUDIT', lang, w, 'home', JSON.stringify([...audit.failures, ...audit.warnings]));
        for (const tab of TABS) {
          await navigateTab(page, tab);
          await page.sleep(500);
          await full(path.join(outDir, `${lang}-${w}-${tab}.png`));
          const a = await page.auditPageA11yAndLayout({ expectedLang: lang, screenName: `${tab}-${lang}-${w}` });
          if (!a.passed || a.warnings.length) console.log('AUDIT', lang, w, tab, JSON.stringify([...a.failures, ...a.warnings]));
        }
        // Guidance
        await navigateTab(page, 'home');
        await submitHomeProblem(
          page,
          lang === 'hi' ? 'मेरी बुढ़ापा पेंशन 6 महीने से रुकी है, लखनऊ' : 'My old age pension stopped for 6 months in Lucknow'
        );
        try {
          await page.waitFor(() => /SRC-|स्रोत|Source/i.test(document.body.innerText) && document.querySelectorAll('h2').length > 2, { timeout: 15000, message: 'guidance not rendered' });
        } catch (err) {
          console.log('GUIDANCE_WAIT_FAILED', lang, w, err.message);
        }
        await page.sleep(500);
        await full(path.join(outDir, `${lang}-${w}-guidance.png`));
        const g = await page.auditPageA11yAndLayout({ expectedLang: lang, screenName: `guidance-${lang}-${w}` });
        if (!g.passed || g.warnings.length) console.log('AUDIT', lang, w, 'guidance', JSON.stringify([...g.failures, ...g.warnings]));
      }
    } finally {
      await srv.close();
    }
  }
  console.log('CAPTURE_DONE', outDir);
} finally {
  await page.close();
}
