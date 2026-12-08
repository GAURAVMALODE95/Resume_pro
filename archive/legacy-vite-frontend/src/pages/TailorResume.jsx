import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PizZip from "pizzip";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const W_NAMESPACE =
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const REBUILD_DEBOUNCE_MS = 1200;

const getFirebaseToken = () => localStorage.getItem("token");

const authHeaders = (extra = {}) => {
  const t = getFirebaseToken();
  return { ...extra, ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};

async function readErrorMessage(res) {
  try {
    const data = await res.json();
    if (typeof data?.message === "string") return data.message;
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

function getNonEmptyTextNodes(xmlDoc) {
  return Array.from(xmlDoc.getElementsByTagName("*")).filter(
    (n) =>
      n.localName === "t" &&
      n.textContent !== null &&
      n.textContent.length > 0
  );
}

function getTextNodesInParagraph(paragraph) {
  return Array.from(paragraph.getElementsByTagName("*")).filter(
    (n) => n.localName === "t"
  );
}

/** Walk up to the containing <w:p> for a <w:t> node. */
function findParagraphParent(tNode) {
  let el = tNode.parentNode;
  while (el) {
    if (el.localName === "p") return el;
    el = el.parentNode;
  }
  return null;
}

/**
 * A resume "node" can span multiple <w:t> runs inside one <w:p>.
 * We only edit the anchor run; every other <w:t> in that paragraph must be
 * cleared or the original text still renders (duplicate lines in preview/PDF).
 */
function clearOtherTextInParagraph(anchor) {
  const paragraph = findParagraphParent(anchor);
  if (!paragraph) return;
  const runs = getTextNodesInParagraph(paragraph);
  for (let i = 0; i < runs.length; i++) {
    if (runs[i] !== anchor) runs[i].textContent = "";
  }
}

function clearIndexedRuns(tNodes, indices, anchorIdx) {
  for (let i = 0; i < indices.length; i++) {
    if (i === 0) continue;
    const idx = indices[i];
    if (idx != null && idx < tNodes.length) tNodes[idx].textContent = "";
  }
}

function applyTextToRuns(tNodes, indices, newText) {
  if (!indices || indices.length === 0) return;
  if (indices[0] == null || indices[0] >= tNodes.length) return;

  if (indices.length === 1) {
    tNodes[indices[0]].textContent = newText;
    preserveSpaceIfNeeded(tNodes[indices[0]], newText);
    return;
  }

  const firstRunText = tNodes[indices[0]].textContent || "";

  if (firstRunText.length > 0 && newText.startsWith(firstRunText)) {
    const remainder = newText.slice(firstRunText.length);
    if (indices[1] != null && indices[1] < tNodes.length) {
      tNodes[indices[1]].textContent = remainder;
      preserveSpaceIfNeeded(tNodes[indices[1]], remainder);
    }
    for (let i = 2; i < indices.length; i++) {
      const idx = indices[i];
      if (idx != null && idx < tNodes.length) tNodes[idx].textContent = "";
    }
  } else {
    tNodes[indices[0]].textContent = newText;
    preserveSpaceIfNeeded(tNodes[indices[0]], newText);
    for (let i = 1; i < indices.length; i++) {
      const idx = indices[i];
      if (idx != null && idx < tNodes.length) tNodes[idx].textContent = "";
    }
  }
}

function preserveSpaceIfNeeded(tNode, text) {
  if (text !== text.trim()) {
    tNode.setAttribute("xml:space", "preserve");
  }
}

/** Keep the original XML declaration so Word/LibreOffice preserve layout/borders. */
function serializeDocumentXml(xmlDoc, originalXmlText) {
  let out = new XMLSerializer().serializeToString(xmlDoc);
  const decl = originalXmlText.match(/^<\?xml[^?]*\?>/);
  if (decl && !out.startsWith("<?xml")) {
    out = decl[0] + out;
  }
  return out;
}

// gets full suggested text, the remaining <w:t> nodes referenced in
function applyAcceptedChanges(originalBytes, changes, decisions) {
  const zip = new PizZip(originalBytes);
  const docXml = zip.file("word/document.xml");
  if (!docXml) throw new Error("Invalid DOCX: missing word/document.xml");

  const originalXmlText = docXml.asText();
  const xmlDoc = new DOMParser().parseFromString(originalXmlText, "text/xml");
  const tNodes = getNonEmptyTextNodes(xmlDoc);

  for (const change of changes) {
    if (decisions[change.index] !== "accepted") continue;

    const indices = Array.isArray(change.all_indices)
      ? change.all_indices
      : [change.index];
    if (!indices.length || indices[0] >= tNodes.length) continue;

    const anchor = tNodes[indices[0]];
    const suggested = change.suggested || "";

    const paragraph = findParagraphParent(anchor);
    if (paragraph) {
      const allT = getTextNodesInParagraph(paragraph);
      for (let i = 0; i < allT.length; i++) {
        if (allT[i] !== anchor) allT[i].textContent = "";
      }
    }

    applyTextToRuns(tNodes, indices, suggested);
  }

  zip.file("word/document.xml", serializeDocumentXml(xmlDoc, originalXmlText));
  return zip.generate({ type: "arraybuffer" });
}

function ChangeCard({ change, onReject }) {
  return (
    <div className="rounded-xl border border-slate-200 border-l-4 border-l-emerald-500 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
          {change.section || "section"}
        </span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
          node #{change.index}
        </span>
      </div>

      <div className="mb-2">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          Original
        </div>
        <div className="max-h-32 overflow-y-auto rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
          {change.original || <em className="text-slate-400">(empty)</em>}
        </div>
      </div>

      <div className="mb-3">
        <div className="mb-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
          Suggested
        </div>
        <div className="max-h-32 overflow-y-auto rounded-md border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-900">
          {change.suggested || <em className="text-slate-400">(empty)</em>}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onReject(change.index)}
        className="w-full rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
      >
        ✗ Reject
      </button>
    </div>
  );
}

export default function TailorResume() {
  const navigate = useNavigate();

  const [jdText, setJdText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [loadError, setLoadError] = useState("");

  const [changes, setChanges] = useState([]);
  const [jdRequestId, setJdRequestId] = useState("");
  const [decisions, setDecisions] = useState({});

  const [downloadBusy, setDownloadBusy] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [previewUpdating, setPreviewUpdating] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [previewOutdated, setPreviewOutdated] = useState(false);

  const originalDocxBytesRef = useRef(null);
  const rebuildDebounceRef = useRef(null);
  const rebuildAbortRef = useRef(null);
  const pdfBlobUrlRef = useRef("");
  const changesRef = useRef([]);
  const decisionsRef = useRef({});

  useEffect(() => {
    changesRef.current = changes;
  }, [changes]);

  useEffect(() => {
    decisionsRef.current = decisions;
  }, [decisions]);

  useEffect(() => {
    if (!getFirebaseToken()) navigate("/login");
  }, [navigate]);

  useEffect(() => {
    return () => {
      if (rebuildDebounceRef.current) clearTimeout(rebuildDebounceRef.current);
      rebuildAbortRef.current?.abort();
      if (pdfBlobUrlRef.current) URL.revokeObjectURL(pdfBlobUrlRef.current);
    };
  }, []);

  const pendingChanges = useMemo(
    () =>
      changes.filter(
        (c) => (decisions[c.index] || "accepted") !== "rejected"
      ),
    [changes, decisions]
  );

  function buildPatchedDocxFormData() {
    const patchedBytes = applyAcceptedChanges(
      originalDocxBytesRef.current,
      changes,
      decisions
    );
    const formData = new FormData();
    formData.append(
      "file",
      new Blob([patchedBytes], { type: DOCX_MIME }),
      "resume.docx"
    );
    return formData;
  }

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
          const formData = buildPatchedDocxFormData();

          const res = await fetch(`${API_URL}/convert/convert-pdf`, {
            method: "POST",
            headers: authHeaders(),
            body: formData,
            signal: ac.signal,
          });

          if (ac.signal.aborted) return;

          if (res.status === 401) {
            localStorage.clear();
            navigate("/login");
            return;
          }
          if (!res.ok) throw new Error(await readErrorMessage(res));

          const blob = await res.blob();
          if (ac.signal.aborted) return;

          const url = URL.createObjectURL(blob);

          setPdfBlobUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            pdfBlobUrlRef.current = url;
            return url;
          });

          setPreviewReady(true);
          setPreviewOutdated(false);
        } catch (err) {
          if (err?.name === "AbortError") return;
          setLoadError(
            err?.message ||
              "Could not generate preview. Downloads still work."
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
    [navigate, changes, decisions]
  );

  function handleReject(changeIndex) {
    const next = { ...decisionsRef.current, [changeIndex]: "rejected" };
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  }

  function undoAll() {
    const next = { ...decisionsRef.current };
    for (const c of changes) next[c.index] = "rejected";
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  }

  function reapplyAll() {
    const next = { ...decisionsRef.current };
    for (const c of changes) next[c.index] = "accepted";
    decisionsRef.current = next;
    setDecisions(next);
    setPreviewOutdated(true);
  }

  async function handleFinalPreview() {
    if (previewUpdating) return;
    await rebuildPreview({ immediate: true });
  }

  async function handleSubmit() {
    if (isLoading) return;
    const jd = jdText.trim();
    if (!jd) {
      setLoadError("Please paste a job description.");
      return;
    }
    setLoadError("");
    setDownloadError("");
    setChanges([]);
    setJdRequestId("");
    setDecisions({});
    setPdfBlobUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      pdfBlobUrlRef.current = "";
      return "";
    });
    setPreviewReady(false);
    setPreviewOutdated(false);
    originalDocxBytesRef.current = null;
    rebuildAbortRef.current?.abort();

    setIsLoading(true);
    setLoadingStep("Asking AI for suggestions and fetching your resume…");

    try {
      const [genRes, urlRes] = await Promise.all([
        fetch(`${API_URL}/generate`, {
          method: "POST",
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ jd_text: jd }),
        }),
        fetch(`${API_URL}/resume/download-url`, { headers: authHeaders() }),
      ]);

      if (genRes.status === 401 || urlRes.status === 401) {
        localStorage.clear();
        navigate("/login");
        return;
      }
      if (genRes.status === 404)
        throw new Error("Resume not found. Please upload your resume first.");
      if (urlRes.status === 404)
        throw new Error("No resume file found. Please upload your resume first.");
      if (!genRes.ok) throw new Error(await readErrorMessage(genRes));
      if (!urlRes.ok) throw new Error(await readErrorMessage(urlRes));

      const genData = await genRes.json();
      const { download_url } = await urlRes.json();
      if (!download_url) throw new Error("Could not load resume (no URL).");

      setLoadingStep("Downloading your resume DOCX…");
      const docxRes = await fetch(download_url);
      if (!docxRes.ok)
        throw new Error("Could not load resume file (download failed).");

      const bytes = await docxRes.arrayBuffer();
      originalDocxBytesRef.current = bytes;

      const newChanges = Array.isArray(genData?.changes) ? genData.changes : [];
      const newDecisions = {};
      for (const c of newChanges) newDecisions[c.index] = "accepted";

      setChanges(newChanges);
      setJdRequestId(genData?.jd_request_id || "");
      setDecisions(newDecisions);
      changesRef.current = newChanges;
      decisionsRef.current = newDecisions;

      setLoadingStep("Generating preview…");
      await rebuildPreview({ immediate: true });
    } catch (err) {
      setLoadError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
      setLoadingStep("");
    }
  }

  async function downloadFromConvertEndpoint(endpoint, filename, fallbackError) {
    const res = await fetch(`${API_URL}/convert/${endpoint}`, {
      method: "POST",
      headers: authHeaders(),
      body: buildPatchedDocxFormData(),
    });

    if (res.status === 401) {
      localStorage.clear();
      navigate("/login");
      return;
    }
    if (!res.ok) {
      const msg = await readErrorMessage(res);
      throw new Error(msg || fallbackError);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadDocx() {
    if (downloadBusy) return;
    setDownloadError("");

    if (!originalDocxBytesRef.current) {
      setDownloadError("Resume not loaded. Please re-submit the JD.");
      return;
    }

    setDownloadBusy("docx");
    try {
      await downloadFromConvertEndpoint(
        "convert-doc",
        "resume_tailored.docx",
        "DOCX download failed, try again."
      );
    } catch (err) {
      setDownloadError(err?.message || "DOCX download failed, try again.");
    } finally {
      setDownloadBusy(null);
    }
  }

  async function handleDownloadPdf() {
    if (downloadBusy) return;
    setDownloadError("");

    if (!originalDocxBytesRef.current) {
      setDownloadError("Resume not loaded. Please re-submit the JD.");
      return;
    }

    setDownloadBusy("pdf");
    try {
      await downloadFromConvertEndpoint(
        "convert-pdf",
        "resume_tailored.pdf",
        "PDF conversion failed, try again."
      );
    } catch (err) {
      setDownloadError(err?.message || "PDF conversion failed, try again.");
    } finally {
      setDownloadBusy(null);
    }
  }

  const counts = useMemo(() => {
    let applied = 0;
    let reverted = 0;
    for (const c of changes) {
      const d = decisions[c.index] || "accepted";
      if (d === "accepted") applied++;
      else if (d === "rejected") reverted++;
    }
    return { applied, reverted, total: changes.length };
  }, [changes, decisions]);

  const hasPreview = previewReady && !isLoading;

  return (
    <div className="min-h-[90vh] bg-slate-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 px-6 py-6 text-white shadow">
          <h1 className="text-2xl font-bold md:text-3xl">
            ✨ Tailor My Resume
          </h1>
          <p className="mt-1 text-sm text-indigo-100 md:text-base">
            Paste a JD → the suggested edits are applied inline on your
            resume. Hover any red-bordered word to see the original and
            undo it. Download as DOCX or PDF when you're done.
          </p>
        </header>

        <section className="rounded-2xl bg-white p-6 shadow">
          <label className="mb-2 block text-sm font-semibold text-slate-700">
            Job Description
          </label>
          <textarea
            className="block w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            rows={9}
            placeholder={
              "Paste the full Job Description here…\n\nExample:\nWe are looking for a Flutter Developer with strong experience in Dart, Firebase…"
            }
            value={jdText}
            onChange={(e) => {
              setJdText(e.target.value);
              if (loadError) setLoadError("");
            }}
          />
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>{jdText.length} characters</span>
            {jdText.length > 0 && (
              <button
                className="font-semibold text-rose-500 hover:text-rose-600"
                onClick={() => setJdText("")}
              >
                Clear
              </button>
            )}
          </div>

          {loadError && (
            <div className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              ⚠️ {loadError}
            </div>
          )}

          <div className="mt-4 flex items-center justify-end">
            <div
              role="button"
              aria-disabled={isLoading || !jdText.trim()}
              onClick={() => {
                if (isLoading || !jdText.trim()) return;
                handleSubmit();
              }}
              className={[
                "select-none rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow transition",
                isLoading || !jdText.trim()
                  ? "cursor-not-allowed bg-indigo-300"
                  : "cursor-pointer bg-indigo-600 hover:bg-indigo-700",
              ].join(" ")}
            >
              {isLoading ? "⏳ Working…" : "Submit JD → Tailor My Resume"}
            </div>
          </div>

          {isLoading && (
            <p className="mt-3 text-right text-xs text-slate-500">
              {loadingStep}
            </p>
          )}
        </section>

        {hasPreview && (
          <section className="sticky top-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3 shadow-md">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {counts.total === 0
                  ? "✅ No changes suggested — already a great match!"
                  : `${counts.applied} of ${counts.total} changes applied`}
              </p>
              {counts.total > 0 && counts.reverted > 0 && (
                <p className="text-xs text-slate-500">
                  {counts.reverted} reverted
                </p>
              )}
              {jdRequestId && (
                <p className="mt-1 font-mono text-[10px] text-slate-300">
                  {jdRequestId}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {previewOutdated && (
                <button
                  type="button"
                  onClick={handleFinalPreview}
                  disabled={previewUpdating}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {previewUpdating ? "Loading preview…" : "👁 Final Preview"}
                </button>
              )}
              {counts.total > 0 && (
                <>
                  <button
                    type="button"
                    onClick={reapplyAll}
                    disabled={counts.reverted === 0}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ✓ Re-apply All
                  </button>
                  <button
                    type="button"
                    onClick={undoAll}
                    disabled={counts.applied === 0}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    ↺ Undo All
                  </button>
                </>
              )}
              <div
                role="button"
                aria-disabled={!!downloadBusy}
                onClick={() => {
                  if (!downloadBusy) handleDownloadDocx();
                }}
                className={[
                  "inline-flex select-none items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold shadow transition",
                  downloadBusy === "docx"
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : downloadBusy
                      ? "cursor-not-allowed border-slate-200 bg-white text-slate-400"
                      : "cursor-pointer border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50",
                ].join(" ")}
              >
                {downloadBusy === "docx" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
                    Preparing DOCX…
                  </>
                ) : (
                  <>📄 Download DOCX</>
                )}
              </div>
              <div
                role="button"
                aria-disabled={!!downloadBusy}
                onClick={() => {
                  if (!downloadBusy) handleDownloadPdf();
                }}
                className={[
                  "inline-flex select-none items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow transition",
                  downloadBusy === "pdf"
                    ? "cursor-not-allowed bg-indigo-300"
                    : downloadBusy
                      ? "cursor-not-allowed bg-indigo-300"
                      : "cursor-pointer bg-indigo-600 hover:bg-indigo-700",
                ].join(" ")}
              >
                {downloadBusy === "pdf" ? (
                  <>
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Generating PDF…
                  </>
                ) : (
                  <>📥 Download PDF</>
                )}
              </div>
            </div>
            {downloadError && (
              <div className="w-full rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                ⚠️ {downloadError}
              </div>
            )}
          </section>
        )}

        {(hasPreview || isLoading) && (
          <div className="flex items-start gap-4">
            <div className="relative flex-1 overflow-hidden rounded-2xl bg-white shadow">
              {previewUpdating && (
                <div className="absolute right-3 top-3 z-10 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-slate-600 shadow">
                  Updating preview…
                </div>
              )}

              {previewOutdated && !previewUpdating && pdfBlobUrl && (
                <div className="absolute left-3 top-3 z-10 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 shadow">
                  Preview outdated — click Final Preview
                </div>
              )}

              {isLoading || (previewUpdating && !pdfBlobUrl) ? (
                <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
                  {loadingStep || "Generating preview…"}
                </div>
              ) : null}

              {!isLoading && pdfBlobUrl && (
                <iframe
                  title="Resume preview"
                  src={pdfBlobUrl}
                  className="w-full border-0"
                  style={{ height: "calc(100vh - 220px)" }}
                />
              )}
            </div>

            {hasPreview && counts.total > 0 && (
              <div className="w-[380px] shrink-0 space-y-3 overflow-y-auto max-h-[calc(100vh-220px)]">
                {pendingChanges.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500 shadow-sm">
                    All changes rejected. Use Re-apply All to restore them, or
                    click Final Preview to see your original resume.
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
              </div>
            )}
          </div>
        )}

        {!isLoading && !hasPreview && (
          <section className="overflow-hidden rounded-2xl bg-white p-2 shadow">
            <div className="py-16 text-center text-sm text-slate-400">
              Submit a JD above to load your resume here with suggested edits
              applied.
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
