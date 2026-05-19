export default function TickerBar() {
  const items = [
    "ATS-OPTIMIZED",
    "★",
    "BAUHAUS BUILT",
    "■",
    "REWRITTEN BY AI",
    "▲",
    "TAILORED PER JOB",
    "●",
    "PDF READY",
    "★",
    "HIRED FASTER",
    "■",
  ];
  return (
    <div
      data-testid="ticker-bar"
      className="fixed bottom-0 left-0 right-0 bg-black text-white border-t-[3px] border-black overflow-hidden z-20"
    >
      <div className="flex whitespace-nowrap py-2 animate-marquee-x">
        {[...items, ...items, ...items, ...items].map((it, i) => (
          <span
            key={i}
            className="px-6 bh-eyebrow text-white inline-block"
          >
            {it}
          </span>
        ))}
      </div>
    </div>
  );
}
