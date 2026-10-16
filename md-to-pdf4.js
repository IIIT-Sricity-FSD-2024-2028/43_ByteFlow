const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
const { marked } = require('marked');

const mdPath = path.join(__dirname, 'role-common-components.md');
const pdfPath = path.join(__dirname, 'role-common-components.pdf');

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
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 11px; page-break-inside: avoid; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: center; }
    th { background: #f8fafc; font-weight: 600; color: #334155; }
    tr:nth-child(even) td { background: #fafbfc; }
    td:first-child { text-align: left; font-weight: 500; }
    .check { color: #16a34a; font-weight: bold; }
    @media print {
      body { padding: 0; margin: 0; font-size: 11px; }
      h1 { font-size: 24px; }
      h2 { font-size: 18px; }
    }
    .toc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px; margin-bottom: 32px; page-break-after: always; }
    .toc h2 { margin-top: 0; border: none; padding: 0; }
    .toc ul { list-style: none; padding: 0; }
    .toc li { padding: 4px 0; border-bottom: 1px dotted #cbd5e1; }
    .toc li:last-child { border: none; }
    .toc a { color: #334155; text-decoration: none; }
  </style>
</head>
<body>
  <div class="toc">
    <h2>Table of Contents</h2>
    <ul>
      <li><a href="#shared-by-all-roles-universal">Shared by ALL Roles (Universal)</a></li>
      <li><a href="#farmer-supervisor">Farmer ↔ Supervisor</a></li>
      <li><a href="#farmer-worker">Farmer ↔ Worker</a></li>
      <li><a href="#supervisor-verification-admin-accountant-finance">Supervisor ↔ Verification Admin (Accountant / Finance)</a></li>
      <li><a href="#technical-admin-operations-admin">Technical Admin ↔ Operations Admin</a></li>
      <li><a href="#farmer-verification-admin-accountant">Farmer ↔ Verification Admin (Accountant)</a></li>
      <li><a href="#supervisor-operations-admin">Supervisor ↔ Operations Admin</a></li>
      <li><a href="#worker-verification-admin-rare-direct-overlap">Worker ↔ Verification Admin (rare direct overlap)</a></li>
      <li><a href="#technical-admin-all-other-roles-indirect">Technical Admin ↔ All Other Roles (indirect)</a></li>
      <li><a href="#summary-matrix">Summary Matrix</a></li>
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
    headerTemplate: '<div style="font-size:10px; color:#94a3b8; width:100%; text-align:center; padding-top:8px;">Common Components Between User Roles — React Conversion</div>',
    footerTemplate: '<div style="font-size:10px; color:#94a3b8; width:100%; text-align:center; padding-bottom:8px;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
  });
  await browser.close();
  console.log(`PDF generated: ${pdfPath}`);
})();