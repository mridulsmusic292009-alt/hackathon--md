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

export async function resetHomeAndClearStorage(page, baseUrl) {
  await page.goto(baseUrl);
  await page.eval(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // ignore if restricted
    }
  });
  await page.reload();
}

export async function submitHomeProblem(page, text) {
  await page.fillRole('textbox', 'Type your problem|अपनी समस्या लिखें|समस्या|problem', text);
  await page.clickRole('button', 'Get Action Plan|अगला कदम समझें');
}
