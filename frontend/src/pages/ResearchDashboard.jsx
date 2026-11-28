import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import API from "../api/axios";
import AdminNav from "../components/AdminNav";

const percent = (value) => `${(Number(value || 0) * 100).toFixed(1)}%`;

export default function ResearchDashboard() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    API.get("/admin/research/benchmark")
      .then(response => setReport(response.data))
      .catch(() => setError("The benchmark report could not be loaded."));
  }, []);

  const chart = useMemo(() => report ? Object.entries(report.models).map(([name, metrics]) => ({
    name: name.replace("Logistic Regression", "Logistic").replace("Dummy baseline", "Baseline"),
    "Bad-credit F1": Math.round(metrics.f1_bad_credit * 1000) / 10,
    "ROC-AUC": Math.round(metrics.roc_auc * 1000) / 10,
    "Bad-credit recall": Math.round(metrics.recall_bad_credit * 1000) / 10,
  })) : [], [report]);

  return <div className="bank-admin-page research-page">
    <AdminNav />
    <section className="research-heading">
      <p className="eyebrow">MODEL EVIDENCE</p>
      <h1>Public benchmark comparison</h1>
      <p>Reproducible evaluation of four classifiers on the same public credit-risk split.</p>
    </section>
    {error && <p role="alert" className="research-error">{error}</p>}
    {!report && !error && <p className="research-loading">Loading benchmark…</p>}
    {report && <>
      <div className="research-notice"><strong>Important separation:</strong> {report.separation_notice}</div>
      <section className="research-dataset">
        <h2>{report.dataset.name}</h2>
        <div className="research-stat-grid">
          <Metric label="Records" value={report.dataset.rows.toLocaleString()} />
          <Metric label="Predictors" value={report.dataset.predictors} />
          <Metric label="Bad-credit cases" value={report.dataset.bad_credit_rows} />
          <Metric label="Missing values" value={report.dataset.missing_values} />
        </div>
        <p>Source: {report.dataset.source} · {report.dataset.period} · {report.dataset.license} · DOI {report.dataset.doi}</p>
        <a href={report.dataset.url} target="_blank" rel="noreferrer">Open official dataset source</a>
      </section>
      <section className="research-chart-card">
        <h2>Held-out test performance</h2>
        <p>Bad credit is treated as the positive risk class. Higher F1, recall and ROC-AUC are better.</p>
        <div className="research-chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 15, right: 20, bottom: 10, left: 0 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis domain={[0, 100]} tickFormatter={value => `${value}%`} /><Tooltip formatter={value => `${value}%`} /><Legend /><Bar dataKey="Bad-credit F1" fill="#175668" /><Bar dataKey="ROC-AUC" fill="#3e7fab" /><Bar dataKey="Bad-credit recall" fill="#bda46b" /></BarChart></ResponsiveContainer></div>
      </section>
      <section className="research-table-card">
        <h2>Full model comparison</h2>
        <div className="research-table-wrap"><table><thead><tr><th>Model</th><th>Accuracy</th><th>Bad-credit precision</th><th>Bad-credit recall</th><th>Bad-credit F1</th><th>ROC-AUC</th><th>PR-AUC</th><th>Brier ↓</th><th>CV F1</th></tr></thead><tbody>
          {Object.entries(report.models).map(([name, metric]) => <tr key={name}><td><strong>{name}</strong></td><td>{percent(metric.accuracy)}</td><td>{percent(metric.precision_bad_credit)}</td><td>{percent(metric.recall_bad_credit)}</td><td>{percent(metric.f1_bad_credit)}</td><td>{percent(metric.roc_auc)}</td><td>{percent(metric.pr_auc)}</td><td>{metric.brier_score.toFixed(3)}</td><td>{percent(metric.cv_f1_mean)} ± {percent(metric.cv_f1_std)}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="research-method"><h2>Method and limitations</h2><p><strong>Split:</strong> {report.method.split}</p><p><strong>Validation:</strong> {report.method.cross_validation}</p><p><strong>Preprocessing:</strong> {report.method.preprocessing}</p><ul>{report.limitations.map(item => <li key={item}>{item}</li>)}</ul></section>
    </>}
  </div>;
}

function Metric({ label, value }) { return <div className="research-metric"><span>{label}</span><strong>{value}</strong></div>; }
