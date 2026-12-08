import { useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import Navbar from "@/components/Navbar";
import { uploadResume } from "@/api/resumeApi";
import { getApiErrorMessage } from "@/api/client";

export default function UploadPage() {
  const { user, resume, setResume } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");

  const requireAuth = () => {
    if (user) return true;
    navigate("/auth", { state: { from: location.pathname } });
    return false;
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError("");
    setWarning("");

    const name = file.name.toLowerCase();
    if (!name.endsWith(".docx")) {
      setError("Only .docx files are supported. Export your resume as Word (.docx).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("File must be 3MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const data = await uploadResume(file);
      setResume({
        name: file.name,
        size: file.size,
        type: file.type,
        uploadedAt: new Date().toISOString(),
        editableParagraphs: data.editable_paragraphs,
      });
      if (data.warning) setWarning(data.warning);
    } catch (err) {
      if (err?.response?.status === 401) {
        navigate("/auth", { state: { from: location.pathname } });
        return;
      }
      setError(getApiErrorMessage(err, "Upload failed. Try again."));
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (!requireAuth()) return;
    const file = e.dataTransfer?.files?.[0];
    handleFile(file);
  };

  const onSelect = (e) => {
    const file = e.target.files?.[0];
    handleFile(file);
    e.target.value = "";
  };

  const onDropzoneClick = () => {
    if (!requireAuth()) return;
    if (uploading) return;
    inputRef.current?.click();
  };

  const formatSize = (bytes) => {
    if (!bytes) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <>
      <Navbar />
      <main className="relative max-w-[1100px] mx-auto px-6 lg:px-10 py-12 lg:py-20 pb-28">
        <div className="absolute top-16 -right-6 w-40 h-40 bg-bauhaus-yellow border-[3px] border-black rotate-6 hidden md:block" />
        <div className="absolute top-36 -right-2 w-12 h-12 bg-bauhaus-blue border-[3px] border-black hidden md:block" />
        <div className="absolute top-8 left-0 w-24 h-2 bg-black hidden md:block" />

        <div className="relative z-10">
          <p className="bh-eyebrow mb-4">STEP 01 / 02 ── UPLOAD</p>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold uppercase leading-[0.95] tracking-tight max-w-3xl">
            Upload your resume <span className="italic">once.</span>
            <br />
            <span className="bg-black text-white px-2 inline-block">Reuse it forever.</span>
          </h1>
          <p className="mt-6 max-w-xl text-bauhaus-ink/80 text-base sm:text-lg">
            We store your master resume as a Word document. From now on, every
            job description gets its own custom rewrite and PDF preview.
          </p>

          <div
            data-testid="dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={onDropzoneClick}
            className={`mt-12 cursor-pointer relative bg-white border-[3px] border-dashed border-black p-10 sm:p-16 transition-all ${
              dragOver
                ? "shadow-bauhaus-xl -translate-x-1 -translate-y-1 bg-bauhaus-yellow/30"
                : "shadow-bauhaus-lg hover:shadow-bauhaus-xl hover:-translate-x-0.5 hover:-translate-y-0.5"
            } ${uploading ? "opacity-70 pointer-events-none" : ""}`}
          >
            <input
              ref={inputRef}
              data-testid="file-input"
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={onSelect}
              className="hidden"
            />

            <div className="flex flex-col items-center text-center">
              <div className="relative w-20 h-20 mb-6">
                <div className="absolute inset-0 bg-bauhaus-blue border-[3px] border-black" />
                <div className="absolute -bottom-2 -right-2 w-14 h-14 bg-bauhaus-red border-[3px] border-black" />
                <div className="absolute top-2 left-2 w-8 h-8 bg-bauhaus-yellow border-[3px] border-black" />
              </div>

              <p className="text-2xl sm:text-3xl font-bold uppercase">
                {uploading ? "Uploading…" : "Drop your file here"}
              </p>
              <p className="bh-eyebrow mt-3 text-bauhaus-ink/60">
                ── or click to browse · DOCX only · max 3MB
              </p>

              {resume && !uploading && (
                <div
                  data-testid="uploaded-file-info"
                  className="mt-8 inline-flex flex-wrap items-center justify-center gap-3 animate-fade-up"
                >
                  <span className="bg-bauhaus-yellow px-3 py-2 border-[3px] border-black font-semibold">
                    ✓ {resume.name}
                  </span>
                  <span className="bh-eyebrow text-bauhaus-ink/60">
                    {formatSize(resume.size)}
                  </span>
                  {resume.editableParagraphs != null && (
                    <span className="bh-eyebrow bg-white px-3 py-2 border-2 border-black">
                      {resume.editableParagraphs} editable lines
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {error && (
            <p
              data-testid="upload-error"
              className="mt-4 bg-bauhaus-red text-white px-3 py-2 border-2 border-black font-semibold inline-block"
            >
              {error}
            </p>
          )}
          {warning && (
            <p className="mt-4 bg-bauhaus-yellow px-3 py-2 border-2 border-black font-semibold inline-block">
              {warning}
            </p>
          )}

          <div className="mt-12 flex flex-col sm:flex-row sm:items-center gap-4">
            <button
              data-testid="continue-btn"
              disabled={!resume || uploading}
              onClick={() => navigate("/dashboard")}
              className={`h-16 px-10 text-xl font-bold uppercase tracking-wide border-[3px] border-black transition-all ${
                resume && !uploading
                  ? "bg-black text-white shadow-bauhaus-lg hover:shadow-none hover:translate-x-1 hover:translate-y-1"
                  : "bg-bauhaus-ink/10 text-bauhaus-ink/40 cursor-not-allowed"
              }`}
            >
              Continue →
            </button>
            <p className="bh-eyebrow text-bauhaus-ink/50">
              ── you can re-upload anytime from this page
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
