/**
 * ByteFlow formatters — date, currency, CSV export.
 * Mirrors the helpers used across frontend_V0 dashboards.
 */

export function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return `${formatDate(dateStr)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatCurrency(amount) {
  const n = Number(amount);
  if (Number.isNaN(n)) return '₹0';
  return inrFormatter.format(n);
}

/**
 * Download a CSV report (data:text/csv, filename supervisor-report-YYYY-MM-DD.csv).
 * Accepts either a ready-made CSV string or the supervisor-analytics report object.
 */
export function exportReport(reportData) {
  let csvContent = 'data:text/csv;charset=utf-8,';
  if (typeof reportData === 'string') {
    csvContent += reportData;
  } else {
    const r = reportData || {};
    csvContent += 'Supervisor Analytics Report\n';
    csvContent += `Generated: ${r.generatedAt || new Date().toISOString()}\n\n`;
    if (r.kpis) {
      csvContent += 'KPIs\n';
      Object.entries(r.kpis).forEach(([k, v]) => {
        csvContent += `${k},${v}\n`;
      });
      csvContent += '\n';
    }
    if (Array.isArray(r.farmers)) {
      csvContent += 'Farmer Performance\n';
      csvContent += 'Name,Farm,Yield (tons),Tasks Done,Score,Status\n';
      r.farmers.forEach((f) => {
        csvContent += `${f.name},${f.farm},${f.yield},${f.tasksDone},${f.score},${f.status}\n`;
      });
    }
  }
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `supervisor-report-${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default { pad2, formatDate, formatDateTime, formatCurrency, exportReport };
