const safeHtml = (value) => String(value ?? "—")
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

const money = (value) => {
  const number = Number(value);
  return Number.isFinite(number)
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(number)
    : "—";
};

const list = (value) => {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [String(value)];
  }
};

export function exportAssessmentReport(application) {
  const reasons = list(application.ai_reasons);
  const suggestions = list(application.ai_suggestions);
  const rows = [
    ["Application ID", `#${application.id}`],
    ["Current status", application.status || "Pending"],
    ["Human-review workflow", application.review_status || "Submitted"],
    ["Monthly income", money(application.income)],
    ["Requested amount", money(application.loan_amount)],
    ["Repayment term", application.loan_term ? `${application.loan_term} months` : "—"],
    ["Property area", application.property_area],
    ["Employment", application.employment_status],
    ["Credit history", application.credit_history],
    ["Model score", application.approval_probability == null ? "Not assessed" : `${Math.round(application.approval_probability)}% (uncalibrated)`],
    ["Risk level", application.risk_level],
    ["Financial health", application.financial_health],
    ["Estimated monthly EMI", money(application.monthly_emi)],
    ["Estimated total interest", money(application.total_interest)],
  ];
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>SmartLoan assessment ${safeHtml(application.id)}</title><style>
    @page{size:A4;margin:18mm}body{font:14px Arial,sans-serif;color:#183746;margin:0}header{border-bottom:4px solid #bda46b;padding-bottom:16px;margin-bottom:22px}h1{margin:0 0 5px;font-size:25px}h2{font-size:16px;margin:24px 0 10px}.notice{padding:12px;background:#eef5f7;border-left:4px solid #176078;line-height:1.5}table{width:100%;border-collapse:collapse}td{padding:9px;border-bottom:1px solid #dde5e8}td:first-child{color:#5d7480;width:42%}li{margin:7px 0;line-height:1.45}footer{margin-top:30px;padding-top:12px;border-top:1px solid #ccd7dc;color:#667b85;font-size:11px}.toolbar{margin:0 0 18px}@media print{.toolbar{display:none}}
  </style></head><body><div class="toolbar"><button onclick="window.print()">Print or save as PDF</button></div><header><h1>SmartLoan Assessment Report</h1><div>Generated ${safeHtml(new Date().toLocaleString())}</div></header>
  <div class="notice">This report supports human review. The model score is an educational, uncalibrated estimate and is not a lending decision.</div>
  <h2>Application and assessment</h2><table>${rows.map(([label, value]) => `<tr><td>${safeHtml(label)}</td><td><strong>${safeHtml(value)}</strong></td></tr>`).join("")}</table>
  ${reasons.length ? `<h2>Local model sensitivity factors</h2><ul>${reasons.map(item => `<li>${safeHtml(item)}</li>`).join("")}</ul>` : ""}
  ${suggestions.length ? `<h2>Financial-readiness suggestions</h2><ul>${suggestions.map(item => `<li>${safeHtml(item)}</li>`).join("")}</ul>` : ""}
  <footer>SmartLoan demonstration system · Final approval or rejection is made by an authenticated human administrator after document and policy review.</footer></body></html>`;
  const report = window.open("", "_blank");
  if (report) {
    report.document.open();
    report.document.write(html);
    report.document.close();
    return;
  }
  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `smartloan-assessment-${application.id}.html`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
