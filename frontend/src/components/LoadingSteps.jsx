import { useEffect, useState } from "react";

const STEPS = [
  "Analyzing job description…",
  "Rewriting your resume…",
  "Optimizing for ATS…",
  "Generating PDF…",
];

export default function LoadingSteps({ onComplete }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (active >= STEPS.length) {
      const t = setTimeout(() => onComplete?.(), 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setActive((i) => i + 1), 1500);
    return () => clearTimeout(t);
  }, [active, onComplete]);

  return (
    <div data-testid="loading-steps" className="w-full">
      <p className="bh-eyebrow mb-6">── OPTIMIZATION IN PROGRESS</p>
      <ul className="space-y-5">
        {STEPS.map((label, i) => {
          const state =
            i < active ? "done" : i === active ? "active" : "pending";
          return (
            <li
              key={label}
              data-testid={`step-${i}`}
              data-state={state}
              className="flex items-center gap-4"
            >
              {/* indicator */}
              <div className="relative w-7 h-7 shrink-0">
                {state === "done" && (
                  <div className="w-7 h-7 bg-black border-[3px] border-black flex items-center justify-center text-white text-sm font-bold">
                    ✓
                  </div>
                )}
                {state === "active" && (
                  <div className="w-7 h-7 bg-black border-[3px] border-black animate-blink" />
                )}
                {state === "pending" && (
                  <div className="w-7 h-7 bg-white border-[3px] border-bauhaus-ink/30" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-lg font-semibold uppercase tracking-tight ${
                    state === "pending"
                      ? "text-bauhaus-ink/30"
                      : state === "done"
                        ? "text-bauhaus-ink/50 line-through decoration-2"
                        : "text-black"
                  }`}
                >
                  {label}
                </p>
                {state === "active" && (
                  <div className="mt-2 h-2 w-full bg-white border-2 border-black overflow-hidden">
                    <div
                      key={i}
                      className="h-full bg-bauhaus-red animate-fill-bar"
                    />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
