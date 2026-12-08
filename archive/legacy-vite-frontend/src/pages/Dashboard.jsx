import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

function errMsg(err, fallback = "Something went wrong. Please try again.") {
  const d = err.response?.data;
  return (typeof d?.message === "string" && d.message)
    || (typeof d?.detail === "string" && d.detail)
    || fallback;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const token    = localStorage.getItem("token");
  const email    = localStorage.getItem("email") || "User";

  const [step, setStep] = useState(1);

  const [resumeFile,    setResumeFile]    = useState(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadDone,    setUploadDone]    = useState(false);
  const [uploadMsg,     setUploadMsg]     = useState("");
  const [uploadError,   setUploadError]   = useState("");
  const uploadRef = useRef(null);

  const [jdText,          setJdText]          = useState("");
  const [generateLoading, setGenerateLoading] = useState(false);
  const [generateError,   setGenerateError]   = useState("");

  const [changes,      setChanges]      = useState([]);
  const [jdRequestId,  setJdRequestId]  = useState("");

  const [dlLoading, setDlLoading] = useState(false);
  const [dlError,   setDlError]   = useState("");
  const [dlSuccess, setDlSuccess] = useState("");

  const [pdfFile,    setPdfFile]    = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError,   setPdfError]   = useState("");
  const [pdfSuccess, setPdfSuccess] = useState("");
  const pdfRef = useRef(null);

  useEffect(() => { if (!token) navigate("/login"); }, []);

  const handleUpload = async () => {
    if (!resumeFile) { setUploadError("Please select a .docx file."); return; }
    setUploadError(""); setUploadMsg(""); setUploadLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", resumeFile);
      const res = await api.post("/upload-resume", fd);
      setUploadDone(true);
      const baseMsg = res.data.message || "Resume uploaded successfully.";
      const editable = res.data.editable_paragraphs ?? 0;
      const warning = res.data.warning;
      setUploadMsg(
        warning
          ? `${baseMsg} ${warning}`
          : editable > 0
            ? `${baseMsg} (${editable} paragraphs ready for tailoring.)`
            : baseMsg
      );
      setResumeFile(null);
      if (uploadRef.current) uploadRef.current.value = "";
    } catch (err) {
      if (err.response?.status === 401) { localStorage.clear(); navigate("/login"); return; }
      setUploadError(errMsg(err, "Upload failed. Please try again."));
    } finally {
      setUploadLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!jdText.trim()) { setGenerateError("Please paste a job description."); return; }
    setGenerateError(""); setGenerateLoading(true);
    try {
      const res = await api.post("/generate", { jd_text: jdText });
      setChanges(res.data.changes || []);
      setJdRequestId(res.data.jd_request_id || "");
      setStep(3);
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) { localStorage.clear(); navigate("/login"); return; }
      if (status === 404)
        setGenerateError("Resume not found. Please upload your resume first (Step 1).");
      else if (status === 400)
        setGenerateError(
          errMsg(
            err,
            "No editable sections found. Re-upload your resume with clear headings (Summary, Experience, Skills)."
          )
        );
      else if (status === 502)
        setGenerateError("AI service temporarily unavailable. Please try again in a moment.");
      else
        setGenerateError(errMsg(err, "Generation failed. Please try again."));
    } finally {
      setGenerateLoading(false);
    }
  };

  const handleDownload = async () => {
    setDlError(""); setDlSuccess(""); setDlLoading(true);
    try {
      const res = await api.get("/resume/download-url");
      window.open(res.data.download_url, "_blank", "noopener,noreferrer");
      setDlSuccess("Download link opened in a new tab.");
      setTimeout(() => setDlSuccess(""), 4000);
    } catch (err) {
      const status = err.response?.status;
      if (status === 404)
        setDlError("No resume found. Upload your resume first.");
      else
        setDlError(errMsg(err, "Could not get download link. Please try again."));
    } finally {
      setDlLoading(false);
    }
  };

  const handleConvertPDF = async () => {
    if (!pdfFile) { setPdfError("Please select a .docx file to convert."); return; }
    setPdfError(""); setPdfSuccess(""); setPdfLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", pdfFile);
      const res = await api.post("/convert/convert-pdf", fd, { responseType: "blob" });
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      const a = document.createElement("a");
      a.href = url; a.download = "resume.pdf"; a.click();
      window.URL.revokeObjectURL(url);
      setPdfSuccess("PDF downloaded successfully.");
      setTimeout(() => setPdfSuccess(""), 4000);
      setPdfFile(null);
      if (pdfRef.current) pdfRef.current.value = "";
    } catch (err) {
      const status = err.response?.status;
      if (status === 500)
        setPdfError("PDF conversion unavailable on this server (LibreOffice not installed).");
      else if (status === 400)
        setPdfError(errMsg(err, "Invalid file. Only .docx files are accepted."));
      else
        setPdfError(errMsg(err, "PDF conversion failed. Please try again."));
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div style={s.page}>

      {/* ── Header ── */}
      <div style={s.header}>
        <div>
          <h1 style={s.headerTitle}>👋 Welcome back</h1>
          <p style={s.headerSub}>{email}</p>
        </div>
        <span style={s.loggedInBadge}>✅ Logged In</span>
      </div>

      {/* ── Step indicator ── */}
      <div style={s.stepsRow}>
        {[
          { n: 1, label: "Upload Resume" },
          { n: 2, label: "Paste JD" },
          { n: 3, label: "Review Changes" },
        ].map(({ n, label }, i) => (
          <div key={n} style={{ display: "flex", alignItems: "center", flex: i < 2 ? "auto" : undefined }}>
            <div
              style={{
                ...s.stepItem,
                ...(step === n ? s.stepActive : {}),
                ...(step > n  ? s.stepDone  : {}),
                ...(n > step  ? { cursor: "default" } : { cursor: "pointer" }),
              }}
              onClick={() => { if (n <= step) setStep(n); }}
            >
              <span style={{
                ...s.stepBubble,
                ...(step === n ? s.stepBubbleActive : {}),
                ...(step > n  ? s.stepBubbleDone  : {}),
              }}>
                {step > n ? "✓" : n}
              </span>
              {label}
            </div>
            {i < 2 && <div style={s.stepLine} />}
          </div>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════════
          STEP 1 — Upload Resume
      ════════════════════════════════════════════════════════════ */}
      {step === 1 && (
        <div style={s.card}>
          <h2 style={s.cardTitle}>📄 Upload Your Resume</h2>
          <p style={s.cardDesc}>
            Upload your current resume as a <strong>.docx</strong> file.
            It will be stored and parsed so the AI can suggest targeted improvements.
          </p>

          {uploadMsg   && <Msg type="success">{uploadMsg}</Msg>}
          {uploadError && <Msg type="error">{uploadError}</Msg>}

          <label style={s.fileLabel}>
            <input
              ref={uploadRef}
              type="file"
              accept=".docx"
              style={{ display: "none" }}
              onChange={e => {
                setResumeFile(e.target.files[0] || null);
                setUploadError(""); setUploadMsg("");
              }}
            />
            <span style={s.filePicker}>
              {resumeFile ? `📎 ${resumeFile.name}` : "📂 Choose .docx file"}
            </span>
          </label>
          {resumeFile && (
            <p style={s.fileSize}>{(resumeFile.size / 1024).toFixed(1)} KB</p>
          )}

          <div style={s.btnRow}>
            <Btn
              primary
              loading={uploadLoading}
              disabled={uploadLoading || !resumeFile}
              onClick={handleUpload}
            >
              {uploadLoading ? "Uploading..." : "Upload Resume"}
            </Btn>
          </div>

          {uploadDone && (
            <div style={s.continueBox}>
              <p style={{ margin: 0, color: "#166534", fontWeight: 600 }}>
                ✅ Resume uploaded! Ready to paste a job description.
              </p>
              <Btn primary onClick={() => setStep(2)}>
                Continue → Paste JD
              </Btn>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════
          STEP 2 — Paste JD & Generate
      ════════════════════════════════════════════════════════════ */}
      {step === 2 && (
        <div style={s.card}>
          <h2 style={s.cardTitle}>🧠 Paste Job Description</h2>
          <p style={s.cardDesc}>
            Paste the full job description. The AI will suggest minor, targeted edits
            to help your resume match this role — without rewriting your experience.
          </p>

          {generateError && <Msg type="error">{generateError}</Msg>}

          <textarea
            style={s.textarea}
            rows={13}
            placeholder={"Paste the full Job Description here...\n\nExample:\nWe are looking for a Flutter Developer with strong experience in Dart, Firebase..."}
            value={jdText}
            onChange={e => { setJdText(e.target.value); setGenerateError(""); }}
          />
          <div style={s.textareaFooter}>
            <span style={s.charCount}>{jdText.length} characters</span>
            {jdText.length > 0 && (
              <button style={s.clearBtn} onClick={() => { setJdText(""); setGenerateError(""); }}>
                Clear
              </button>
            )}
          </div>

          <div style={s.btnRow}>
            <Btn onClick={() => setStep(1)}>← Back</Btn>
            <Btn
              primary
              loading={generateLoading}
              disabled={generateLoading || !jdText.trim()}
              onClick={handleGenerate}
              style={{ flex: 1 }}
            >
              {generateLoading
                ? "⏳ Generating… (may take 15–30s)"
                : "Generate Tailored Resume ✨"}
            </Btn>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════
          STEP 3 — Review Changes
      ════════════════════════════════════════════════════════════ */}
      {step === 3 && (
        <div style={s.card}>
          <div style={s.resultHeader}>
            <h2 style={s.cardTitle}>✨ Suggested Changes</h2>
            {jdRequestId && (
              <span style={s.reqIdBadge}>Request ID: {jdRequestId}</span>
            )}
          </div>

          {changes.length === 0 ? (
            <Msg type="info">
              ✅ Your resume already matches this JD well. No changes suggested.
            </Msg>
          ) : (
            <>
              <p style={s.cardDesc}>
                <strong>{changes.length}</strong> suggested change
                {changes.length !== 1 ? "s" : ""} — review each one below.
              </p>

              <div style={s.changesList}>
                {changes.map((c) => (
                  <div key={c.index} style={s.changeCard}>
                    <div style={s.changeMeta}>
                      <span style={s.sectionBadge}>{c.section}</span>
                      <span style={s.idxBadge}>node #{c.index}</span>
                    </div>
                    <div style={s.sideBySide}>
                      <div style={s.sideBox}>
                        <div style={s.sideLabel}>Original</div>
                        <div style={{ ...s.sideText, ...s.sideOld }}>{c.original}</div>
                      </div>
                      <div style={s.arrow}>→</div>
                      <div style={s.sideBox}>
                        <div style={s.sideLabel}>Suggested</div>
                        <div style={{ ...s.sideText, ...s.sideNew }}>{c.suggested}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          <div style={s.btnRow}>
            <Btn onClick={() => setStep(2)}>← Try Different JD</Btn>
            <Btn onClick={() => {
              setStep(1);
              setChanges([]); setJdRequestId(""); setJdText("");
              setUploadDone(false); setUploadMsg("");
            }}>
              Upload New Resume
            </Btn>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════
          TOOLS PANEL — always visible
      ════════════════════════════════════════════════════════════ */}
      <div style={s.toolsSection}>
        <h3 style={s.toolsTitle}>🛠 Tools</h3>

        <div style={s.toolsGrid}>

          {/* Download DOCX */}
          <div style={s.toolCard}>
            <h4 style={s.toolCardTitle}>📥 Download Resume</h4>
            <p style={s.toolCardDesc}>
              Get a signed download link for your uploaded resume DOCX (valid 1 hour).
            </p>
            {dlError   && <Msg type="error">{dlError}</Msg>}
            {dlSuccess && <Msg type="success">{dlSuccess}</Msg>}
            <Btn
              primary
              loading={dlLoading}
              disabled={dlLoading}
              onClick={handleDownload}
            >
              {dlLoading ? "Fetching link…" : "Download DOCX"}
            </Btn>
          </div>

          {/* Convert to PDF */}
          <div style={s.toolCard}>
            <h4 style={s.toolCardTitle}>🔄 Convert to PDF</h4>
            <p style={s.toolCardDesc}>
              Upload a .docx file and download it as a PDF.
              <span style={s.note}> (Requires LibreOffice on the server.)</span>
            </p>
            {pdfError   && <Msg type="error">{pdfError}</Msg>}
            {pdfSuccess && <Msg type="success">{pdfSuccess}</Msg>}
            <label style={s.fileLabel}>
              <input
                ref={pdfRef}
                type="file"
                accept=".docx"
                style={{ display: "none" }}
                onChange={e => { setPdfFile(e.target.files[0] || null); setPdfError(""); setPdfSuccess(""); }}
              />
              <span style={s.filePicker}>
                {pdfFile ? `📎 ${pdfFile.name}` : "📂 Choose .docx file"}
              </span>
            </label>
            {pdfFile && (
              <p style={s.fileSize}>{(pdfFile.size / 1024).toFixed(1)} KB</p>
            )}
            <Btn
              primary
              loading={pdfLoading}
              disabled={pdfLoading || !pdfFile}
              onClick={handleConvertPDF}
            >
              {pdfLoading ? "Converting…" : "Convert & Download PDF"}
            </Btn>
          </div>

        </div>
      </div>

    </div>
  );
}


function Btn({ children, primary, loading, disabled, onClick, style = {} }) {
  return (
    <button
      style={{
        ...(primary ? s.btnPrimary : s.btnSecondary),
        opacity: loading || disabled ? 0.6 : 1,
        ...style,
      }}
      onClick={onClick}
      disabled={disabled || loading}
    >
      {children}
    </button>
  );
}

function Msg({ type, children }) {
  const base = {
    padding: "0.7rem 1rem", borderRadius: "8px",
    fontSize: "0.88rem", fontWeight: 500,
  };
  const map = {
    success: { background: "#dcfce7", color: "#166534" },
    error:   { background: "#fee2e2", color: "#b91c1c" },
    info:    { background: "#e0f2fe", color: "#0369a1" },
  };
  return <div style={{ ...base, ...map[type] }}>{children}</div>;
}

const s = {
  page: {
    minHeight: "90vh", background: "#f0f4ff",
    padding: "2rem", maxWidth: "860px", margin: "0 auto",
    display: "flex", flexDirection: "column", gap: "1.5rem",
  },

  header: {
    background: "linear-gradient(135deg, #4f46e5, #7c3aed)",
    borderRadius: "14px", padding: "1.6rem 2rem",
    display: "flex", justifyContent: "space-between", alignItems: "center",
    color: "#fff",
  },
  headerTitle: { margin: 0, fontSize: "1.7rem", fontWeight: 700 },
  headerSub: { margin: "0.3rem 0 0", opacity: 0.85, fontSize: "0.95rem" },
  loggedInBadge: {
    background: "rgba(255,255,255,0.18)", padding: "0.45rem 1rem",
    borderRadius: "20px", fontSize: "0.85rem", fontWeight: 600,
  },

  stepsRow: {
    background: "#fff", borderRadius: "12px", padding: "1rem 1.5rem",
    boxShadow: "0 2px 12px rgba(0,0,0,0.07)",
    display: "flex", alignItems: "center",
  },
  stepItem: {
    display: "flex", alignItems: "center", gap: "0.5rem",
    fontSize: "0.92rem", fontWeight: 500, color: "#888",
    padding: "0.3rem 0.6rem", borderRadius: "8px",
  },
  stepActive: { color: "#4f46e5", background: "#ede9fe" },
  stepDone:   { color: "#166534" },
  stepBubble: {
    width: 26, height: 26, borderRadius: "50%", background: "#e5e7eb",
    color: "#888", display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: "0.78rem", fontWeight: 700, flexShrink: 0,
  },
  stepBubbleActive: { background: "#4f46e5", color: "#fff" },
  stepBubbleDone:   { background: "#16a34a", color: "#fff" },
  stepLine: { flex: 1, height: 2, background: "#e5e7eb", margin: "0 0.5rem" },

  card: {
    background: "#fff", borderRadius: "14px", padding: "2rem",
    boxShadow: "0 2px 16px rgba(0,0,0,0.08)",
    display: "flex", flexDirection: "column", gap: "1rem",
  },
  cardTitle: { margin: 0, fontSize: "1.25rem", color: "#1a1a2e", fontWeight: 700 },
  cardDesc:  { margin: 0, color: "#666", fontSize: "0.9rem", lineHeight: "1.6" },

  fileLabel: { cursor: "pointer" },
  filePicker: {
    display: "inline-block",
    padding: "0.7rem 1.2rem", borderRadius: "8px",
    border: "2px dashed #c7d2fe", background: "#f8f9ff",
    color: "#4f46e5", fontWeight: 600, fontSize: "0.9rem",
    cursor: "pointer",
  },
  fileSize: { margin: 0, color: "#888", fontSize: "0.82rem" },

  btnRow: { display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" },
  btnPrimary: {
    padding: "0.8rem 1.3rem", background: "#4f46e5", color: "#fff",
    border: "none", borderRadius: "8px", fontWeight: 600,
    cursor: "pointer", fontSize: "0.92rem",
  },
  btnSecondary: {
    padding: "0.8rem 1.3rem", background: "#f1f5f9", color: "#475569",
    border: "none", borderRadius: "8px", fontWeight: 600,
    cursor: "pointer", fontSize: "0.92rem",
  },

  textarea: {
    width: "100%", padding: "1rem", borderRadius: "10px",
    border: "1.5px solid #e0e7ff", fontSize: "0.9rem",
    lineHeight: "1.6", resize: "vertical", outline: "none",
    fontFamily: "inherit", color: "#1a1a2e", background: "#f8f9ff",
    boxSizing: "border-box",
  },
  textareaFooter: {
    display: "flex", justifyContent: "space-between", alignItems: "center",
    marginTop: "-0.5rem",
  },
  charCount: { fontSize: "0.78rem", color: "#aaa" },
  clearBtn: {
    fontSize: "0.78rem", color: "#ef4444",
    background: "none", border: "none", cursor: "pointer", fontWeight: 600,
  },

  continueBox: {
    background: "#f0fdf4", border: "1px solid #bbf7d0",
    borderRadius: "10px", padding: "1rem 1.2rem",
    display: "flex", justifyContent: "space-between", alignItems: "center",
    gap: "1rem", flexWrap: "wrap",
  },

  resultHeader: {
    display: "flex", justifyContent: "space-between",
    alignItems: "flex-start", flexWrap: "wrap", gap: "0.5rem",
  },
  reqIdBadge: {
    fontSize: "0.75rem", color: "#6b7280", background: "#f3f4f6",
    padding: "0.3rem 0.7rem", borderRadius: "20px",
  },
  changesList: { display: "flex", flexDirection: "column", gap: "0.9rem" },
  changeCard: {
    border: "1px solid #e0e7ff", borderRadius: "10px",
    padding: "1rem", background: "#fafbff",
    display: "flex", flexDirection: "column", gap: "0.6rem",
  },
  changeMeta: { display: "flex", gap: "0.5rem", alignItems: "center" },
  sectionBadge: {
    fontSize: "0.75rem", fontWeight: 700, padding: "0.2rem 0.6rem",
    borderRadius: "20px", background: "#ede9fe", color: "#4f46e5",
    textTransform: "capitalize",
  },
  idxBadge: {
    fontSize: "0.72rem", color: "#9ca3af", background: "#f3f4f6",
    padding: "0.2rem 0.5rem", borderRadius: "20px",
  },
  sideBySide: {
    display: "flex", gap: "0.75rem", alignItems: "flex-start",
    flexWrap: "wrap",
  },
  sideBox: { flex: 1, minWidth: "200px", display: "flex", flexDirection: "column", gap: "0.3rem" },
  sideLabel: { fontSize: "0.73rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.05em" },
  sideText: { fontSize: "0.88rem", lineHeight: "1.55", padding: "0.6rem 0.8rem", borderRadius: "6px" },
  sideOld: { background: "#fff4f4", color: "#7f1d1d", border: "1px solid #fecaca" },
  sideNew: { background: "#f0fdf4", color: "#14532d", border: "1px solid #bbf7d0" },
  arrow: {
    fontSize: "1.2rem", color: "#9ca3af",
    alignSelf: "center", flexShrink: 0, paddingTop: "1.4rem",
  },

  toolsSection: {
    background: "#fff", borderRadius: "14px", padding: "1.8rem",
    boxShadow: "0 2px 16px rgba(0,0,0,0.08)",
    display: "flex", flexDirection: "column", gap: "1rem",
  },
  toolsTitle: { margin: 0, fontSize: "1.1rem", color: "#1a1a2e", fontWeight: 700 },
  toolsGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" },
  toolCard: {
    border: "1px solid #e0e7ff", borderRadius: "10px",
    padding: "1.2rem", background: "#fafbff",
    display: "flex", flexDirection: "column", gap: "0.75rem",
  },
  toolCardTitle: { margin: 0, fontSize: "1rem", fontWeight: 700, color: "#1a1a2e" },
  toolCardDesc:  { margin: 0, fontSize: "0.85rem", color: "#666", lineHeight: "1.55" },
  note: { color: "#9ca3af", fontSize: "0.8rem" },
};
