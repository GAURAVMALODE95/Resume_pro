import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import ChangeCard from "@/components/ChangeCard";
import { useApp } from "@/context/AppContext";
import { applyAcceptedChanges } from "@/lib/docxPatch";
import {
  convertToDocx,
  convertToPdf,
  downloadBlob,
  generateChanges,
  getResumeDownloadUrl,
} from "@/api/resumeApi";
import { getApiErrorMessage } from "@/api/client";

const SAMPLE_JD = `Senior Frontend Engineer · Remote

We're looking for someone obsessed with craft — bold typography, hard shadows, deliberate motion. You'll ship a design system used by millions and partner closely with product to translate ideas into pixel-perfect UI.

Requirements:
• 5+ years React, TypeScript, Tailwind
• Strong fundamentals in accessibility, performance, motion
• Eye for layout, type, color
• Bonus: contributions to OSS UI libraries`;

const REBUILD_DEBOUNCE_MS = 1200;

export default function DashboardPage() {
  const {
    resume,
    freeUsed,
    setFreeUsed,
    setPaywallOpen,
    addHistory,
    logout,
  } = useApp();
  const navigate = useNavigate();

  const [jd, setJd] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | loading | result
  const [loadingStep, setLoadingStep] = useState("");
  const [error, setError] = useState("");

  const [changes, setChanges] = useState([]);
  const [jdRequestId, setJdRequestId] = useState("");
  const [decisions, setDecisions] = useState({});

  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [previewUpdating, setPreviewUpdating] = useState(false);
  const [previewOutdated, setPreviewOutdated] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  const originalDocxBytesRef = useRef(null);
  const rebuildDebounceRef = useRef(null);
  const rebuildAbortRef = useRef(null);
  const pdfBlobUrlRef = useRef("");
  const decisionsRef = useRef({});

  useEffect(() => {
    decisionsRef.current = decisions;
  }, [decisions]);

  useEffect(() => {
    return () => {
      if (rebuildDebounceRef.current) clearTimeout(rebuildDebounceRef.current);
      rebuildAbortRef.current?.abort();
      if (pdfBlobUrlRef.current) URL.revokeObjectURL(pdfBlobUrlRef.current);
    };
  }, []);

  const pendingChanges = useMemo(
    () =>
      changes.filter((c) => (decisions[c.index] || "accepted") !== "rejected"),
    [changes, decisions]
  );

  const counts = useMemo(() => {
    let applied = 0;
    let reverted = 0;
    for (const c of changes) {
      const d = decisions[c.index] || "accepted";
      if (d === "accepted") applied++;
      else reverted++;
    }
    return { applied, reverted, total: changes.length };
  }, [changes, decisions]);

  const buildPatchedBytes = useCallback(() => {
    if (!originalDocxBytesRef.current) {
      throw new Error("Resume not loaded.");
    }
    return applyAcceptedChanges(
      originalDocxBytesRef.current,
      changes,
      decisions
    );
  }, [changes, decisions]);

  const rebuildPreview = useCallback(
    async ({ immediate = false } = {}) => {
      if (rebuildDebounceRef.current) {
        clearTimeout(rebuildDebounceRef.current);
        rebuildDebounceRef.current = null;
      }

      const run = async () => {
        if (!originalDocxBytesRef.current) return;
        rebuildAbortRef.current?.abort();
        const ac = new AbortController();
        rebuildAbortRef.current = ac;
        setPreviewUpdating(true);
        try {
          const patched = applyAcceptedChanges(
            originalDocxBytesRef.current,
            changes,
            decisions
          );
          const blob = await convertToPdf(patched);
          if (ac.signal.aborted) return;
          const url = URL.createObjectURL(blob);
          setPdfBlobUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            pdfBlobUrlRef.current = url;
            return url;
          });
          setPreviewOutdated(false);
        } catch (err) {
          if (err?.name === "CanceledError" || err?.code === "ERR_CANCELED") {
            return;
          }
          if (err?.response?.status === 401) {
            logout();
            navigate("/auth");
            return;
          }
          setError(
            getApiErrorMessage(
              err,
              "Could not generate PDF preview. Downloads may still work."
            )
          );
        } finally {
          if (!ac.signal.aborted) setPreviewUpdating(false);
        }
      };

      if (immediate) {
        await run();
        return;
      }
      rebuildDebounceRef.current = setTimeout(() => {
        rebuildDebounceRef.current = null;
        run();
      }, REBUILD_DEBOUNCE_MS);
    },
    [changes, decisions, logout, navigate]
  );

  const handleReject = (changeIndex) => {
    const next = { ...decisionsRef.current, [changeIndex]: "rejected" };
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  };

  const undoAll = () => {
    const next = { ...decisionsRef.current };
    for (const c of changes) next[c.index] = "rejected";
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  };

  const reapplyAll = () => {
    const next = { ...decisionsRef.current };
    for (const c of changes) next[c.index] = "accepted";
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  };

  const handleGenerate = async () => {
    if (!jd.trim() || jd.trim().length < 50) {
      setError("Job description must be at least 50 characters.");
      return;
    }
    if (!resume) return;

    if (freeUsed) {
      setPaywallOpen(true);
      return;
    }

    setError("");
    setDownloadError("");
    setPhase("loading");
    setLoadingStep("Asking AI and fetching your resume…");
    setChanges([]);
    setDecisions({});
    setJdRequestId("");
    setPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      pdfBlobUrlRef.current = "";
      return "";
    });
    originalDocxBytesRef.current = null;

    try {
      const [genData, urlData] = await Promise.all([
        generateChanges(jd.trim()),
        getResumeDownloadUrl(),
      ]);

      if (!urlData?.download_url) {
        throw new Error("Could not load resume download URL.");
      }

      setLoadingStep("Downloading your resume…");
      const docxRes = await fetch(urlData.download_url);
      if (!docxRes.ok) throw new Error("Could not download your resume file.");
      const bytes = await docxRes.arrayBuffer();
      originalDocxBytesRef.current = bytes;

      const newChanges = Array.isArray(genData?.changes) ? genData.changes : [];
      const newDecisions = {};
      for (const c of newChanges) newDecisions[c.index] = "accepted";

      setChanges(newChanges);
      setJdRequestId(genData?.jd_request_id || "");
      setDecisions(newDecisions);
      decisionsRef.current = newDecisions;

      setLoadingStep("Building PDF preview…");
      const patched = applyAcceptedChanges(bytes, newChanges, newDecisions);
      const pdfBlob = await convertToPdf(patched);
      const url = URL.createObjectURL(pdfBlob);
      setPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        pdfBlobUrlRef.current = url;
        return url;
      });

      addHistory({
        id: Date.now(),
        jdPreview: jd.slice(0, 80),
        fileName: `resume-tailored-${Date.now().toString(36)}.pdf`,
        changeCount: newChanges.length,
        jdRequestId: genData?.jd_request_id || "",
        generatedAt: new Date().toLocaleString(),
        pdfBlob,
      });

      setFreeUsed(true);
      setPhase("result");
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
        navigate("/auth");
        return;
      }
      if (err?.response?.status === 404) {
        setError("No resume found. Please upload a .docx first.");
        setPhase("idle");
        return;
      }
      setError(getApiErrorMessage(err));
      setPhase("idle");
    } finally {
      setLoadingStep("");
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadBusy) return;
    setDownloadError("");
    setDownloadBusy("pdf");
    try {
      const patched = buildPatchedBytes();
      const blob = await convertToPdf(patched);
      downloadBlob(blob, "resume_tailored.pdf");
    } catch (err) {
      setDownloadError(getApiErrorMessage(err, "PDF download failed."));
    } finally {
      setDownloadBusy(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (downloadBusy) return;
    setDownloadError("");
    setDownloadBusy("docx");
    try {
      const patched = buildPatchedBytes();
      const blob = await convertToDocx(patched);
      downloadBlob(blob, "resume_tailored.docx");
    } catch (err) {
      setDownloadError(getApiErrorMessage(err, "DOCX download failed."));
    } finally {
      setDownloadBusy(null);
    }
  };

  const handleReset = () => {
    setPhase("idle");
    setError("");
    setDownloadError("");
    setChanges([]);
    setDecisions({});
    setJdRequestId("");
    setPreviewOutdated(false);
    originalDocxBytesRef.current = null;
    setPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      pdfBlobUrlRef.current = "";
      return "";
    });
  };

  const charCount = jd.length;
  const wordCount = jd.trim() ? jd.trim().split(/\s+/).length : 0;

  return (
    <>
      <Navbar />
      <main className="relative max-w-[1400px] mx-auto px-6 lg:px-10 py-10 lg:py-14 pb-28">
        <div
          aria-hidden
          className="absolute top-4 right-2 lg:right-10 w-28 h-28 lg:w-44 lg:h-44 rounded-full bg-bauhaus-red border-[3px] border-black animate-spin-slow pointer-events-none"
        />
        <div
          aria-hidden
          className="absolute top-6 right-6 lg:right-14 w-8 h-8 bg-bauhaus-yellow border-[3px] border-black pointer-events-none"
        />

        <div className="relative z-10 mb-10 lg:mb-14">
          <p className="bh-eyebrow">── DASHBOARD</p>
          <div className="flex flex-wrap items-end justify-between gap-4 mt-2">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold uppercase leading-[0.95] tracking-tight max-w-2xl">
              Tailor your resume{" "}
              <span className="bg-bauhaus-yellow px-2 border-[3px] border-black">
                to any job.
              </span>
            </h1>
            {resume ? (
              <div
                data-testid="resume-pill"
                className="bg-white border-[3px] border-black shadow-bauhaus px-4 py-2 flex items-center gap-3 max-w-full"
              >
                <span className="w-3 h-3 bg-bauhaus-blue border-2 border-black shrink-0" />
                <div className="min-w-0">
                  <p className="bh-eyebrow text-bauhaus-ink/60">Master resume</p>
                  <p className="font-semibold truncate max-w-[220px]">
                    {resume.name}
                  </p>
                </div>
              </div>
            ) : (
              <Link
                to="/upload"
                data-testid="resume-pill"
                className="bg-bauhaus-yellow border-[3px] border-black shadow-bauhaus px-4 py-2 flex items-center gap-3 max-w-full hover:shadow-none hover:translate-x-0.5 hover:translate-y-0.5 transition-all"
              >
                <span className="w-3 h-3 bg-bauhaus-red border-2 border-black shrink-0" />
                <div className="min-w-0">
                  <p className="bh-eyebrow text-bauhaus-ink/60">Master resume</p>
                  <p className="font-semibold uppercase">Upload file →</p>
                </div>
              </Link>
            )}
          </div>
        </div>

        {phase !== "result" && (
          <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-8 lg:gap-12 relative z-10">
            <section>
              <div className="flex items-center justify-between mb-3">
                <label className="bh-eyebrow" htmlFor="jd-textarea">
                  ◼ Paste Job Description
                </label>
                <button
                  type="button"
                  data-testid="sample-jd-btn"
                  onClick={() => setJd(SAMPLE_JD)}
                  className="bh-eyebrow underline decoration-2 underline-offset-4 hover:text-bauhaus-red"
                >
                  use sample →
                </button>
              </div>
              <div className="relative">
                <textarea
                  id="jd-textarea"
                  data-testid="jd-textarea"
                  value={jd}
                  onChange={(e) => setJd(e.target.value)}
                  disabled={phase === "loading"}
                  placeholder="// paste the full JD here — title, requirements, responsibilities…"
                  className="w-full h-[420px] lg:h-[560px] p-5 bg-white border-[3px] border-black shadow-bauhaus-lg font-mono text-sm leading-relaxed resize-none focus:outline-none placeholder:text-bauhaus-ink/30 disabled:opacity-60"
                />
                <div className="absolute bottom-3 right-4 bh-eyebrow text-bauhaus-ink/50 bg-white px-2 py-1 border-2 border-black">
                  {wordCount} words · {charCount} chars
                </div>
              </div>
            </section>

            <aside className="bg-white border-[3px] border-black shadow-bauhaus-lg p-6 lg:p-8 h-fit lg:sticky lg:top-24">
              {phase === "idle" && (
                <div data-testid="action-panel-idle">
                  <div className="flex items-center gap-3">
                    <div className="relative w-10 h-10">
                      <div className="absolute inset-0 bg-bauhaus-red border-2 border-black" />
                      <div className="absolute -right-2 -bottom-2 w-6 h-6 bg-bauhaus-blue border-2 border-black" />
                    </div>
                    <div>
                      <p className="bh-eyebrow text-bauhaus-ink/60">ResumeForge</p>
                      <p className="text-lg font-bold uppercase leading-tight">
                        One press. One fit.
                      </p>
                    </div>
                  </div>

                  <p className="mt-6 text-bauhaus-ink/80 leading-relaxed">
                    We'll rewrite editable lines on your master DOCX to mirror
                    the JD, then show a live PDF preview with accept/reject
                    controls.
                  </p>

                  <ul className="mt-5 space-y-2 bh-eyebrow text-bauhaus-ink/70">
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 bg-black" />
                      AI suggestions per section
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 bg-bauhaus-red" />
                      Reject any change
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="w-2 h-2 bg-bauhaus-blue" />
                      Live PDF + DOCX download
                    </li>
                  </ul>

                  {error && (
                    <p className="mt-4 bg-bauhaus-red text-white px-3 py-2 border-2 border-black text-sm font-semibold">
                      {error}
                    </p>
                  )}

                  <button
                    data-testid="generate-btn"
                    disabled={
                      !resume || !jd.trim() || jd.trim().length < 50
                    }
                    onClick={handleGenerate}
                    className={`mt-8 w-full h-20 text-xl font-bold uppercase tracking-wide border-[3px] border-black transition-all ${
                      resume && jd.trim() && jd.trim().length >= 50
                        ? "bg-black text-white shadow-bauhaus-xl hover:shadow-none hover:translate-x-1 hover:translate-y-1"
                        : "bg-bauhaus-ink/10 text-bauhaus-ink/40 cursor-not-allowed"
                    }`}
                  >
                    Generate Optimized Resume →
                  </button>

                  <p className="mt-4 bh-eyebrow text-bauhaus-ink/50 text-center">
                    {!resume
                      ? "◼ UPLOAD A MASTER DOCX TO GENERATE"
                      : freeUsed
                        ? "◼ FREE CREDIT USED — UPGRADE ON NEXT GEN"
                        : "1 free optimization included · JD min 50 chars"}
                  </p>
                </div>
              )}

              {phase === "loading" && (
                <div data-testid="action-panel-loading" className="py-8">
                  <p className="bh-eyebrow mb-4">── WORKING</p>
                  <div className="w-16 h-16 border-[3px] border-black border-t-bauhaus-red animate-spin mb-6" />
                  <p className="text-2xl font-bold uppercase leading-tight">
                    Rewriting…
                  </p>
                  <p className="mt-3 text-bauhaus-ink/70">{loadingStep}</p>
                </div>
              )}
            </aside>
          </div>
        )}

        {phase === "result" && (
          <div className="relative z-10 space-y-6">
            <div className="bg-white border-[3px] border-black shadow-bauhaus-lg px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-lg font-bold uppercase">
                  {counts.total === 0
                    ? "No changes suggested — already a strong match"
                    : `${counts.applied} of ${counts.total} changes applied`}
                </p>
                {counts.reverted > 0 && (
                  <p className="bh-eyebrow text-bauhaus-ink/60 mt-1">
                    {counts.reverted} rejected
                  </p>
                )}
                {jdRequestId && (
                  <p className="font-mono text-[10px] text-bauhaus-ink/40 mt-1">
                    {jdRequestId}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previewOutdated && (
                  <button
                    type="button"
                    onClick={() => rebuildPreview({ immediate: true })}
                    disabled={previewUpdating}
                    className="h-11 px-4 bg-bauhaus-yellow border-[3px] border-black font-bold uppercase text-xs tracking-wide disabled:opacity-50"
                  >
                    {previewUpdating ? "Updating…" : "Final Preview"}
                  </button>
                )}
                {counts.total > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={reapplyAll}
                      disabled={counts.reverted === 0}
                      className="h-11 px-4 bg-white border-[3px] border-black font-bold uppercase text-xs tracking-wide disabled:opacity-40"
                    >
                      Re-apply All
                    </button>
                    <button
                      type="button"
                      onClick={undoAll}
                      disabled={counts.applied === 0}
                      className="h-11 px-4 bg-white border-[3px] border-black font-bold uppercase text-xs tracking-wide disabled:opacity-40"
                    >
                      Undo All
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleDownloadDocx}
                  disabled={!!downloadBusy}
                  className="h-11 px-4 bg-white border-[3px] border-black font-bold uppercase text-xs tracking-wide disabled:opacity-50"
                >
                  {downloadBusy === "docx" ? "Preparing…" : "↓ DOCX"}
                </button>
                <button
                  type="button"
                  data-testid="download-pdf-btn"
                  onClick={handleDownloadPdf}
                  disabled={!!downloadBusy}
                  className="h-11 px-4 bg-black text-white border-[3px] border-black font-bold uppercase text-xs tracking-wide disabled:opacity-50"
                >
                  {downloadBusy === "pdf" ? "Generating…" : "↓ PDF"}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="h-11 px-4 bh-eyebrow underline decoration-2"
                >
                  ← New JD
                </button>
              </div>
              {downloadError && (
                <p className="w-full bg-bauhaus-red text-white px-3 py-2 border-2 border-black text-sm font-semibold">
                  {downloadError}
                </p>
              )}
              {error && (
                <p className="w-full bg-bauhaus-yellow px-3 py-2 border-2 border-black text-sm font-semibold">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-col lg:flex-row items-start gap-6">
              <div className="relative flex-1 w-full bg-white border-[3px] border-black shadow-bauhaus-lg overflow-hidden min-h-[70vh]">
                {previewUpdating && (
                  <div className="absolute right-3 top-3 z-10 bg-bauhaus-yellow px-3 py-1 border-2 border-black bh-eyebrow">
                    Updating preview…
                  </div>
                )}
                {previewOutdated && !previewUpdating && pdfBlobUrl && (
                  <div className="absolute left-3 top-3 z-10 bg-white px-3 py-1 border-2 border-black bh-eyebrow">
                    Preview outdated — click Final Preview
                  </div>
                )}
                {pdfBlobUrl ? (
                  <iframe
                    title="Resume preview"
                    src={pdfBlobUrl}
                    className="w-full border-0"
                    style={{ height: "calc(100vh - 220px)", minHeight: "70vh" }}
                  />
                ) : (
                  <div className="flex items-center justify-center h-[70vh] text-bauhaus-ink/50">
                    No preview available
                  </div>
                )}
              </div>

              {counts.total > 0 && (
                <aside className="w-full lg:w-[380px] shrink-0 space-y-3 max-h-[calc(100vh-220px)] overflow-y-auto">
                  {pendingChanges.length === 0 ? (
                    <div className="bg-white border-[3px] border-black p-4 text-sm text-bauhaus-ink/70">
                      All changes rejected. Re-apply All or Final Preview to see
                      the original resume.
                    </div>
                  ) : (
                    pendingChanges.map((change) => (
                      <ChangeCard
                        key={change.index}
                        change={change}
                        onReject={handleReject}
                      />
                    ))
                  )}
                </aside>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
