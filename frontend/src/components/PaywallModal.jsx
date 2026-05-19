import { useEffect } from "react";
import { useApp } from "@/context/AppContext";

export default function PaywallModal() {
  const { paywallOpen, setPaywallOpen } = useApp();

  useEffect(() => {
    if (!paywallOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setPaywallOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paywallOpen, setPaywallOpen]);

  if (!paywallOpen) return null;

  return (
    <div
      data-testid="paywall-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* dim backdrop */}
      <div
        onClick={() => setPaywallOpen(false)}
        className="absolute inset-0 bg-black/60"
      />

      {/* modal */}
      <div
        data-testid="paywall-modal"
        role="dialog"
        aria-modal="true"
        className="relative bg-white border-[3px] border-black shadow-bauhaus-xl w-full max-w-lg p-8 sm:p-10 animate-pop-in overflow-hidden"
      >
        {/* red triangle accent (top-left corner) */}
        <div
          aria-hidden
          className="absolute top-0 left-0 w-0 h-0"
          style={{
            borderTop: "70px solid #E63329",
            borderRight: "70px solid transparent",
          }}
        />
        <div
          aria-hidden
          className="absolute -bottom-10 -right-10 w-32 h-32 rounded-full bg-bauhaus-yellow border-[3px] border-black"
        />

        {/* close */}
        <button
          data-testid="paywall-close"
          onClick={() => setPaywallOpen(false)}
          className="absolute top-3 right-3 w-9 h-9 bg-white border-[3px] border-black hover:bg-black hover:text-white font-bold text-lg flex items-center justify-center z-10"
          aria-label="Close"
        >
          ×
        </button>

        <div className="relative z-10">
          <p className="bh-eyebrow text-bauhaus-red">◼ FREE TIER LIMIT</p>
          <h2 className="mt-3 text-3xl sm:text-4xl font-bold uppercase leading-[0.95] tracking-tight">
            You've used
            <br />
            your <span className="bg-black text-white px-2">free</span> optimization.
          </h2>
          <p className="mt-5 text-bauhaus-ink/80 text-lg max-w-sm">
            Unlock unlimited AI-powered resumes — tailored to every job, every
            time.
          </p>

          <ul className="mt-6 space-y-2 bh-eyebrow text-bauhaus-ink/70">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-black" /> Unlimited generations
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-bauhaus-red" /> Priority ATS engine
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 bg-bauhaus-blue" /> Resume version history
            </li>
          </ul>

          <button
            data-testid="paywall-cta"
            onClick={() => {
              alert("Mock: redirecting to checkout…");
              setPaywallOpen(false);
            }}
            className="mt-8 w-full h-16 bg-bauhaus-red text-white text-lg font-bold uppercase tracking-wide border-[3px] border-black shadow-bauhaus-lg hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all"
          >
            Unlock Unlimited →
          </button>

          <p className="mt-4 bh-eyebrow text-bauhaus-ink/50 text-center">
            $9/mo · cancel anytime
          </p>
        </div>
      </div>
    </div>
  );
}
