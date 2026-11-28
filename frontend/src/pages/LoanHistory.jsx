import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ChevronDown, Lightbulb, ShieldCheck } from "lucide-react";

import Navbar from "../components/Navbar";
import API from "../api/axios";
import { exportAssessmentReport } from "../utils/assessmentReport";
import "../App.css";

const formatCurrency = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount)
    : "—";
};

const formatProbability = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? `${Math.round(number <= 1 ? number * 100 : number)}%` : "—";
};

const toList = (value) => {
  if (!value) return [];

  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Older database rows may contain a plain string instead of JSON.
    }

    return value
      .replace(/^\[/, "")
      .replace(/\]$/, "")
      .split(",")
      .map(item => item.replace(/"/g, "").trim())
      .filter(Boolean);
  }

  return [];
};

function LoanHistory() {
  const navigate = useNavigate();
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    const getHistory = async () => {
      try {
        const storedUser = localStorage.getItem("smartloan:applicant:user");
        const userData = storedUser ? JSON.parse(storedUser) : null;

        if (!userData?.user_id) {
          navigate("/login");
          return;
        }

        const response = await API.get(`/loans/history/${userData.user_id}`);
        setLoans(Array.isArray(response.data) ? response.data : []);
      } catch (requestError) {
        console.error(requestError);
        setError("We could not load your loan history. Please refresh and try again.");
      } finally {
        setLoading(false);
      }
    };

    getHistory();
  }, [navigate]);

  return (
    <div className="history-page">
      <Navbar />
      <div className="history-container">
        <h1>Your applications</h1>
        <p className="subtitle">Review application status, repayment estimates and assessment details.</p>

        {error && <p role="alert" style={styles.error}><AlertCircle size={18} /> {error}</p>}

        <div className="history-card">
          {loading ? <p style={styles.muted}>Loading your applications…</p> : loans.length === 0 ? <p style={styles.muted}>You have not applied for a loan yet.</p> : (
            <div style={styles.tableWrap}>
              <table className="history-table">
                <thead><tr><th>ID</th><th>Loan Amount</th><th>Income</th><th>Status</th><th>AI Score</th><th>Monthly EMI</th><th>Date</th><th>Details</th></tr></thead>
                <tbody>
                  {loans.map((loan) => {
                    const approved = String(loan.status || "").toLowerCase() === "approved";
                    const expanded = expandedId === loan.id;
                    return <LoanRows key={loan.id} loan={loan} approved={approved} expanded={expanded} onToggle={() => setExpandedId(expanded ? null : loan.id)} />;
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <button className="back-dashboard-btn" onClick={() => navigate("/dashboard")}>← Back to Dashboard</button>
      </div>
    </div>
  );
}

function LoanRows({ loan, approved, expanded, onToggle }) {
  const reasons = toList(loan.ai_reasons);
  const suggestions = toList(loan.ai_suggestions);
  return <>
    <tr>
      <td>#{loan.id}</td>
      <td>{formatCurrency(loan.loan_amount)}</td>
      <td>{formatCurrency(loan.income)}</td>
      <td><span className={approved ? "badge-approved" : String(loan.status).toLowerCase() === "rejected" ? "badge-rejected" : "badge-pending"}>{loan.status || "Pending"}</span></td>
      <td>{loan.financial_score ?? "—"}{loan.financial_health ? <small style={styles.health}> · {loan.financial_health}</small> : null}</td>
      <td>{formatCurrency(loan.monthly_emi)}</td>
      <td>{loan.created_at ? new Date(loan.created_at).toLocaleDateString() : "—"}</td>
      <td><button type="button" onClick={onToggle} style={styles.detailButton} aria-expanded={expanded}>View <ChevronDown size={16} style={{ transform: expanded ? "rotate(180deg)" : "none" }} /></button></td>
    </tr>
    {expanded && <tr><td colSpan="8" style={styles.detailCell}>
      <div style={styles.detailGrid}>
        <Detail label="Demo model score (not calibrated)" value={formatProbability(loan.approval_probability)} />
        <Detail label="Risk level" value={loan.risk_level || "—"} />
        <Detail label="Financial health" value={loan.financial_health || "—"} />
        <Detail label="Total interest" value={formatCurrency(loan.total_interest)} />
        <Detail label="Total payment" value={formatCurrency(loan.total_payment)} />
      </div>
      <ApplicationTimeline loan={loan} />
      {loan.manual_review_required && <div style={styles.reviewNotice}><strong>Manual review required.</strong> The model score is near its decision boundary; an administrator must review the case and documents.</div>}
      {(reasons.length > 0 || suggestions.length > 0) && <div style={styles.adviceGrid}>
        {reasons.length > 0 && <Advice title="Local model sensitivity" icon={<ShieldCheck size={18} />} entries={reasons} />}
        {suggestions.length > 0 && <Advice title="Financial-readiness suggestions" icon={<Lightbulb size={18} />} entries={suggestions} />}
      </div>}
      <button type="button" onClick={() => exportAssessmentReport(loan)} style={styles.exportButton}>Export assessment report</button>
    </td></tr>}
  </>;
}

function ApplicationTimeline({ loan }) {
  const final = ["Approved", "Rejected"].includes(loan.status);
  const assessed = loan.approval_probability != null;
  const hasDocuments = Number(loan.document_count || 0) > 0;
  const stages = [
    { label: "Application submitted", detail: loan.created_at ? new Date(loan.created_at).toLocaleString() : "Submitted", state: "complete" },
    { label: "Documents", detail: hasDocuments ? `${loan.document_count} file${loan.document_count === 1 ? "" : "s"} uploaded` : "Waiting for upload", state: hasDocuments ? "complete" : "current" },
    { label: "AI assessment", detail: assessed ? "Advisory assessment available" : "Not generated yet", state: assessed ? "complete" : hasDocuments ? "current" : "waiting" },
    { label: "Human decision", detail: final ? loan.status : loan.review_status || "Pending review", state: final ? "complete" : assessed ? "current" : "waiting" },
  ];
  return <section style={styles.timelineSection}><h3 style={styles.timelineTitle}>Application status timeline</h3><div style={styles.timeline}>{stages.map((stage, index) => <div key={stage.label} style={styles.timelineItem}><span aria-hidden="true" style={{ ...styles.timelineDot, ...(stage.state === "complete" ? styles.timelineComplete : stage.state === "current" ? styles.timelineCurrent : styles.timelineWaiting) }}>{stage.state === "complete" ? "✓" : index + 1}</span><div><strong>{stage.label}</strong><p style={styles.timelineDetail}>{stage.detail}</p></div></div>)}</div></section>;
}

function Detail({ label, value }) { return <div><p style={styles.detailLabel}>{label}</p><strong style={styles.detailValue}>{value}</strong></div>; }
function Advice({ title, icon, entries }) { return <div><h3 style={styles.adviceTitle}>{icon}{title}</h3><ul style={styles.list}>{entries.map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}</ul></div>; }

const styles = {
  error: { display:"flex", alignItems:"center", gap:7, color:"#b91c1c", background:"#fef2f2", border:"1px solid #fecaca", borderRadius:9, padding:12, margin:"20px 0" },
  muted: { color:"#64748b", padding:"12px 0" }, tableWrap: { overflowX:"auto" }, health: { color:"#64748b", whiteSpace:"nowrap" },
  detailButton: { display:"inline-flex", alignItems:"center", gap:4, border:0, background:"transparent", color:"#2563eb", fontWeight:700, cursor:"pointer", whiteSpace:"nowrap" },
  detailCell: { padding:"18px 22px", background:"#f8fafc" }, detailGrid: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(130px, 1fr))", gap:16 }, detailLabel: { margin:0, fontSize:12, color:"#64748b", textTransform:"uppercase", letterSpacing:".04em" }, detailValue: { display:"block", marginTop:5, color:"#1e293b", textTransform:"capitalize" },
  adviceGrid: {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
  gap: 24,
  marginTop: 24,
  paddingTop: 20,
  borderTop: "1px solid #e2e8f0",
  alignItems: "start",
},

adviceTitle: {
  display: "flex",
  gap: 8,
  alignItems: "center",
  fontSize: 16,
  fontWeight: 600,
  margin: 0,
},

list: {
  marginTop: 12,
  paddingLeft: 22,
  color: "#475569",
  lineHeight: 1.8,
  whiteSpace: "normal",
  wordBreak: "break-word",
  overflowWrap: "break-word",
},
  reviewNotice: { marginTop:20, padding:14, background:"#fff7ed", border:"1px solid #fdba74", color:"#9a3412", borderRadius:8, lineHeight:1.5 },
  exportButton: { marginTop:20, border:0, background:"#175668", color:"#fff", padding:"11px 16px", borderRadius:5, fontWeight:700, cursor:"pointer" },
  timelineSection: { marginTop:24, paddingTop:20, borderTop:"1px solid #e2e8f0" },
  timelineTitle: { margin:"0 0 16px", fontSize:16, color:"#163646" },
  timeline: { display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(170px, 1fr))", gap:14 },
  timelineItem: { display:"flex", alignItems:"flex-start", gap:10, minWidth:0 },
  timelineDot: { width:28, height:28, flex:"0 0 28px", borderRadius:"50%", display:"inline-flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:800 },
  timelineComplete: { background:"#dcfce7", color:"#166534" },
  timelineCurrent: { background:"#dbeafe", color:"#1d4ed8" },
  timelineWaiting: { background:"#e2e8f0", color:"#64748b" },
  timelineDetail: { margin:"4px 0 0", color:"#64748b", fontSize:12, lineHeight:1.4 },
};

export default LoanHistory;
