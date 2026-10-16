const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { marked } = require('marked');

const mdPath = path.join(__dirname, 'ADMIN_COMPONENTS_LIST.md');
const pdfPath = path.join(__dirname, 'ADMIN_COMPONENTS_LIST.pdf');

const markdown = fs.readFileSync(mdPath, 'utf-8');

const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
      line-height: 1.6;
      color: #1a1a2e;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 60px;
      font-size: 13px;
    }
    h1 { font-size: 28px; font-weight: 700; color: #0f172a; border-bottom: 3px solid #2563eb; padding-bottom: 12px; margin-top: 40px; page-break-after: avoid; }
    h2 { font-size: 20px; font-weight: 600; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; margin-top: 32px; page-break-after: avoid; }
    h3 { font-size: 15px; font-weight: 600; color: #334155; margin-top: 24px; page-break-after: avoid; }
    p { margin: 10px 0; }
    ul, ol { padding-left: 24px; margin: 10px 0; }
    li { margin: 6px 0; }
    li::marker { color: #64748b; }
    code {
      font-family: 'SF Mono', 'Fira Code', monospace;
      font-size: 12px;
      background: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      color: #0f172a;
    }
    pre { background: #0f172a; color: #e2e8f0; padding: 16px; border-radius: 8px; overflow-x: auto; margin: 16px 0; page-break-inside: avoid; }
    pre code { background: none; padding: 0; color: inherit; font-size: 12px; }
    strong { font-weight: 600; color: #0f172a; }
    em { color: #475569; }
    hr { border: none; border-top: 1px solid #e2e8f0; margin: 32px 0; }
    a { color: #2563eb; text-decoration: none; }
    a:hover { text-decoration: underline; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; page-break-inside: auto; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 12px; text-align: left; font-size: 12px; }
    th { background: #f8fafc; font-weight: 600; color: #334155; }
    tr:nth-child(even) { background: #fafafa; }
    @media print {
      body { padding: 0; margin: 0; font-size: 11px; }
      h1 { font-size: 24px; }
      h2 { font-size: 18px; }
      .no-print { display: none; }
      table { page-break-inside: auto; }
      tr { page-break-inside: avoid; page-break-after: auto; }
    }
    .toc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px; margin-bottom: 32px; page-break-after: always; }
    .toc h2 { margin-top: 0; border: none; padding: 0; }
    .toc ul { list-style: none; padding: 0; }
    .toc li { padding: 4px 0; border-bottom: 1px dotted #cbd5e1; }
    .toc li:last-child { border: none; }
    .toc a { color: #334155; text-decoration: none; }
    .page-break { page-break-after: always; }
    .summary-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 8px; padding: 16px; margin: 16px 0; }
    .summary-box h3 { margin-top: 0; color: #166534; }
  </style>
</head>
<body>
  <div class="toc">
    <h2>Table of Contents</h2>
    <ul>
      <li><a href="#1-getting-started-landing-page-getting-started">1. Getting Started / Landing Page</a></li>
      <li><a href="#2-admin-role-selection-admin-role-select">2. Admin Role Selection</a></li>
      <li><a href="#3-login-pages-4-admin-types">3. Login Pages (4 Admin Types)</a></li>
      <li><a href="#4-technical-admin-dashboard-technical-admin-dashboard">4. Technical Admin Dashboard</a></li>
      <li><a href="#5-verification-admin-dashboard-verification-admin-dashboard">5. Verification Admin Dashboard</a></li>
      <li><a href="#6-operations-admin-dashboard-operations-admin-dashboard">6. Operations Admin Dashboard</a></li>
      <li><a href="#7-super-admin-dashboard-super-admin-dashboard">7. Super Admin Dashboard</a></li>
      <li><a href="#8-admin3-dashboard-user-management-admin3-dashboard">8. Admin3 Dashboard - User Management</a></li>
      <li><a href="#9-sharedcommon-components-reusable">9. Shared/Common Components (Reusable)</a></li>
      <li><a href="#10-utilities--hooks">10. Utilities & Hooks</a></li>
      <li><a href="#11-type-definitions">11. Type Definitions</a></li>
      <li><a href="#12-context-providers">12. Context Providers</a></li>
      <li><a href="#summary-statistics">Summary Statistics</a></li>
      <li><a href="#suggested-folder-structure">Suggested Folder Structure</a></li>
      <li><a href="#notes-for-implementation">Notes for Implementation</a></li>
    </ul>
  </div>
  ${marked.parse(markdown)}
</body>
</html>
`;

(async () => {
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:10px; color:#94a3b8; width:100%; text-align:center; padding-top:8px;">Admin & Started Page — React Components List</div>',
    footerTemplate: '<div style="font-size:10px; color:#94a3b8; width:100%; text-align:center; padding-bottom:8px;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  });
  await browser.close();
  console.log(`PDF generated: ${pdfPath}`);
})();