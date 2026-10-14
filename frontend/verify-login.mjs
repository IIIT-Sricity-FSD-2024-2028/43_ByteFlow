import puppeteer from 'puppeteer';

const BASE = 'http://127.0.0.1:5188';

const cases = [
  ['/auth/technical-admin-login', '/admin/technical', 'Technical', 'techadmin@farmops.com', 'techadmin123'],
  ['/auth/verification-admin-login', '/admin/verification', 'Verification', 'verifyadmin@farmops.com', 'verifyadmin123'],
  ['/auth/operations-admin-login', '/admin/operations', 'Operations', 'opsadmin@farmops.com', 'opsadmin123'],
  ['/auth/super-admin-login', '/admin/super', 'Super', 'superadmin@farmops.com', 'superadmin123'],
];

const browser = await puppeteer.launch({ headless: 'new' });
let failed = 0;

for (const [loginRoute, dashRoute, label, email, password] of cases) {
  const page = await browser.newPage();
  const errors = [];
  const dialogs = [];
  page.on('dialog', async (d) => {
    dialogs.push(`${d.type()}: ${d.message()}`);
    try { await d.dismiss(); } catch {}
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });

  try {
    await page.goto(BASE + loginRoute, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise((r) => setTimeout(r, 800));

    // Fill whatever email/password fields exist.
    const filled = await page.evaluate((em, pw) => {
      const set = (el, val) => {
        const proto = Object.getPrototypeOf(el);
        const desc = Object.getOwnPropertyDescriptor(proto, 'value');
        desc.set.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const inputs = [...document.querySelectorAll('input')];
      const emailEl = inputs.find((i) => /mail|user|phone|id/i.test(i.type + ' ' + i.name + ' ' + i.id + ' ' + (i.placeholder || ''))) || inputs[0];
      const passEl = inputs.find((i) => i.type === 'password') || inputs[1];
      if (emailEl) set(emailEl, em);
      if (passEl) set(passEl, pw);
      return { emailUsed: !!emailEl, passUsed: !!passEl };
    }, email, password);

    // Submit the form.
    const submitted = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button, input[type=submit]')]
        .find((b) => /log\s?in|sign\s?in|submit/i.test(b.textContent || b.value || ''));
      if (btn) { btn.click(); return btn.textContent.trim() || 'submit'; }
      const form = document.querySelector('form');
      if (form) { form.requestSubmit(); return 'form.requestSubmit'; }
      return null;
    });

    // Wait for navigation away from login page.
    let landed = loginRoute;
    for (let i = 0; i < 40 && landed === loginRoute; i++) {
      await new Promise((r) => setTimeout(r, 250));
      landed = await page.evaluate(() => location.pathname);
    }

    await new Promise((r) => setTimeout(r, 1500));

    const info = await page.evaluate(() => {
      const root = document.getElementById('root');
      const text = (root ? root.innerText : document.body.innerText) || '';
      return {
        path: location.pathname,
        textLen: text.trim().length,
        title: (text.trim().split('\n')[0] || '').slice(0, 55),
        sample: text.replace(/\s+/g, ' ').trim().slice(0, 140),
        hasToken: !!localStorage.getItem('accessToken'),
        tokenLen: (localStorage.getItem('accessToken') || '').length,
        storedRole: localStorage.getItem('userRole'),
      };
    });

    const ok = landed === dashRoute && info.textLen > 40;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label.padEnd(14)} login=${email} filled=${JSON.stringify(filled)} btn=${JSON.stringify(submitted)}`);
    console.log(`      landed=${info.path} (want ${dashRoute}) text=${info.textLen} tokenLen=${info.tokenLen} role=${info.storedRole}`);
    console.log(`      title="${info.title}"`);
    console.log(`      sample: ${info.sample}`);
    const backendErrs = errors.filter((e) => /status of 4|status of 5|not valid JSON|pageerror/.test(e));
    if (backendErrs.length) console.log(`      ERRORS: ${JSON.stringify(backendErrs.slice(0, 4))}`);
    if (dialogs.length) console.log(`      dialogs: ${JSON.stringify(dialogs)}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${label.padEnd(14)} thrown: ${e.message}`);
  }
  await page.close();
}

await browser.close();
console.log(`\n${cases.length - failed}/${cases.length} admin logins reached their dashboard`);
process.exit(failed ? 1 : 0);
