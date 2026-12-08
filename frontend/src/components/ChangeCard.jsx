export default function ChangeCard({ change, onReject }) {
  return (
    <div
      data-testid={`change-card-${change.index}`}
      className="bg-white border-[3px] border-black shadow-bauhaus p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="bh-eyebrow bg-bauhaus-blue text-white px-2 py-1 border-2 border-black">
          {change.section || "section"}
        </span>
        <span className="bh-eyebrow text-bauhaus-ink/50">#{change.index}</span>
      </div>

      <p className="bh-eyebrow text-bauhaus-ink/50 mb-1">Original</p>
      <div className="max-h-28 overflow-y-auto border-2 border-black bg-bauhaus-paper px-3 py-2 text-sm leading-relaxed mb-3">
        {change.original || <em className="text-bauhaus-ink/40">(empty)</em>}
      </div>

      <p className="bh-eyebrow text-bauhaus-ink/50 mb-1">Suggested</p>
      <div className="max-h-28 overflow-y-auto border-2 border-black bg-bauhaus-yellow/40 px-3 py-2 text-sm leading-relaxed mb-4">
        {change.suggested || <em className="text-bauhaus-ink/40">(empty)</em>}
      </div>

      <button
        type="button"
        onClick={() => onReject(change.index)}
        className="w-full h-10 bg-bauhaus-red text-white font-bold uppercase text-xs tracking-wide border-[3px] border-black hover:translate-x-0.5 hover:translate-y-0.5 transition-all"
      >
        Reject change
      </button>
    </div>
  );
}
