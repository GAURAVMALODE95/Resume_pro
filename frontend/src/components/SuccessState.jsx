import { useState } from "react";

export default function SuccessState({ onReset, fileName }) {
  const [emailed, setEmailed] = useState(false);

  return (
    <div data-testid="success-state" className="w-full animate-fade-up">
      <p className="bh-eyebrow mb-6">── COMPLETE / 100%</p>

      {/* yellow checkbox */}
      <div className="relative w-fit animate-pop-in">
        <div className="w-24 h-24 bg-bauhaus-yellow border-[3px] border-black shadow-bauhaus-lg flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            className="w-14 h-14"
            fill="none"
            stroke="black"
            strokeWidth="4"
            strokeLinecap="square"
            strokeLinejoin="miter"
          >
            <path d="M4 12l5 5L20 6" />
          </svg>
        </div>
        {/* red dot accent */}
        <div className="absolute -top-3 -right-3 w-6 h-6 bg-bauhaus-red border-[3px] border-black rounded-full" />
      </div>

      <h2 className="mt-8 text-4xl sm:text-5xl font-bold uppercase leading-[0.95] tracking-tight">
        Your resume
        <br />
        is <span className="bg-black text-white px-2">ready.</span>
      </h2>

      <p className="mt-4 text-bauhaus-ink/70 max-w-md">
        Tailored for the job description. ATS score: <strong>94/100</strong>.
        Filename: <span className="font-mono">{fileName || "resume.pdf"}</span>
      </p>

      <div className="mt-8 flex flex-col sm:flex-row gap-4">
        <button
          data-testid="download-pdf-btn"
          onClick={() => {
            // mock download — create a blob
            const blob = new Blob(
              [
                "ResumeForge — Mock optimized resume.\n\nThis would be your AI-optimized, ATS-friendly PDF.",
              ],
              { type: "text/plain" }
            );
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "resume-optimized.txt";
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
          }}
          className="h-14 px-6 bg-black text-white text-base font-bold uppercase tracking-wide border-[3px] border-black shadow-bauhaus-lg hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all"
        >
          ↓ Download PDF
        </button>
        <button
          data-testid="send-email-btn"
          onClick={() => setEmailed(true)}
          className="h-14 px-6 bg-white text-black text-base font-bold uppercase tracking-wide border-[3px] border-black shadow-bauhaus-lg hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all"
        >
          ✉ Send to Email
        </button>
      </div>

      {emailed && (
        <p
          data-testid="emailed-confirmation"
          className="mt-5 bh-eyebrow bg-bauhaus-blue text-white inline-block px-3 py-2 border-2 border-black"
        >
          ✓ Sent to your inbox
        </p>
      )}

      <button
        data-testid="optimize-another-btn"
        onClick={onReset}
        className="mt-10 bh-eyebrow underline decoration-2 underline-offset-4 hover:text-bauhaus-red"
      >
        ← Optimize another job description
      </button>
    </div>
  );
}
