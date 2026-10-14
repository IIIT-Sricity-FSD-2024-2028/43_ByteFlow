import puppeteer from 'puppeteer';

const BASE = 'http://127.0.0.1:5188';

// [route, label, authSeed or null]
const routes = [
  ['/', 'Landing', null],
  ['/admin-role-select', 'Role select', null],
  ['/auth/technical-admin-login', 'Technical login', null],
  ['/auth/verification-admin-login', 'Verification login', null],
  ['/auth/operations-admin-login', 'Operations login', null],
  ['/auth/super-admin-login', 'Super login', null],
  ['/admin/technical', 'Technical dashboard', { userRole: 'TechnicalAdmin', userName: 'Tina Admin' }],
  ['/admin/verification', 'Verification dashboard', { userRole: 'SupervisorVerificationAdmin', userName: 'Vera Admin' }],
  ['/admin/operations', 'Operations dashboard', { userRole: 'OperationsAdmin', userName: 'Owen Admin' }],
  ['/admin/super', 'Super dashboard', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/payment-records', 'Super payment records', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/transaction-details', 'Super transaction details', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/users', 'Super users', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/accounts', 'Super admin accounts', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/permissions', 'Super permissions', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/audit', 'Super audit logs', { userRole: 'Superuser', userName: 'Sam Admin' }],
  ['/admin/super/escalations', 'Super escalations', { userRole: 'Superuser', userName: 'Sam Admin' }],
];

const browser = await puppeteer.launch({ headless: 'new' });
const results = [];

for (const [route, label, auth] of routes) {
  const page = await browser.newPage();
  const errors = [];
  const dialogs = [];
  page.on('dialog', async (d) => {
    dialogs.push(`${d.type()}: ${d.message()}`);
    try { await d.dismiss(); } catch {}
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });

  if (auth) {
    await page.evaluateOnNewDocument((a) => {
      localStorage.setItem('userRole', a.userRole);
      localStorage.setItem('userName', a.userName);
      localStorage.setItem('accessToken', 'test-token');
      localStorage.setItem('userId', '1');
    }, auth);
  }

  try {
    await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await new Promise((r) => setTimeout(r, 2500));
    const info = await page.evaluate(() => {
      const root = document.getElementById('root');
      const text = (root ? root.innerText : document.body.innerText) || '';
      return {
        url: location.pathname,
        rootChildren: root ? root.children.length : -1,
        textLen: text.trim().length,
        title: (text.trim().split('\n')[0] || '').slice(0, 60),
        sample: text.replace(/\s+/g, ' ').trim().slice(0, 120),
      };
    });
    const redirected = info.url !== route;
    const ok = info.rootChildren > 0 && info.textLen > 20 && !redirected;
    results.push({ route, label, ok, redirected, ...info, errors: errors.slice(0, 3), dialogs });
  } catch (e) {
    results.push({ route, label, ok: false, error: e.message, dialogs });
  }
  await page.close();
}

await browser.close();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.route.padEnd(36)} ${String(r.label).padEnd(22)} nodes=${r.rootChildren} text=${r.textLen} finalPath=${r.url || '-'} title="${r.title}"`);
  if (r.error) console.log(`      error: ${r.error}`);
  if (r.redirected) console.log(`      REDIRECTED away from route`);
  if (r.sample) console.log(`      sample: ${r.sample}`);
  if (r.dialogs && r.dialogs.length) console.log(`      dialogs: ${JSON.stringify(r.dialogs)}`);
  if (r.errors && r.errors.length) console.log(`      jsErrors: ${JSON.stringify(r.errors)}`);
}
console.log(`\n${results.length - failed}/${results.length} routes rendered`);
process.exit(failed ? 1 : 0);
