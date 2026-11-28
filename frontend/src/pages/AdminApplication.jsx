import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import API, { downloadDocument } from "../api/axios";
import AdminNav from "../components/AdminNav";
import { exportAssessmentReport } from "../utils/assessmentReport";

function AdminApplication() {
  const { id } = useParams();

  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [consistency, setConsistency] = useState(null);
  const [consistencyLoading, setConsistencyLoading] = useState(false);
  const [consistencyError, setConsistencyError] = useState("");
  const [documentSaving, setDocumentSaving] = useState(false);
  const [documentError, setDocumentError] = useState("");

  useEffect(() => {
    let active = true;
    API.get(`/admin/application/${id}`)
      .then(response => { if (active) setApplication(response.data); })
      .catch(error => { console.log(error); if (active) setApplication(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const fetchApplication = async () => {
    try {
      const response = await API.get(`/admin/application/${id}`);
      setApplication(response.data);
    } catch (err) {
      console.log(err);
      setApplication(null);
    } finally {
      setLoading(false);
    }
  };

  const reviewDocument = async (documentId, status) => {
    setDocumentSaving(true);
    setDocumentError("");
    try {
      await API.patch(`/documents/${documentId}/status`, { verification_status: status });
      await fetchApplication();
    } catch (error) {
      setDocumentError(typeof error.response?.data?.detail === "string" ? error.response.data.detail : "Could not save the document decision. Please try again.");
    } finally {
      setDocumentSaving(false);
    }
  };

  const verifyDocuments = async () => {
    try {
      await API.post(`/admin/verify/${id}`);

      fetchApplication();
      alert("AI assessment refreshed. Your loan and document decisions were preserved.");
    } catch (err) {
      console.log(err);
    }
  };

  const checkDocumentConsistency = async () => {
    setConsistencyLoading(true);
    setConsistencyError("");
    try {
      const response = await API.get(`/admin/application/${id}/document-consistency`);
      setConsistency(response.data);
    } catch (error) {
      setConsistencyError(error.response?.data?.detail || "Could not check document consistency.");
    } finally {
      setConsistencyLoading(false);
    }
  };

  const approveLoan = async () => {
    try {
      await API.post(`/admin/approve/${id}`);
      await fetchApplication();
      alert("Loan Approved Successfully");
    } catch (err) {
      console.log(err);
    }
  };

 const rejectLoan = async () => {
  try {
    await API.post(`/admin/reject/${id}`);
      await fetchApplication();
      alert("Loan Rejected Successfully");
  } catch (err) {
    console.log(err);
  }
};

  if (loading) {
    return (
      <div className="bank-admin-page"><AdminNav /><h2 style={{ textAlign: "center", marginTop: 100 }}>
        Loading...
      </h2></div>
    );
  }

  if (!application) {
    return (
      <div className="bank-admin-page"><AdminNav /><h2 style={{ textAlign: "center", marginTop: 100 }}>
        Application not found
      </h2></div>
    );
  }

  return (
    <div
      className="bank-admin-page"
      style={{
        minHeight: "100vh",
        background: "#f4f7fb",
        padding: "40px",
      }}
    >
      <AdminNav />
      {/* Header */}

      <div
        className="bank-admin-heading"
        style={{
          background: "linear-gradient(135deg,#1e3c72,#2a5298)",
          color: "#fff",
          padding: "35px",
          borderRadius: "18px",
          boxShadow: "0 12px 35px rgba(0,0,0,.15)",
          marginBottom: "35px",
        }}
      >
        <h1 style={{ margin: 0, fontSize: 34 }}>
          Application review
        </h1>

        <p
          style={{
            marginTop: 10,
            opacity: 0.9,
            fontSize: 17,
          }}
        >
          Review applicant information, uploaded documents and AI prediction
          before making the final approval decision.
        </p>
      </div>

      {/* Application Details */}

      <div
        style={{
          background: "#fff",
          borderRadius: 18,
          padding: 30,
          boxShadow: "0 8px 20px rgba(0,0,0,.08)",
          marginBottom: 30,
        }}
      >
        <h2 style={{ marginBottom: 20 }}>Application details</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))",
            gap: 18,
          }}
        >
          <InfoCard title="Application ID" value={application.id} />
          <InfoCard title="User ID" value={application.user_id} />
          <InfoCard title="Income" value={`₹ ${application.income}`} />
          <InfoCard
            title="Loan Amount"
            value={`₹ ${application.loan_amount}`}
          />
          <InfoCard
            title="Property Area"
            value={application.property_area}
          />
          <InfoCard
            title="Employment"
            value={application.employment_status}
          />
          <InfoCard
            title="Credit History"
            value={application.credit_history}
          />

          <div
            style={{
              background: "#f8fafc",
              padding: 20,
              borderRadius: 12,
              border: "1px solid #eee",
            }}
          >
            <h4 style={{ margin: 0, color: "#666" }}>Status</h4>

            <span
              style={{
                display: "inline-block",
                marginTop: 12,
                padding: "8px 16px",
                borderRadius: 30,
                fontWeight: 700,
                background:
                  application.status === "Approved"
                    ? "#dcfce7"
                    : application.status === "Rejected"
                    ? "#fee2e2"
                    : "#fef3c7",
                color:
                  application.status === "Approved"
                    ? "#15803d"
                    : application.status === "Rejected"
                    ? "#dc2626"
                    : "#b45309",
              }}
            >
              {application.status}
            </span>
          </div>
        </div>
      </div>

      {/* AI Prediction */}

      {application.approval_probability != null && (
        <div
          style={{
            background: "#fff",
            borderRadius: 18,
            padding: 30,
            boxShadow: "0 8px 20px rgba(0,0,0,.08)",
            marginBottom: 30,
          }}
        >
          <h2>Credit assessment</h2>

          <p style={{ background: "#eef5f7", borderLeft: "4px solid #175668", padding: 14, lineHeight: 1.6 }}>
            {application.assessment_notice}
          </p>
          {application.manual_review_required && (
            <div role="status" style={{ background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412", padding: 14, marginTop: 14, borderRadius: 8 }}>
              <strong>Manual review required.</strong> {application.manual_review_reason}
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))",
              gap: 18,
              marginTop: 20,
            }}
          >
            <InfoCard
              title="Demo model score (not calibrated)"
              value={`${application.approval_probability}%`}
            />

            <InfoCard
              title="Risk Level"
              value={application.risk_level}
            />

            <InfoCard
              title="Financial Score"
              value={application.financial_score}
            />

            <InfoCard
              title="Financial Health"
              value={application.financial_health}
            />

            <InfoCard
              title="Monthly EMI"
              value={`₹ ${application.monthly_emi}`}
            />

            <InfoCard
              title="Total Interest"
              value={`₹ ${application.total_interest}`}
            />

            <InfoCard
              title="Total Payment"
              value={`₹ ${application.total_payment}`}
            />
          </div>
          {application.ai_reasons?.length > 0 && <div style={{ marginTop: 24, borderTop: "1px solid #e2e8f0", paddingTop: 18 }}>
            <h3>Local model sensitivity factors</h3>
            <ul style={{ lineHeight: 1.7 }}>{application.ai_reasons.map((reason, index) => <li key={`${index}-${reason}`}>{reason}</li>)}</ul>
          </div>}
        </div>
      )}

      {/* Documents */}

      <div
        style={{
          background: "#fff",
          borderRadius: 18,
          padding: 30,
          boxShadow: "0 8px 20px rgba(0,0,0,.08)",
          marginBottom: 30,
        }}
      >
        <h2>Uploaded documents</h2>
        <p>Review each file separately. Loan decisions do not change document statuses.</p>
        {documentError && <p role="alert">{documentError}</p>}

        <button
          type="button"
          onClick={checkDocumentConsistency}
          disabled={consistencyLoading || application.documents?.length === 0}
          style={{ background: "#2563eb", color: "#fff", border: "none", padding: "11px 16px", borderRadius: 9, fontWeight: 700, cursor: "pointer", marginBottom: 16 }}
        >
          {consistencyLoading ? "Checking document text..." : "Check document consistency"}
        </button>
        {consistencyError && <p style={{ color: "#b91c1c" }}>{consistencyError}</p>}
        {consistency && (
          <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 12, padding: 16, marginBottom: 18 }}>
            <h3 style={{ marginTop: 0 }}>Consistency check</h3>
            <p style={{ color: "#475569" }}>{consistency.summary}</p>
            {consistency.documents.map((document) => (
              <div key={document.document_id} style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12, marginTop: 12 }}>
                <strong>{document.document_type}: {document.status}</strong>
                <ul>{document.findings.map((finding, index) => <li key={index}>{finding}</li>)}</ul>
              </div>
            ))}
          </div>
        )}

        {application.documents?.length > 0 ? (
          application.documents.map((doc) => (
            <div
              key={doc.id}
              style={{
                marginTop: 20,
                border: "1px solid #eee",
                borderRadius: 12,
                padding: 20,
              }}
            >
              <h3>{doc.document_type}</h3>

              <p>📄 {doc.original_filename}</p>
              <button type="button" onClick={() => downloadDocument(doc.id, doc.original_filename).catch(() => alert('File unavailable. Please request a new sample upload.'))}>Download sample</button>

              <p style={{ marginTop: 10 }}>
  <b>Status:</b>{" "}
  {doc.verification_status || "Pending"}
</p>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
                <button type="button" disabled={documentSaving} onClick={() => reviewDocument(doc.id, "Approved")} style={{ padding: "12px 16px", color: "#fff", border: 0 }}>Approve document</button>
                <button type="button" disabled={documentSaving} onClick={() => reviewDocument(doc.id, "Rejected")} style={{ padding: "12px 16px", color: "#fff", border: 0 }}>Reject document</button>
              </div>
            </div>
          ))
        ) : (
          <p>No documents uploaded.</p>
        )}
      </div>

      {/* Buttons */}

      <div
        style={{
          display: "flex",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <ActionButton
          color="#f59e0b"
          onClick={verifyDocuments}
        >
          Refresh AI assessment
        </ActionButton>

        <ActionButton
          color="#16a34a"
          onClick={approveLoan}
        >
          ✅ Approve Loan
        </ActionButton>

        <ActionButton
          color="#dc2626"
          onClick={rejectLoan}
        >
          ❌ Reject Loan
        </ActionButton>

        <ActionButton
          color="#175668"
          onClick={() => exportAssessmentReport(application)}
        >
          Export assessment report
        </ActionButton>
      </div>
    </div>
  );
}

function InfoCard({ title, value }) {
  return (
    <div
      style={{
        background: "#f8fafc",
        padding: 20,
        borderRadius: 12,
        border: "1px solid #eee",
      }}
    >
      <h4
        style={{
          margin: 0,
          color: "#64748b",
          fontSize: 14,
        }}
      >
        {title}
      </h4>

      <h3
        style={{
          marginTop: 10,
          color: "#111827",
        }}
      >
        {value}
      </h3>
    </div>
  );
}

function ActionButton({ children, color, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: color,
        color: "#fff",
        border: "none",
        padding: "16px 28px",
        borderRadius: 12,
        fontSize: 16,
        fontWeight: 600,
        cursor: "pointer",
        boxShadow: "0 10px 20px rgba(0,0,0,.15)",
      }}
    >
      {children}
    </button>
  );
}

export default AdminApplication;
