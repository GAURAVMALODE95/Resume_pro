import { useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import LoadingSteps from "@/components/LoadingSteps";
import SuccessState from "@/components/SuccessState";
import { useApp } from "@/context/AppContext";

const SAMPLE_JD = `Senior Frontend Engineer · Remote

We're looking for someone obsessed with craft — bold typography, hard shadows, deliberate motion. You'll ship a design system used by millions and partner closely with product to translate ideas into pixel-perfect UI.

Requirements:
• 5+ years React, TypeScript, Tailwind
• Strong fundamentals in accessibility, performance, motion
• Eye for layout, type, color
• Bonus: contributions to OSS UI libraries`;

export default function DashboardPage() {
  const {
    resume,
    freeUsed,
    setFreeUsed,
    setPaywallOpen,
    addHistory,
  } = useApp();

  const [jd, setJd] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | loading | success
  const [generatedName, setGeneratedName] = useState("");

  const charCount = jd.length;
  const wordCount = jd.trim() ? jd.trim().split(/\s+/).length : 0;

  const handleGenerate = () => {
    if (!jd.trim() || jd.trim().length < 20) return;
    if (!resume) return;

    if (freeUsed) {
      setPaywallOpen(true);
      return;
    }

    setPhase("loading");
  };

  const handleComplete = () => {
    const stamp = new Date().toLocaleString();
    const name = `resume-${Date.now().toString(36)}.pdf`;
    setGeneratedName(name);
    addHistory({
      id: Date.now(),
      jdPreview: jd.slice(0, 80),
      fileName: name,
      atsScore: 94,
      generatedAt: stamp,
    });
    setFreeUsed(true);
    setPhase("success");
  };

  const handleReset = () => {
    setJd("");
    setPhase("idle");
    setGeneratedName("");
  };

  return (
    <>
      <Navbar />
      <main className="relative max-w-[1400px] mx-auto px-6 lg:px-10 py-10 lg:py-14 pb-28">
        {/* red floating circle (top-right corner accent) */}
        <div
          aria-hidden
          className="absolute top-4 right-2 lg:right-10 w-28 h-28 lg:w-44 lg:h-44 rounded-full bg-bauhaus-red border-[3px] border-black animate-spin-slow pointer-events-none"
        />
        <div
          aria-hidden
          className="absolute top-6 right-6 lg:right-14 w-8 h-8 bg-bauhaus-yellow border-[3px] border-black pointer-events-none"
        />

        {/* header strip */}
        <div className="relative z-10 mb-10 lg:mb-14">
          <p className="bh-eyebrow">── DASHBOARD</p>
          <div className="flex flex-wrap items-end justify-between gap-4 mt-2">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold uppercase leading-[0.95] tracking-tight max-w-2xl">
              Tailor your resume <span className="bg-bauhaus-yellow px-2 border-[3px] border-black">to any job.</span>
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

        {/* 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-8 lg:gap-12 relative z-10">
          {/* LEFT: JD textarea */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <label className="bh-eyebrow" htmlFor="jd-textarea">
                ◼ Paste Job Description
              </label>
              <button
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
                placeholder="// paste the full JD here — title, requirements, responsibilities…"
                className="w-full h-[420px] lg:h-[560px] p-5 bg-white border-[3px] border-black shadow-bauhaus-lg font-mono text-sm leading-relaxed resize-none focus:outline-none placeholder:text-bauhaus-ink/30"
              />
              <div className="absolute bottom-3 right-4 bh-eyebrow text-bauhaus-ink/50 bg-white px-2 py-1 border-2 border-black">
                {wordCount} words · {charCount} chars
              </div>
            </div>
          </section>

          {/* RIGHT: action panel */}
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
                  We'll rewrite your master resume to mirror the JD's
                  language, surface the right keywords, and pass ATS gates.
                </p>

                <ul className="mt-5 space-y-2 bh-eyebrow text-bauhaus-ink/70">
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-black" />
                    Keyword match scoring
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-bauhaus-red" />
                    Tone & impact rewrites
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="w-2 h-2 bg-bauhaus-blue" />
                    Clean ATS-safe PDF
                  </li>
                </ul>

                <button
                  data-testid="generate-btn"
                  disabled={
                    !resume || !jd.trim() || jd.trim().length < 20
                  }
                  onClick={handleGenerate}
                  className={`mt-8 w-full h-20 text-xl font-bold uppercase tracking-wide border-[3px] border-black transition-all ${
                    resume && jd.trim() && jd.trim().length >= 20
                      ? "bg-black text-white shadow-bauhaus-xl hover:shadow-none hover:translate-x-1 hover:translate-y-1"
                      : "bg-bauhaus-ink/10 text-bauhaus-ink/40 cursor-not-allowed"
                  }`}
                >
                  Generate Optimized Resume →
                </button>

                <p className="mt-4 bh-eyebrow text-bauhaus-ink/50 text-center">
                  {!resume
                    ? "◼ UPLOAD A MASTER RESUME TO GENERATE"
                    : freeUsed
                      ? "◼ FREE CREDIT USED — UPGRADE ON NEXT GEN"
                      : "1 free optimization included"}
                </p>
              </div>
            )}

            {phase === "loading" && (
              <LoadingSteps onComplete={handleComplete} />
            )}

            {phase === "success" && (
              <SuccessState onReset={handleReset} fileName={generatedName} />
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
