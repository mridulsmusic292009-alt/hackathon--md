export const TAB_PATTERNS = {
  home: '^(Home|होम(\\s*\\/\\s*पूछें)?)$',
  cases: '^(My Cases|मेरे मामले)',
  documents: '^(Documents|दस्तावेज़)',
  directory: '^(Services|Directory|सेवाएं|हेल्पलाइन\\/पोर्टल|सेवा निर्देशिका)',
  sources: '^(Help|Sources|सहायता|आधिकारिक स्रोत)',
  settings: '^(Settings|सेटिंग्स)',
};

export async function navigateTab(page, tabKey) {
  const pat = TAB_PATTERNS[tabKey];
  if (!pat) throw new Error(`Unknown tabKey: ${tabKey}`);
  await page.waitFor(
    (p) => {
      const re = new RegExp(p, 'i');
      const containers = Array.from(document.querySelectorAll('nav, [role="navigation"], [role="tablist"]'));
      for (const root of containers) {
        const candidates = Array.from(root.querySelectorAll('[role="tab"], button, a[href]')).filter((el) =>
          window.__haqTest.isVisible(el)
        );
        const target = candidates.find((el) => re.test(window.__haqTest.getAccessibleName(el)));
        if (target) {
          target.scrollIntoView({ block: 'center', inline: 'nearest' });
          target.click();
          return true;
        }
      }
      // On mobile (<768px), desktop nav is hidden; open the mobile menu drawer if closed.
      const mobileToggle = Array.from(
        document.querySelectorAll('button[aria-controls="haq-mobile-nav"][aria-expanded="false"]')
      ).find((el) => window.__haqTest.isVisible(el));
      if (mobileToggle && !document.getElementById('haq-mobile-nav')) {
        mobileToggle.scrollIntoView({ block: 'center', inline: 'nearest' });
        mobileToggle.click();
      }
      return false;
    },
    { message: `Could not find/click nav tab "${tabKey}"` },
    pat
  );
  await page.sleep(150);
}

export async function switchLanguage(page, targetLang) {
  const btnPattern =
    targetLang === 'en'
      ? '^(English|Switch interface to English)$'
      : '^(हिन्दी|इंटरफ़ेस हिन्दी में बदलें)$';
  const clicked = await page.eval((p) => {
    const re = new RegExp(p, 'i');
    const btns = window.__haqTest.queryRole('button');
    const target = btns.find((b) => re.test(window.__haqTest.getAccessibleName(b)));
    if (target) {
      target.click();
      return true;
    }
    return false;
  }, btnPattern);
  if (clicked) {
    await page.sleep(120);
  }
  return clicked;
}

async function buildTestSessionToken(user = { sub: 'google-test-uid-1', email: 'citizen@example.in', name: 'Asha Devi' }) {
  const { signGoogleSessionToken } = await import('../../../backend/src/routes/googleAuth.js');
  const secret =
    process.env.AUTH_SESSION_SECRET ||
    process.env.HAQ_ADMIN_TOKEN ||
    'haq-e2e-test-session-secret-0123456789';
  return signGoogleSessionToken(
    {
      sub: user.sub,
      email: user.email,
      name: user.name,
      picture: null,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    },
    secret
  );
}

export async function resetHomeAndClearStorage(page, baseUrl, opts = {}) {
  await page.send('Network.clearBrowserCookies').catch(() => {});
  if (opts.authenticated) {
    const token = await buildTestSessionToken(opts.user);
    await page.send('Network.setCookie', {
      name: 'haq_session',
      value: token,
      url: baseUrl,
      path: '/',
      httpOnly: true,
    });
  }
  await page.goto(baseUrl);
  const hadData = await page.eval(() => {
    try {
      const len = localStorage.length + sessionStorage.length;
      localStorage.clear();
      sessionStorage.clear();
      return len > 0;
    } catch {
      return false;
    }
  });
  if (hadData) {
    await page.reload();
  }
  if (opts.authenticated) {
    await page.sleep(150);
  }
}

export async function signInTestGoogleCitizen(
  page,
  baseUrl,
  user = { sub: 'google-test-uid-1', email: 'citizen@example.in', name: 'Asha Devi' },
  opts = { reload: true }
) {
  const token = await buildTestSessionToken(user);
  await page.send('Network.setCookie', {
    name: 'haq_session',
    value: token,
    url: baseUrl,
    path: '/',
    httpOnly: true,
  });
  if (opts?.reload !== false) {
    await page.reload();
    await page.sleep(150);
  }
}

export async function submitHomeProblem(page, text) {
  await page.fillRole('textbox', 'Type your problem|अपनी समस्या लिखें|समस्या|problem', text);
  await page.clickRole('button', 'Get Action Plan|अगला कदम समझें');
}
